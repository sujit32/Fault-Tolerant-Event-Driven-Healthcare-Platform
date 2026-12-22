const { randomUUID } = require("crypto");
const { AmqpManager } = require("@healthcare/shared/amqp-connection");
const { createPublisher } = require("@healthcare/shared/publisher");
const { createEvent } = require("@healthcare/shared/message-utils");
const { eventsQueue } = require("@healthcare/shared/topology");
const { EventType, ServiceName } = require("@healthcare/shared/enums");

const DLQ_URL = process.env.DLQ_URL || "http://localhost:3008";
const LAB_URL = process.env.LAB_URL || "http://localhost:3003";
const WAIT_MS = 20000;
const POLL_MS = 250;
const POISON = "{not json";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const api = async (base, method, path, body) => {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await response.json().catch(() => null);
  return { status: response.status, json };
};

const eventually = async (action, accept, timeoutMs = WAIT_MS) => {
  const deadline = Date.now() + timeoutMs;
  let last = await action();
  while (!accept(last) && Date.now() < deadline) {
    await sleep(POLL_MS);
    last = await action();
  }
  return last;
};

const results = [];
const check = (name, condition, detail = "") => {
  results.push(condition);
  console.log(
    `  ${condition ? "ok  " : "FAIL"} ${name} ${condition ? "" : detail}`,
  );
};

const findPending = async (queue, raw) => {
  const response = await api(
    DLQ_URL,
    "GET",
    `/dlq?status=PENDING&queue=${queue}&limit=100`,
  );
  return response.json?.data?.find((row) => row.payload_raw === raw);
};

const run = async () => {
  const manager = new AmqpManager();
  await manager.start();
  const publisher = createPublisher(manager);
  const queue = eventsQueue(ServiceName.LAB);

  console.log("1. A poison message is stored");
  const marker = `${POISON} ${randomUUID()}`;
  await publisher.publishToQueue(queue, Buffer.from(marker));
  const stored = await eventually(
    () => findPending(queue, marker),
    (row) => Boolean(row),
  );
  check("message appears in the DLQ store", Boolean(stored));
  check(
    "source queue is the lab events queue",
    stored?.source_queue === queue,
    stored?.source_queue,
  );
  check(
    "payload is kept as written and flagged invalid",
    stored?.payload_raw === marker && stored?.payload_valid === false,
  );
  check(
    "reason is recorded",
    stored?.error_message === "Payload is not valid JSON",
    stored?.error_message,
  );

  console.log("\n2. Replaying a message that is still invalid is refused");
  const refused = await api(DLQ_URL, "POST", `/dlq/${stored.id}/replay`, {});
  check(
    "replay without a correction returns 409",
    refused.status === 409,
    `got ${refused.status}`,
  );

  console.log("\n3. Fix and replay");
  const patientId = randomUUID();
  const before = await api(LAB_URL, "GET", `/lab-orders/patient/${patientId}`);
  check(
    "lab service does not know the patient yet",
    before.status === 404,
    `got ${before.status}`,
  );
  const corrected = createEvent({
    eventType: EventType.PATIENT_CREATED,
    aggregateId: patientId,
    payload: {
      id: patientId,
      first_name: "Replay",
      last_name: "Demo",
      email: `replay.${Date.now()}@example.test`,
      phone_number: "+15559991234",
      status: "ACTIVE",
    },
  });
  const replayed = await api(DLQ_URL, "POST", `/dlq/${stored.id}/replay`, {
    payload: corrected,
  });
  check(
    "replay with a corrected payload succeeds",
    replayed.status === 200 && replayed.json?.status === "REPLAYED",
    JSON.stringify(replayed.json),
  );
  check("replay count is 1", replayed.json?.replay_count === 1);
  const after = await eventually(
    () => api(LAB_URL, "GET", `/lab-orders/patient/${patientId}`),
    (r) => r.status === 200,
  );
  check(
    "lab service processed the corrected event",
    after.status === 200,
    `got ${after.status}`,
  );
  const again = await api(DLQ_URL, "POST", `/dlq/${stored.id}/replay`, {});
  check(
    "a replayed message cannot be replayed again",
    again.status === 409,
    `got ${again.status}`,
  );

  console.log("\n4. Discard");
  const second = `${POISON} ${randomUUID()}`;
  await publisher.publishToQueue(queue, Buffer.from(second));
  const secondRow = await eventually(
    () => findPending(queue, second),
    (row) => Boolean(row),
  );
  check("a second poison message is stored", Boolean(secondRow));
  const discarded = await api(DLQ_URL, "DELETE", `/dlq/${secondRow.id}`);
  check(
    "discard marks it DISCARDED",
    discarded.status === 200 && discarded.json?.status === "DISCARDED",
    JSON.stringify(discarded.json),
  );
  check(
    "a discarded message is no longer pending",
    !(await findPending(queue, second)),
  );
  const discardAgain = await api(DLQ_URL, "DELETE", `/dlq/${secondRow.id}`);
  check(
    "discarding twice returns 409",
    discardAgain.status === 409,
    `got ${discardAgain.status}`,
  );

  console.log("\n5. Statistics and lookups");
  const stats = await api(DLQ_URL, "GET", "/dlq/stats");
  check(
    "stats count replayed and discarded messages",
    stats.json?.byStatus?.REPLAYED >= 1 && stats.json?.byStatus?.DISCARDED >= 1,
    JSON.stringify(stats.json),
  );
  const missing = await api(DLQ_URL, "GET", `/dlq/${randomUUID()}`);
  check(
    "unknown id returns 404",
    missing.status === 404,
    `got ${missing.status}`,
  );
  check(
    "invalid status filter returns 400",
    (await api(DLQ_URL, "GET", "/dlq?status=BOGUS")).status === 400,
  );

  await manager.close();
  const failed = results.filter((passed) => !passed).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
