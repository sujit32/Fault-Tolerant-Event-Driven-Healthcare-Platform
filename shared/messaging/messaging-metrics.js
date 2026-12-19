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

module.exports = {
  messagesPublishedTotal,
  messagesProcessedTotal,
  messageProcessingDuration,
  messageEndToEndLatency,
};
