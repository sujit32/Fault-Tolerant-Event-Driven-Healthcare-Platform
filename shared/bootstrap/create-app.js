const express = require("express");
const { HealthStatus, HttpStatus } = require("../constants/enums");
const {
  FAILURE_INJECTION_PATH,
  HEALTH_PATH,
  METRICS_PATH,
} = require("../constants/paths");
const {
  assignCorrelationId,
  bindCorrelationContext,
} = require("../middleware/correlation-id");
const {
  errorHandler,
  notFoundHandler,
} = require("../middleware/error-handler");
const {
  failureInjectorMiddleware,
  failureInjectorRouter,
} = require("../middleware/failure-injector");
const {
  initMetrics,
  metricsHandler,
  metricsMiddleware,
} = require("../middleware/metrics");

const createHealthHandler = (name, healthChecks) => async (req, res) => {
  const results = await Promise.allSettled(
    healthChecks.map((check) => check()),
  );
  const healthy = results.every((result) => result.status === "fulfilled");
  res
    .status(healthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE)
    .json({
      status: healthy ? HealthStatus.UP : HealthStatus.DOWN,
      service: name,
    });
};

const createApp = ({
  name,
  registerRoutes,
  healthChecks = [],
  injectHttpFailures = true,
}) => {
  initMetrics(name);

  const app = express();
  app.disable("x-powered-by");

  app.use(assignCorrelationId);
  app.use(metricsMiddleware);
  app.use(express.json({ limit: "1mb" }));
  app.use(bindCorrelationContext);

  app.get(HEALTH_PATH, createHealthHandler(name, healthChecks));
  app.get(METRICS_PATH, metricsHandler);
  app.use(FAILURE_INJECTION_PATH, failureInjectorRouter);

  if (injectHttpFailures) {
    app.use(failureInjectorMiddleware);
  }
  registerRoutes(app);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
};

module.exports = {
  createApp,
};
