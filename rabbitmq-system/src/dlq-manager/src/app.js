const { createApp } = require("@healthcare/shared/create-app");
const { query } = require("@healthcare/shared/pg-pool");
const { ServiceName } = require("@healthcare/shared/enums");
const { ExchangeName } = require("@healthcare/shared/topology");
const { createDlqRouter } = require("@healthcare/shared/http/dlq.router");
const {
  createDlqService,
} = require("@healthcare/shared/domain/dlq/dlq.service");

module.exports = ({ publisher }) => {
  const service = createDlqService({
    publishReplay: ({ service: target, content, messageId, headers }) =>
      publisher.publishRaw(ExchangeName.RETRY, target, content, {
        messageId,
        headers,
      }),
  });

  return createApp({
    name: ServiceName.DLQ_MANAGER,
    healthChecks: [() => query("SELECT 1")],
    injectHttpFailures: false,
    registerRoutes: (app) => {
      app.use("/dlq", createDlqRouter(service));
    },
  });
};
