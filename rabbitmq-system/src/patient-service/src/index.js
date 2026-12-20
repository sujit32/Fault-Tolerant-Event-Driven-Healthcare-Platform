const { startService } = require("@healthcare/shared/start-service");
const { closePool } = require("@healthcare/shared/pg-pool");
const { AmqpManager } = require("@healthcare/shared/amqp-connection");
const { createPublisher } = require("@healthcare/shared/publisher");
const { startOutboxRelay } = require("@healthcare/shared/outbox-relay");
const { ServiceName } = require("@healthcare/shared/enums");
const app = require("./app");

const manager = new AmqpManager();
manager.start();
const publisher = createPublisher(manager);
const relay = startOutboxRelay({ publisher });

startService({
  name: ServiceName.PATIENT,
  app,
  closers: [() => relay.stop(), () => manager.close(), closePool],
});
