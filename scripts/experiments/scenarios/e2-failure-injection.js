const {
  api,
  ok,
  url,
  createPatient,
  inBatches,
  waitFor,
} = require("../lib/client");
const { scrape, delta } = require("../lib/metrics");
const { connectPublisher } = require("../lib/load");
const { round, mean } = require("../lib/stats");
const { System } = require("../config");

const SERVICE = "notification-service";
const QUEUE = `${SERVICE}.events`;
const LATENCY = "message_end_to_end_latency_seconds";

const overRest = async ({ patientId, parameters }) => {
  const results = await inBatches(
    parameters.messages,
    parameters.concurrency,
    () =>
      api("POST", url(SERVICE, "/notifications"), {
        patientId,
        type: "LAB_RESULT_READY",
        subject: "Lab result ready",
        message: "Your result is ready",
      }),
  );
  const succeeded = results.filter(ok);
  return {
    firstAttemptSuccess: succeeded.length,
    successAfterRetry: 0,
    finalFailures: results.length - succeeded.length,
    retries: 0,
    meanDelayMs: succeeded.length
      ? round(mean(succeeded.map((r) => r.ms)))
      : null,
  };
};

const overRabbitmq = async ({ patientId, parameters, platform }) => {
  const publisher = await connectPublisher(platform.settings);
  const before = await scrape(SERVICE);
  let after = before;
  const count = (outcome, extra = {}) =>
    delta(before, after, "messages_processed_total", {
      queue: QUEUE,
      outcome,
      ...extra,
    });
  await publisher.publishMix(parameters.messages, 0, patientId);
  await waitFor(async () => {
    after = await scrape(SERVICE);
    return count("success") + count("dead_lettered") >= parameters.messages;
  }, parameters.drainSeconds);
  await publisher.close();

  const completed = delta(before, after, `${LATENCY}_count`, { queue: QUEUE });
  const first = count("success", { attempt: "1" });
  return {
    firstAttemptSuccess: first,
    successAfterRetry: count("success") - first,
    finalFailures: count("dead_lettered"),
    retries: count("retry"),
    meanDelayMs: completed
      ? round(
          (delta(before, after, `${LATENCY}_sum`, { queue: QUEUE }) * 1000) /
            completed,
        )
      : null,
  };
};

module.exports = async (context) => {
  const { system, platform, parameters, variant } = context;
  const patientId = await createPatient(system);
  await platform.setFailureRate(SERVICE, variant.rate);
  try {
    const measure = system === System.REST ? overRest : overRabbitmq;
    const result = await measure({ ...context, patientId });
    return {
      variant: `failure-${variant.rate * 100}%`,
      messages: parameters.messages,
      ...result,
      deliveredPercent: round(
        ((result.firstAttemptSuccess + result.successAfterRetry) /
          parameters.messages) *
          100,
      ),
    };
  } finally {
    await platform.setFailureRate(SERVICE, 0);
  }
};

module.exports.variants = (parameters) =>
  parameters.rates.map((rate) => ({ rate }));
