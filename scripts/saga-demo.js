const { randomUUID } = require("crypto");

const HOST = process.env.SMOKE_HOST || "http://localhost";
const URLS = {
  patient: `${HOST}:3001/patients`,
  appointment: `${HOST}:3002/appointments`,
  lab: `${HOST}:3003/lab-orders`,
  pharmacy: `${HOST}:3004/prescriptions`,
  billing: `${HOST}:3005/billing`,
  notification: `${HOST}:3006/notifications`,
  saga: `${HOST}:3007/sagas`,
};
const FINAL_STATUSES = ["COMPLETED", "FAILED", "COMPENSATION_FAILED"];
const WAIT_MS = Number(process.env.SAGA_DEMO_WAIT_MS || 120000);
const POLL_MS = 500;
const SETTLE_MS = 2000;

let passed = 0;
let failed = 0;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const api = async (method, url, body) => {
  const response = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
};

const check = (label, ok, detail = "") => {
  if (ok) {
    passed += 1;
    console.log(`  ok   ${label}`);
  } else {
    failed += 1;
    console.log(`  FAIL ${label} ${detail}`);
  }
};

const eventually = async (action, accept) => {
  const deadline = Date.now() + WAIT_MS;
  let last = await action().catch(() => null);
  while (!(last && accept(last)) && Date.now() < deadline) {
    await sleep(POLL_MS);
    last = await action().catch(() => null);
  }
  return last;
};

const createPatient = async () => {
  const { body } = await api("POST", URLS.patient, {
    firstName: "Saga",
    lastName: "Demo",
    email: `saga.${randomUUID()}@example.test`,
    phoneNumber: "+15550009999",
    dateOfBirth: "1990-01-01",
  });
  for (const service of [
    "appointment",
    "lab",
    "pharmacy",
    "billing",
    "notification",
  ]) {
    await eventually(
      () => api("GET", `${URLS[service]}/patient/${body.id}`),
      (result) => result.status === 200,
    );
  }
  return body.id;
};

const sagaRequest = (patientId, billing = { amountCharged: 120 }) => ({
  patientId,
  appointment: {
    providerName: "Dr. Saga",
    appointmentType: "Consultation",
    appointmentDate: new Date(Date.now() + 86400000).toISOString(),
  },
  labOrder: { testName: "Full blood count" },
  prescription: {
    medicationName: "Ibuprofen",
    dosage: "200 MG",
    frequency: "As needed",
    quantity: 10,
  },
  billing,
});

const startSaga = async (patientId, billing) =>
  (
    await api(
      "POST",
      `${URLS.saga}/patient-care`,
      sagaRequest(patientId, billing),
    )
  ).body;

const waitForSaga = async (sagaId) =>
  (
    await eventually(
      () => api("GET", `${URLS.saga}/${sagaId}`),
      (result) => FINAL_STATUSES.includes(result.body.status),
    )
  )?.body;

const records = async (patientId) => {
  await sleep(SETTLE_MS);
  const read = async (service) =>
    (await api("GET", `${URLS[service]}/patient/${patientId}`)).body;
  const notifications = await read("notification");
  return {
    appointments: (await read("appointment")).map((row) => row.status),
    labOrders: (await read("lab")).map((row) => row.status),
    prescriptions: (await read("pharmacy")).map((row) => row.status),
    bills: (await read("billing")).map((row) => row.status),
    notifications: notifications.data.map((row) => row.type),
  };
};

const matches = (label, actual, expected) =>
  check(
    label,
    JSON.stringify(actual) === JSON.stringify(expected),
    JSON.stringify(actual),
  );

const successScenario = async () => {
  console.log("\n1. Successful workflow");
  const patientId = await createPatient();
  const saga = await waitForSaga((await startSaga(patientId)).saga_id);
  check("saga completed", saga?.status === "COMPLETED", saga?.error_message);
  matches("records match a completed workflow", await records(patientId), {
    appointments: ["SCHEDULED"],
    labOrders: ["ORDERED"],
    prescriptions: ["ACTIVE"],
    bills: ["PENDING"],
    notifications: ["APPOINTMENT_SCHEDULED"],
  });
};

const compensationScenario = async () => {
  console.log("\n2. Billing step fails, earlier steps are compensated");
  const patientId = await createPatient();
  const started = await startSaga(patientId, { amountCharged: -5 });
  const saga = await waitForSaga(started.saga_id);
  check("saga failed after compensation", saga?.status === "FAILED");
  check("failed step is BILLING", saga?.failed_step === "BILLING");
  matches("records are compensated", await records(patientId), {
    appointments: ["CANCELLED"],
    labOrders: ["CANCELLED"],
    prescriptions: [],
    bills: [],
    notifications: [],
  });
};

const rejectionScenario = async () => {
  console.log("\n3. Unknown patient is rejected at the first step");
  const saga = await waitForSaga((await startSaga(randomUUID())).saga_id);
  check("saga failed", saga?.status === "FAILED");
  check("failed step is APPOINTMENT", saga?.failed_step === "APPOINTMENT");
  const invalid = await api("POST", `${URLS.saga}/patient-care`, {});
  check("invalid request returns 400", invalid.status === 400);
};

const describe = (saga) =>
  console.log(
    JSON.stringify(
      {
        sagaId: saga.saga_id,
        status: saga.status,
        currentStep: saga.current_step,
        completedSteps: saga.completed_steps,
        failedStep: saga.failed_step,
        error: saga.error_message,
        startedAt: saga.started_at,
        completedAt: saga.completed_at,
      },
      null,
      2,
    ),
  );

const COMMANDS = {
  async run() {
    await successScenario();
    await compensationScenario();
    await rejectionScenario();
    console.log(`\n${passed} passed, ${failed} failed`);
    process.exitCode = failed > 0 ? 1 : 0;
  },
  async patient() {
    console.log(await createPatient());
  },
  async start(patientId) {
    if (!patientId) {
      throw new Error("Usage: saga-demo.js start <patientId>");
    }
    const saga = await startSaga(patientId);
    console.log(saga.saga_id);
  },
  async watch(sagaId) {
    const saga = await waitForSaga(sagaId);
    if (!saga) {
      throw new Error("Saga not found");
    }
    describe(saga);
    console.log(await records(saga.payload.patientId));
  },
};

const [command = "run", argument] = process.argv.slice(2);

if (!COMMANDS[command]) {
  console.error(
    "Usage: saga-demo.js [run|patient|start <patientId>|watch <sagaId>]",
  );
  process.exit(1);
}

COMMANDS[command](argument).catch((err) => {
  console.error(err.message);
  process.exit(1);
});
