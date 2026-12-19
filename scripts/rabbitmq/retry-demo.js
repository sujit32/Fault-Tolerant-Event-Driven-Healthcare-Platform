const { AmqpManager } = require("@healthcare/shared/amqp-connection");
const { createPublisher } = require("@healthcare/shared/publisher");
const { startConsumer } = require("@healthcare/shared/consumer");
const { DLQ_QUEUE, eventsQueue } = require("@healthcare/shared/topology");
const { createEvent } = require("@healthcare/shared/message-utils");
const { EventType, ServiceName } = require("@healthcare/shared/enums");
const { MessageProcessingError } = require("@healthcare/shared/errors");

const POISON_MODE = process.argv.includes("--poison");
const DLQ_WAIT_MS = 120000;
const POLL_MS = 100;
const EXPECTED_DELAYS_MS = [1000, 2000, 4000, 8000, 16000];
const JITTER_FACTOR = 1.1;
const SCHEDULING_SLACK_MS = 1500;
const POISON_PAYLOAD = "{not json";

const waitFor = async (condition, timeoutMs) => {
  const deadline = Date.now() + timeoutMs;
  while (!condition()) {
    if (Date.now() > deadline) {
      throw new Error(
        "Timed out waiting for the message to reach the dead letter queue",
      );
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
};

const results = [];
const check = (name, condition, detail = "") => {
  results.push(condition);
  console.log(
    `  ${condition ? "ok  " : "FAIL"} ${name} ${condition ? "" : detail}`,
  );
};

const run = async () => {
  const manager = new AmqpManager();
  await manager.start();
  const publisher = createPublisher(manager);

  const attempts = [];
  let labDeliveries = 0;
  let deadLettered = null;

  const failing = startConsumer({
    manager,
    service: ServiceName.APPOINTMENT,
    handler: async (event, { retryCount }) => {
      attempts.push({ at: Date.now(), retryCount });
      throw new MessageProcessingError("demo failure", event.eventId, true);
    },
  });
  const healthy = startConsumer({
    manager,
    service: ServiceName.LAB,
    handler: async () => {
      labDeliveries += 1;
    },
  });
  await Promise.all([failing.ready, healthy.ready]);

  const connection = await manager.ready();
  const watcher = await connection.createChannel();
  await watcher.consume(DLQ_QUEUE, (msg) => {
    if (msg) {
      deadLettered = { at: Date.now(), headers: msg.properties.headers };
      watcher.ack(msg);
    }
  });

  const startedAt = Date.now();
  if (POISON_PAYLOAD && POISON_MODE) {
    await publisher.publishToQueue(
      eventsQueue(ServiceName.APPOINTMENT),
      Buffer.from(POISON_PAYLOAD),
    );
  } else {
    await publisher.publishEvent(
      createEvent({
        eventType: EventType.PATIENT_CREATED,
        aggregateId: "demo",
        payload: { demo: true },
      }),
    );
  }

  console.log(
    POISON_MODE
      ? "Published an invalid JSON message"
      : "Published patient.created, handler always fails",
  );
  await waitFor(() => deadLettered, DLQ_WAIT_MS);
  console.log(
    `Reached ${DLQ_QUEUE} after ${((deadLettered.at - startedAt) / 1000).toFixed(1)} s\n`,
  );

  if (POISON_MODE) {
    check("handler was never called", attempts.length === 0);
    check(
      "message went to the dead letter queue immediately",
      deadLettered.at - startedAt < 5000,
    );
  } else {
    attempts.forEach((attempt, index) => {
      const gap =
        index === 0
          ? "-"
          : `${((attempt.at - attempts[index - 1].at) / 1000).toFixed(2)} s`;
      console.log(
        `  attempt ${index + 1}  x-retry-count=${attempt.retryCount}  gap=${gap}`,
      );
    });
    console.log("");
    check(
      "six attempts (first try plus five retries)",
      attempts.length === 6,
      `got ${attempts.length}`,
    );
    check(
      "retry count header increments 0 to 5",
      attempts.map((attempt) => attempt.retryCount).join(",") === "0,1,2,3,4,5",
    );
    EXPECTED_DELAYS_MS.forEach((expected, index) => {
      const next = attempts[index + 1];
      const gap = next ? next.at - attempts[index].at : -1;
      const max = expected * JITTER_FACTOR + SCHEDULING_SLACK_MS;
      check(
        `gap ${index + 1} is about ${expected / 1000} s`,
        gap >= expected && gap <= max,
        `got ${gap} ms`,
      );
    });
  }
  check(
    "other services received the event once, not on retries",
    labDeliveries === (POISON_MODE ? 0 : 1),
    `lab deliveries: ${labDeliveries}`,
  );

  await manager.close();
  const failed = results.filter((passed) => !passed).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
};

run().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
