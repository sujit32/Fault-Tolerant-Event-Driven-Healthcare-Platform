const {
  sleep,
  createPatient,
  inBatches,
  startWorkflow,
  refreshWorkflows,
  patientRecords,
  isConsistent,
  waitFor,
} = require("../lib/client");
const { round } = require("../lib/stats");
const { System } = require("../config");

const RESTART = "orchestrator-restart";
const ORCHESTRATOR = "saga-orchestrator";
const SETTLE_MS = 5000;
const PARTITION_LEAD_MS = 2000;

module.exports = async ({
  system,
  platform,
  parameters,
  variant,
  report,
  repeat,
}) => {
  const patients = await inBatches(parameters.workflows, 5, (index) =>
    createPatient(system, index),
  );
  const pending = [];
  const workflows = [];
  const start = (patientId) =>
    pending.push(
      startWorkflow(system, patientId).then((w) => workflows.push(w)),
    );
  const name =
    variant.fault === RESTART ? RESTART : `partition-${variant.seconds}s`;
  const stopSampling = platform.sampleResources();
  let faultEndedAt;

  if (variant.fault === RESTART) {
    patients.forEach(start);
    await sleep(100);
    await platform.kill(ORCHESTRATOR);
    await sleep(parameters.restartSeconds * 1000);
    faultEndedAt = Date.now();
    await platform.start(ORCHESTRATOR);
    await platform.waitReady();
  } else {
    const rest = system === System.REST;
    const partition = platform
      .partition(
        rest ? "appointment-service" : "pharmacy-service",
        rest
          ? platform.container("pharmacy-service")
          : platform.brokerContainer,
        variant.seconds,
      )
      .then(() => (faultEndedAt = Date.now()));
    const launch = async () => {
      await sleep(PARTITION_LEAD_MS);
      for (const patientId of patients) {
        start(patientId);
        await sleep(parameters.intervalMs);
      }
    };
    await Promise.all([partition, launch()]);
  }

  await Promise.all(pending);
  await waitFor(
    async () => (await refreshWorkflows(workflows)) === 0,
    parameters.drainSeconds,
  );
  const settledAt = Date.now();
  await sleep(SETTLE_MS);
  report.resources(`${name}-${repeat}`, stopSampling());

  let consistent = 0;
  for (const workflow of workflows) {
    const records = await patientRecords(workflow.patientId);
    consistent += isConsistent(workflow.status, records) ? 1 : 0;
  }
  const count = (status) => workflows.filter((w) => w.status === status).length;
  const compensated = count("FAILED");
  const attempted = compensated + count("COMPENSATION_FAILED");

  return {
    variant: name,
    workflows: patients.length,
    accepted: workflows.length - count("REJECTED"),
    completed: count("COMPLETED"),
    failed: compensated,
    compensationFailed: count("COMPENSATION_FAILED"),
    pending: count("PENDING"),
    compensationSuccessPercent:
      system === System.RABBITMQ && attempted
        ? round((compensated / attempted) * 100)
        : null,
    convergenceSeconds: round(Math.max(0, settledAt - faultEndedAt) / 1000),
    consistentPercent: round((consistent / workflows.length) * 100),
  };
};

module.exports.variants = (parameters, system) => [
  ...parameters.partitions.map((seconds) => ({ seconds })),
  ...(system === System.RABBITMQ ? [{ fault: RESTART }] : []),
];
