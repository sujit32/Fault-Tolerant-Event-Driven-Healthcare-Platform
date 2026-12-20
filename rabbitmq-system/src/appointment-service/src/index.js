const { startService } = require("@healthcare/shared/start-service");
const { closePool } = require("@healthcare/shared/pg-pool");
const { AmqpManager } = require("@healthcare/shared/amqp-connection");
const { createPublisher } = require("@healthcare/shared/publisher");
const { startOutboxRelay } = require("@healthcare/shared/outbox-relay");
const { ServiceName } = require("@healthcare/shared/enums");
const { startConsumer } = require("@healthcare/shared/consumer");
const { withIdempotency } = require("@healthcare/shared/idempotent-handler");
const { closeRedis } = require("@healthcare/shared/redis-client");
const app = require("./app");

const manager = new AmqpManager();
manager.start();
const publisher = createPublisher(manager);
const relay = startOutboxRelay({ publisher });
const consumer = startConsumer({
  manager,
  service: ServiceName.APPOINTMENT,
  handler: withIdempotency(require("./consumers"), {
    service: ServiceName.APPOINTMENT,
  }),
});

startService({
  name: ServiceName.APPOINTMENT,
  app,
  closers: [
    () => relay.stop(),
    () => consumer.stop(),
    () => manager.close(),
    closeRedis,
    closePool,
  ],
});
