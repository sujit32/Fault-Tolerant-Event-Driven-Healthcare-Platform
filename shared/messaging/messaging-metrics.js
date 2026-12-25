const client = require("prom-client");
const { register } = require("../middleware/metrics");
const { MetricName } = require("../constants/enums");
const { METRICS } = require("../constants/config");

const messagesPublishedTotal = new client.Counter({
  name: MetricName.MESSAGES_PUBLISHED_TOTAL,
  help: "Total messages published",
  labelNames: ["exchange", "routing_key"],
  registers: [register],
});

const messagesProcessedTotal = new client.Counter({
  name: MetricName.MESSAGES_PROCESSED_TOTAL,
  help: "Total messages processed by outcome",
  labelNames: ["queue", "outcome", "attempt"],
  registers: [register],
});

const messageProcessingDuration = new client.Histogram({
  name: MetricName.MESSAGE_PROCESSING_DURATION,
  help: "Message handler duration in seconds",
  labelNames: ["queue"],
  buckets: METRICS.MESSAGE_BUCKETS_SECONDS,
  registers: [register],
});

const messageEndToEndLatency = new client.Histogram({
  name: MetricName.MESSAGE_END_TO_END_LATENCY,
  help: "Seconds from event creation to successful processing",
  labelNames: ["queue"],
  buckets: METRICS.MESSAGE_BUCKETS_SECONDS,
  registers: [register],
});

const duplicateMessagesTotal = new client.Counter({
  name: MetricName.DUPLICATE_MESSAGES_TOTAL,
  help: "Redelivered messages skipped by the idempotency check",
  labelNames: ["queue"],
  registers: [register],
});

const outboxPublishedTotal = new client.Counter({
  name: MetricName.OUTBOX_PUBLISHED_TOTAL,
  help: "Outbox events published to the broker",
  registers: [register],
});

const outboxPendingEvents = new client.Gauge({
  name: MetricName.OUTBOX_PENDING_EVENTS,
  help: "Outbox events waiting to be published",
  registers: [register],
});

const dlqMessagesStoredTotal = new client.Counter({
  name: MetricName.DLQ_MESSAGES_STORED_TOTAL,
  help: "Dead letter messages persisted, by outcome",
  labelNames: ["source_queue", "outcome"],
  registers: [register],
});

const dlqMessagesReplayedTotal = new client.Counter({
  name: MetricName.DLQ_MESSAGES_REPLAYED_TOTAL,
  help: "Dead letter messages replayed",
  labelNames: ["source_queue"],
  registers: [register],
});

const dlqPendingMessages = new client.Gauge({
  name: MetricName.DLQ_PENDING_MESSAGES,
  help: "Dead letter messages waiting for a decision",
  registers: [register],
});

const sagasFinishedTotal = new client.Counter({
  name: MetricName.SAGAS_FINISHED_TOTAL,
  help: "Sagas that reached a final status",
  labelNames: ["status"],
  registers: [register],
});

const sagaDurationSeconds = new client.Histogram({
  name: MetricName.SAGA_DURATION,
  help: "Seconds from saga start to final status",
  labelNames: ["status"],
  buckets: METRICS.MESSAGE_BUCKETS_SECONDS,
  registers: [register],
});

const sagasOpen = new client.Gauge({
  name: MetricName.SAGAS_OPEN,
  help: "Sagas that have not reached a final status",
  labelNames: ["status"],
  registers: [register],
});

module.exports = {
  sagasOpen,
  sagasFinishedTotal,
  sagaDurationSeconds,
  dlqMessagesStoredTotal,
  dlqMessagesReplayedTotal,
  dlqPendingMessages,
  duplicateMessagesTotal,
  outboxPublishedTotal,
  outboxPendingEvents,
  messagesPublishedTotal,
  messagesProcessedTotal,
  messageProcessingDuration,
  messageEndToEndLatency,
};
