const { createApp } = require("@healthcare/shared/create-app");
const { query } = require("@healthcare/shared/pg-pool");
const { ServiceName } = require("@healthcare/shared/enums");
const { createSagaRouter } = require("@healthcare/shared/http/saga.router");

module.exports = (orchestrator) =>
  createApp({
    name: ServiceName.SAGA_ORCHESTRATOR,
    healthChecks: [() => query("SELECT 1")],
    injectHttpFailures: false,
    registerRoutes: (app) => {
      app.use("/sagas", createSagaRouter(orchestrator));
    },
  });
