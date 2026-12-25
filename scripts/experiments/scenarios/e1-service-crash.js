const {
  api,
  ok,
  url,
  sleep,
  createPatient,
  appointmentBody,
  startWorkflow,
  refreshWorkflows,
  waitFor,
} = require("../lib/client");
const { round } = require("../lib/stats");

const DEGRADED_BELOW = 0.95;
const CRASHED = "billing-service";

const probes = (patientId) => ({
  patient: () => api("GET", url("patient-service", `/patients/${patientId}`)),
  appointment: () =>
    api(
      "POST",
      url("appointment-service", "/appointments"),
      appointmentBody(patientId),
    ),
  lab: () =>
    api("POST", url("lab-service", "/lab-orders"), {
      patientId,
      testName: "Probe",
    }),
  pharmacy: () =>
    api("POST", url("pharmacy-service", "/prescriptions"), {
      patientId,
      medicationName: "Probe",
      dosage: "1",
      frequency: "daily",
      quantity: 1,
    }),
  notification: () =>
    api("POST", url("notification-service", "/notifications"), {
      patientId,
      type: "SYSTEM_ALERT",
      subject: "Probe",
      message: "Probe",
    }),
});

module.exports = async ({ system, platform, parameters, report, repeat }) => {
  const {
    preSeconds,
    outageSeconds,
    postSeconds,
    intervalMs,
    drainSeconds,
    probeLimitMs,
  } = parameters;
  const patientId = await createPatient(system);
  const checks = probes(patientId);
  const workflows = [];
  const observations = [];
  const pending = [];
  const stopSampling = platform.sampleResources();
  const startedAt = Date.now();
  let stopRequested = false;
  let startRequested = false;
  let down = false;
  let restartedAt = null;
  let recovery = Promise.resolve(null);
  let action = Promise.resolve();

  const elapsed = () => (Date.now() - startedAt) / 1000;

  while (elapsed() < preSeconds + outageSeconds + postSeconds) {
    if (!stopRequested && elapsed() >= preSeconds) {
      stopRequested = true;
      action = platform.kill(CRASHED).then(() => (down = true));
    }
    if (!startRequested && elapsed() >= preSeconds + outageSeconds) {
      startRequested = true;
      await action;
      down = false;
      restartedAt = Date.now();
      action = platform.start(CRASHED);
      recovery = waitFor(
        async () => ok(await api("GET", url(CRASHED, "/health"))),
        drainSeconds,
      ).then((healthy) => (healthy ? (Date.now() - restartedAt) / 1000 : null));
    }
    const during = down;
    pending.push(
      startWorkflow(system, patientId).then((workflow) =>
        workflows.push({ ...workflow, during }),
      ),
    );
    Object.entries(checks).forEach(([service, check]) => {
      pending.push(
        check().then((result) =>
          observations.push({
            service,
            during,
            success: ok(result) && result.ms <= probeLimitMs,
          }),
        ),
      );
    });
    await sleep(intervalMs);
  }
  await action;
  const loadEndedAt = Date.now();
  await Promise.all(pending);
  const serviceRecoverySeconds = await recovery;
  const drained = await waitFor(
    async () => (await refreshWorkflows(workflows)) === 0,
    drainSeconds,
  );
  const drainSecondsAfterLoad = drained
    ? round((Date.now() - loadEndedAt) / 1000)
    : null;
  report.resources(`outage-${repeat}`, stopSampling());

  const availability = Object.fromEntries(
    Object.keys(checks).map((service) => {
      const rows = observations.filter(
        (row) => row.service === service && row.during,
      );
      return [
        service,
        rows.length
          ? round(rows.filter((row) => row.success).length / rows.length)
          : null,
      ];
    }),
  );
  const degraded = Object.values(availability).filter(
    (share) => share !== null && share < DEGRADED_BELOW,
  ).length;
  const count = (status) =>
    workflows.filter((workflow) => workflow.status === status).length;
  return {
    variant: "billing-outage",
    workflowsStarted: workflows.length,
    completed: count("COMPLETED"),
    failed: count("FAILED") + count("REJECTED"),
    compensationFailed: count("COMPENSATION_FAILED"),
    pending: count("PENDING"),
    completedDuringOutage: workflows.filter(
      (w) => w.during && w.status === "COMPLETED",
    ).length,
    degradedServices: degraded,
    degradedPercent: (degraded / Object.keys(checks).length) * 100,
    ...Object.fromEntries(
      Object.entries(availability).map(([service, share]) => [
        `${service}Availability`,
        share,
      ]),
    ),
    serviceRecoverySeconds,
    drainSecondsAfterLoad,
  };
};

module.exports.variants = () => [{}];
