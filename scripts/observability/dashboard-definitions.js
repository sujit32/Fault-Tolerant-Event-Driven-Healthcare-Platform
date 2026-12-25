const PROMETHEUS = { type: "prometheus", uid: "prometheus" };
const SAGA_DB = { type: "postgres", uid: "saga-db" };
const DLQ_DB = { type: "postgres", uid: "dlq-db" };

const MAIN_QUEUES = 'queue=~".+[.]events"';
const RETRY_QUEUES = 'queue=~".+[.]retry[.].+"';
const QUANTILES = [0.5, 0.95, 0.99];

const series = (title, queries, unit = "short") => ({
  title,
  type: "timeseries",
  unit,
  queries,
});

const stat = (title, expr, legend) => ({
  title,
  type: "stat",
  unit: "short",
  queries: [[expr, legend]],
});

const table = (title, datasource, sql) => ({
  title,
  type: "table",
  datasource,
  sql,
});

const quantiles = (metric, selector = "", group = "") =>
  QUANTILES.map((quantile) => [
    `histogram_quantile(${quantile}, sum by (le${group && `, ${group}`}) (rate(${metric}_bucket${selector}[1m])))`,
    `p${quantile * 100}${group && ` {{${group}}}`}`,
  ]);

const overview = [
  stat("Targets up", "up", "{{service}}"),
  series(
    "HTTP requests per second",
    [["sum by (service) (rate(http_requests_total[1m]))", "{{service}}"]],
    "reqps",
  ),
  series(
    "HTTP 5xx per second",
    [
      [
        'sum by (service) (rate(http_requests_total{status_code=~"5.."}[1m]))',
        "{{service}}",
      ],
    ],
    "reqps",
  ),
  series(
    "HTTP request duration p95",
    [
      [
        "histogram_quantile(0.95, sum by (le, service) (rate(http_request_duration_seconds_bucket[1m])))",
        "{{service}}",
      ],
    ],
    "s",
  ),
  series("CPU cores used", [
    ["rate(process_cpu_seconds_total[1m])", "{{service}}"],
  ]),
  series(
    "Resident memory",
    [["process_resident_memory_bytes", "{{service}}"]],
    "bytes",
  ),
  series(
    "Event loop lag p99",
    [["nodejs_eventloop_lag_p99_seconds", "{{service}}"]],
    "s",
  ),
  stat(
    "Injected failures",
    "sum by (service) (injected_failures_total)",
    "{{service}}",
  ),
];

const restWorkflow = [
  stat(
    "Patient care workflows by HTTP status",
    'sum by (status_code) (http_requests_total{route="/workflows/patient-care"})',
    "{{status_code}}",
  ),
  series(
    "Patient care workflow duration",
    quantiles(
      "http_request_duration_seconds",
      '{route="/workflows/patient-care"}',
    ),
    "s",
  ),
];

const messaging = [
  series("Messages waiting in service queues", [
    [`rabbitmq_detailed_queue_messages{${MAIN_QUEUES}}`, "{{queue}}"],
  ]),
  series("Messages waiting in retry queues", [
    [
      `sum by (queue) (rabbitmq_detailed_queue_messages{${RETRY_QUEUES}})`,
      "{{queue}}",
    ],
  ]),
  series("Consumers per service queue", [
    [`rabbitmq_detailed_queue_consumers{${MAIN_QUEUES}}`, "{{queue}}"],
  ]),
  series(
    "Messages processed per second",
    [["sum by (outcome) (rate(messages_processed_total[1m]))", "{{outcome}}"]],
    "ops",
  ),
  stat(
    "Successes by attempt",
    'sum by (attempt) (messages_processed_total{outcome="success"})',
    "attempt {{attempt}}",
  ),
  stat(
    "Messages by outcome",
    "sum by (outcome) (messages_processed_total)",
    "{{outcome}}",
  ),
  series(
    "End-to-end latency",
    quantiles("message_end_to_end_latency_seconds"),
    "s",
  ),
  series(
    "Handler duration p95",
    [
      [
        "histogram_quantile(0.95, sum by (le, queue) (rate(message_processing_duration_seconds_bucket[1m])))",
        "{{queue}}",
      ],
    ],
    "s",
  ),
  series("Outbox events waiting", [
    ["sum by (service) (outbox_pending_events)", "{{service}}"],
  ]),
  series(
    "Events published per second",
    [["sum by (service) (rate(outbox_published_total[1m]))", "{{service}}"]],
    "ops",
  ),
  stat(
    "Duplicates skipped",
    "sum(duplicate_messages_total) or vector(0)",
    "duplicates",
  ),
];

const saga = [
  stat(
    "Finished sagas",
    "sum by (status) (sagas_finished_total)",
    "{{status}}",
  ),
  series("Open sagas", [["sagas_open", "{{status}}"]]),
  series(
    "Saga duration",
    quantiles("saga_duration_seconds", "", "status"),
    "s",
  ),
  table(
    "Sagas by status and failed step",
    SAGA_DB,
    "SELECT status, COALESCE(failed_step, '-') AS failed_step, COUNT(*) AS total FROM saga_state GROUP BY 1, 2 ORDER BY 1, 2",
  ),
  table(
    "Latest sagas",
    SAGA_DB,
    "SELECT started_at, saga_id, status, current_step, failed_step, error_message, ROUND(EXTRACT(EPOCH FROM (completed_at - started_at))::numeric, 2) AS seconds FROM saga_state ORDER BY started_at DESC LIMIT 50",
  ),
];

const dlq = [
  stat(
    "Waiting for a decision",
    'dlq_pending_messages{service="dlq-manager"}',
    "pending",
  ),
  stat(
    "Stored by source queue",
    "sum by (source_queue) (dlq_messages_stored_total)",
    "{{source_queue}}",
  ),
  series("Dead letter queue depth", [
    ['rabbitmq_detailed_queue_messages{queue="healthcare.dlq"}', "{{queue}}"],
  ]),
  table(
    "Messages by status",
    DLQ_DB,
    "SELECT source_queue, status, COUNT(*) AS total FROM dlq_messages GROUP BY 1, 2 ORDER BY 1, 2",
  ),
  table(
    "Latest dead letter messages",
    DLQ_DB,
    "SELECT failed_at, id, source_queue, event_type, status, retry_count, failure_count, replay_count, LEFT(error_message, 160) AS error FROM dlq_messages ORDER BY failed_at DESC LIMIT 50",
  ),
];

const DASHBOARDS = Object.freeze([
  {
    system: "rest",
    uid: "overview",
    title: "Overview",
    panels: [...overview, ...restWorkflow],
  },
  { system: "rabbitmq", uid: "overview", title: "Overview", panels: overview },
  {
    system: "rabbitmq",
    uid: "messaging",
    title: "Messaging",
    panels: messaging,
  },
  { system: "rabbitmq", uid: "saga", title: "Sagas", panels: saga },
  { system: "rabbitmq", uid: "dlq", title: "Dead Letter Queue", panels: dlq },
]);

module.exports = {
  PROMETHEUS,
  DASHBOARDS,
};
