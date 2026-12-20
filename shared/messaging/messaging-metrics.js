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
  labelNames: ["queue", "outcome"],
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

module.exports = {
  duplicateMessagesTotal,
  outboxPublishedTotal,
  outboxPendingEvents,
  messagesPublishedTotal,
  messagesProcessedTotal,
  messageProcessingDuration,
  messageEndToEndLatency,
};
