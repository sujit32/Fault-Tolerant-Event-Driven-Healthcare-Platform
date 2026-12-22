const { startService } = require("@healthcare/shared/start-service");
const { closePool } = require("@healthcare/shared/pg-pool");
const { AmqpManager } = require("@healthcare/shared/amqp-connection");
const { createPublisher } = require("@healthcare/shared/publisher");
const { startDlqConsumer } = require("@healthcare/shared/dlq-consumer");
const { ServiceName } = require("@healthcare/shared/enums");
const createDlqApp = require("./app");

const manager = new AmqpManager();
manager.start();
const publisher = createPublisher(manager);
const consumer = startDlqConsumer({ manager });

startService({
  name: ServiceName.DLQ_MANAGER,
  app: createDlqApp({ publisher }),
  closers: [() => consumer.stop(), () => manager.close(), closePool],
});
