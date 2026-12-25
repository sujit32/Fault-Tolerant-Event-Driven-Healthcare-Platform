const {
  api,
  ok,
  url,
  sleep,
  createPatient,
  inBatches,
} = require("../lib/client");
const { scrape, delta } = require("../lib/metrics");
const { connectPublisher, INVALID_BODY } = require("../lib/load");
const { round } = require("../lib/stats");
const { System, TopologyProfile } = require("../config");

const SERVICE = "notification-service";
const QUEUE = `${SERVICE}.events`;
const SAMPLE_MS = 500;
const SETTLE_MS = 2000;

const overRest = async ({ patientId, parameters, variant }) => {
  const every = Math.round(1 / variant.ratio);
  const startedAt = Date.now();
  const results = await inBatches(
    parameters.messages,
    parameters.concurrency,
    async (index) => {
      const invalid = index % every === 0;
      const result = await api(
        "POST",
        url(SERVICE, "/notifications"),
        invalid
          ? INVALID_BODY
          : {
              patientId,
              type: "SYSTEM_ALERT",
              subject: "Load",
              message: "Load",
            },
      );
      return { invalid, success: ok(result) };
    },
  );
  const invalid = results.filter((r) => r.invalid);
  const valid = results.filter((r) => !r.invalid);
  return {
    invalidSent: invalid.length,
    deadLettered: 0,
    rejected: invalid.filter((r) => !r.success).length,
    validSent: valid.length,
    validCompleted: valid.filter((r) => r.success).length,
    secondsToAllValid: round((Date.now() - startedAt) / 1000),
    requeues: 0,
  };
};

const overRabbitmq = async ({ patientId, parameters, platform, variant }) => {
  const publisher = await connectPublisher(platform.settings);
  const before = await scrape(SERVICE);
  let after = before;
  let allValidAt = null;
  const count = (outcome) =>
    delta(before, after, "messages_processed_total", {
      queue: QUEUE,
      outcome,
    });
  const startedAt = Date.now();
  const sent = await publisher.publishMix(
    parameters.messages,
    variant.ratio,
    patientId,
  );

  while (Date.now() - startedAt < parameters.windowSeconds * 1000) {
    after = await scrape(SERVICE);
    if (!allValidAt && count("success") >= sent.valid) {
      allValidAt = Date.now();
      if (variant.profile === TopologyProfile.EVENTS) {
        await sleep(SETTLE_MS);
        after = await scrape(SERVICE);
        break;
      }
    }
    await sleep(SAMPLE_MS);
  }
  await publisher.close();
  await platform.purge(QUEUE);

  return {
    invalidSent: sent.invalid,
    deadLettered: count("dead_lettered"),
    rejected: 0,
    validSent: sent.valid,
    validCompleted: count("success"),
    secondsToAllValid: allValidAt
      ? round((allValidAt - startedAt) / 1000)
      : null,
    requeues: count("requeued"),
  };
};

module.exports = async (context) => {
  const { system, variant } = context;
  const patientId = await createPatient(system);
  const measure = system === System.REST ? overRest : overRabbitmq;
  const result = await measure({ ...context, patientId });
  return {
    variant: [variant.profile, `poison-${variant.ratio * 100}%`]
      .filter(Boolean)
      .join(" "),
    ...result,
    validCompletedPercent: round(
      (result.validCompleted / result.validSent) * 100,
    ),
  };
};

module.exports.variants = (parameters, system) =>
  (system === System.REST ? [undefined] : parameters.profiles).flatMap(
    (profile) => parameters.ratios.map((ratio) => ({ profile, ratio })),
  );
