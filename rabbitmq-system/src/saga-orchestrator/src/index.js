const { startService } = require("@healthcare/shared/start-service");
const { closePool } = require("@healthcare/shared/pg-pool");
const { AmqpManager } = require("@healthcare/shared/amqp-connection");
const { createPublisher } = require("@healthcare/shared/publisher");
const { startOutboxRelay } = require("@healthcare/shared/outbox-relay");
const { ServiceName } = require("@healthcare/shared/enums");
const { startConsumer } = require("@healthcare/shared/consumer");
const { withIdempotency } = require("@healthcare/shared/idempotent-handler");
const { closeRedis } = require("@healthcare/shared/redis-client");
const {
  createSagaOrchestrator,
  startSagaSweeper,
} = require("@healthcare/shared/domain/saga/orchestrator.service");
const createSagaApp = require("./app");
const createSagaDispatcher = require("./consumers");

const orchestrator = createSagaOrchestrator();
const manager = new AmqpManager();
manager.start();
const publisher = createPublisher(manager);
const relay = startOutboxRelay({ publisher });
const consumer = startConsumer({
  manager,
  service: ServiceName.SAGA_ORCHESTRATOR,
  handler: withIdempotency(createSagaDispatcher(orchestrator), {
    service: ServiceName.SAGA_ORCHESTRATOR,
  }),
});
const sweeper = startSagaSweeper(orchestrator);

startService({
  name: ServiceName.SAGA_ORCHESTRATOR,
  app: createSagaApp(orchestrator),
  closers: [
    () => sweeper.stop(),
    () => relay.stop(),
    () => consumer.stop(),
    () => manager.close(),
    closeRedis,
    closePool,
  ],
});
