const path = require("path");
const {
  url,
  api,
  createPatient,
  workflowBody,
  waitFor,
} = require("../lib/client");
const { scrape, delta, bucketDeltas } = require("../lib/metrics");
const { connectPublisher } = require("../lib/load");
const { histogramQuantile, round } = require("../lib/stats");
const { System } = require("../config");

const SERVICE = "notification-service";
const QUEUE = `${SERVICE}.events`;
const LATENCY = "message_end_to_end_latency_seconds";
const SCRIPT = path.join(__dirname, "../k6/workflow.js");
const PAGE_SIZE = 100;
const Load = Object.freeze({ MESSAGES: "messages", WORKFLOWS: "workflows" });

const messageLoad = async ({ patientId, platform, parameters, variant }) => {
  const publisher = await connectPublisher(platform.settings);
  const before = await scrape(SERVICE);
  let after = before;
  const count = (outcome) =>
    delta(before, after, "messages_processed_total", {
      queue: QUEUE,
      outcome,
    });
  const startedAt = Date.now();
  const published = await publisher.publishAtRate(
    variant.rate,
    parameters.seconds,
    patientId,
  );
  const drained = await waitFor(async () => {
    after = await scrape(SERVICE).catch(() => after);
    return count("success") + count("dead_lettered") >= published.sent;
  }, parameters.drainSeconds);
  const totalSeconds = (Date.now() - startedAt) / 1000;
  await publisher.close();
  if (!drained) {
    await platform.purge(QUEUE);
  }
  const buckets = bucketDeltas(before, after, LATENCY, { queue: QUEUE });
  return {
    requestedPerSecond: variant.rate,
    publishedPerSecond: round(published.sent / published.seconds),
    processedPerSecond: round(count("success") / totalSeconds),
    sent: published.sent,
    errors: count("dead_lettered"),
    unprocessed: published.sent - count("success") - count("dead_lettered"),
    p50Seconds: histogramQuantile(0.5, buckets),
    p95Seconds: histogramQuantile(0.95, buckets),
    p99Seconds: histogramQuantile(0.99, buckets),
  };
};

const sagasSince = async (startedAt) => {
  const rows = [];
  for (let page = 1; ; page += 1) {
    const { body } = await api(
      "GET",
      url("saga-orchestrator", `/sagas?limit=${PAGE_SIZE}&page=${page}`),
    );
    const recent = (body?.data ?? []).filter(
      (saga) => Date.parse(saga.started_at) >= startedAt,
    );
    rows.push(...recent);
    if (recent.length < PAGE_SIZE) {
      return rows;
    }
  }
};

const sagaLatency = async (startedAt, drainSeconds) => {
  let rows = [];
  await waitFor(async () => {
    rows = await sagasSince(startedAt);
    return rows.every((saga) => saga.completed_at);
  }, drainSeconds);
  const seconds = rows
    .filter((saga) => saga.status === "COMPLETED")
    .map(
      (saga) =>
        (Date.parse(saga.completed_at) - Date.parse(saga.started_at)) / 1000,
    )
    .sort((a, b) => a - b);
  const percentile = (share) =>
    seconds.length
      ? round(seconds[Math.ceil(share * seconds.length) - 1])
      : null;
  return {
    sagasCompleted: seconds.length,
    sagasNotCompleted: rows.length - seconds.length,
    sagaP50Seconds: percentile(0.5),
    sagaP95Seconds: percentile(0.95),
    sagaP99Seconds: percentile(0.99),
  };
};

const workflowLoad = async (context) => {
  const { system, patientId, platform, parameters, variant } = context;
  const target =
    system === System.REST
      ? url("appointment-service", "/workflows/patient-care")
      : url("saga-orchestrator", "/sagas/patient-care");
  const startedAt = Date.now() - 1000;
  const summary = await platform.k6(SCRIPT, {
    TARGET: target.replace("localhost", "host.docker.internal"),
    BODY: JSON.stringify(workflowBody(patientId)),
    RATE: variant.rate,
    DURATION: `${parameters.seconds}s`,
  });
  return {
    requestedPerSecond: variant.rate,
    acceptedPerSecond: round(summary.rate),
    requests: summary.requests,
    errorPercent: round(summary.failedRate * 100),
    dropped: summary.dropped,
    httpP50Ms: round(summary.p50),
    httpP95Ms: round(summary.p95),
    httpP99Ms: round(summary.p99),
    ...(system === System.RABBITMQ &&
      (await sagaLatency(startedAt, parameters.drainSeconds))),
  };
};

module.exports = async (context) => {
  const { system, platform, variant, report, repeat } = context;
  const patientId = await createPatient(system);
  const stopSampling = platform.sampleResources();
  const measure = variant.load === Load.MESSAGES ? messageLoad : workflowLoad;
  const result = await measure({ ...context, patientId });
  report.resources(`${variant.load}-${variant.rate}-${repeat}`, stopSampling());
  return { variant: `${variant.load}-${variant.rate}/s`, ...result };
};

module.exports.variants = (parameters, system) => [
  ...parameters.workflowRates.map((rate) => ({ load: Load.WORKFLOWS, rate })),
  ...(system === System.RABBITMQ
    ? parameters.messageRates.map((rate) => ({ load: Load.MESSAGES, rate }))
    : []),
];
