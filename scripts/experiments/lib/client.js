const { randomUUID } = require("crypto");
const { PORTS, System } = require("../config");

const HOST = process.env.SMOKE_HOST || "http://localhost";
const POLL_MS = 500;
const REQUEST_TIMEOUT_MS = 60000;
const FINAL_STATUSES = ["COMPLETED", "FAILED", "COMPENSATION_FAILED"];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const url = (service, path = "") => `${HOST}:${PORTS[service]}${path}`;

const api = async (method, target, body) => {
  const startedAt = Date.now();
  try {
    const response = await fetch(target, {
      method,
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : body && JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    return {
      status: response.status,
      body: await response.json().catch(() => null),
      ms: Date.now() - startedAt,
    };
  } catch (error) {
    return { status: 0, body: null, ms: Date.now() - startedAt };
  }
};

const ok = (result) => result.status >= 200 && result.status < 300;

const waitFor = async (check, timeoutSeconds, label) => {
  const deadline = Date.now() + timeoutSeconds * 1000;
  while (Date.now() < deadline) {
    if (await check()) {
      return true;
    }
    await sleep(POLL_MS);
  }
  if (label) {
    throw new Error(`Timed out waiting for ${label}`);
  }
  return false;
};

const inBatches = async (count, size, task) => {
  const results = [];
  for (let start = 0; start < count; start += size) {
    const batch = Array.from(
      { length: Math.min(size, count - start) },
      (_, index) => task(start + index),
    );
    results.push(...(await Promise.all(batch)));
  }
  return results;
};

const createPatient = async (system) => {
  const created = await api("POST", url("patient-service", "/patients"), {
    firstName: "Load",
    lastName: "Test",
    email: `load.${randomUUID()}@example.test`,
    phoneNumber: "+15550007777",
    dateOfBirth: "1990-01-01",
  });
  if (!ok(created)) {
    throw new Error(`Could not create a patient: ${created.status}`);
  }
  if (system === System.RABBITMQ) {
    for (const [service, path] of [
      ["appointment-service", "/appointments"],
      ["lab-service", "/lab-orders"],
      ["pharmacy-service", "/prescriptions"],
      ["billing-service", "/billing"],
      ["notification-service", "/notifications"],
    ]) {
      await waitFor(
        async () =>
          ok(
            await api(
              "GET",
              url(service, `${path}/patient/${created.body.id}`),
            ),
          ),
        60,
        `patient replica in ${service}`,
      );
    }
  }
  return created.body.id;
};

const appointmentBody = (patientId) => ({
  patientId,
  providerName: "Dr. Load",
  appointmentType: "Consultation",
  appointmentDate: new Date(Date.now() + 86400000).toISOString(),
});

const workflowBody = (patientId) => ({
  patientId,
  appointment: appointmentBody(patientId),
  labOrder: { testName: "Full blood count" },
  prescription: {
    medicationName: "Ibuprofen",
    dosage: "200 MG",
    frequency: "As needed",
    quantity: 10,
  },
  billing: { amountCharged: 120 },
});

const startWorkflow = async (system, patientId) => {
  const startedAt = Date.now();
  if (system === System.REST) {
    const result = await api(
      "POST",
      url("appointment-service", "/workflows/patient-care"),
      workflowBody(patientId),
    );
    return {
      patientId,
      startedAt,
      status: ok(result) ? "COMPLETED" : "FAILED",
    };
  }
  const result = await api(
    "POST",
    url("saga-orchestrator", "/sagas/patient-care"),
    workflowBody(patientId),
  );
  return ok(result)
    ? { patientId, startedAt, sagaId: result.body.saga_id, status: "PENDING" }
    : { patientId, startedAt, status: "REJECTED" };
};

const refreshWorkflows = async (workflows) => {
  const open = workflows.filter((workflow) => workflow.status === "PENDING");
  await inBatches(open.length, 20, async (index) => {
    const result = await api(
      "GET",
      url("saga-orchestrator", `/sagas/${open[index].sagaId}`),
    );
    if (ok(result) && FINAL_STATUSES.includes(result.body.status)) {
      open[index].status = result.body.status;
    }
  });
  return workflows.filter((workflow) => workflow.status === "PENDING").length;
};

const patientRecords = async (patientId) => {
  const statuses = async (service, path) => {
    const result = await api(
      "GET",
      url(service, `${path}/patient/${patientId}`),
    );
    if (!ok(result)) {
      throw new Error(`Could not read ${service}`);
    }
    return (result.body.data ?? result.body)
      .map((row) => row.status)
      .filter((status) => status !== "CANCELLED");
  };
  return {
    appointments: await statuses("appointment-service", "/appointments"),
    labOrders: await statuses("lab-service", "/lab-orders"),
    prescriptions: await statuses("pharmacy-service", "/prescriptions"),
    bills: await statuses("billing-service", "/billing"),
  };
};

const isConsistent = (status, records) => {
  const expected = status === "COMPLETED" ? 1 : 0;
  return Object.values(records).every((rows) => rows.length === expected);
};

module.exports = {
  sleep,
  url,
  api,
  ok,
  waitFor,
  inBatches,
  createPatient,
  appointmentBody,
  workflowBody,
  startWorkflow,
  refreshWorkflows,
  patientRecords,
  isConsistent,
};
