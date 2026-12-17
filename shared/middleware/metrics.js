const client = require("prom-client");
const { HEALTH_PATH, METRICS_PATH } = require("../constants/paths");
const { MetricName } = require("../constants/enums");
const { METRICS } = require("../constants/config");

const register = new client.Registry();

const httpRequestsTotal = new client.Counter({
  name: MetricName.HTTP_REQUESTS_TOTAL,
  help: "Total HTTP requests",
  labelNames: ["method", "route", "status_code"],
  registers: [register],
});

const httpRequestDuration = new client.Histogram({
  name: MetricName.HTTP_REQUEST_DURATION,
  help: "HTTP request duration in seconds",
  labelNames: ["method", "route", "status_code"],
  buckets: METRICS.HTTP_BUCKETS_SECONDS,
  registers: [register],
});

const injectedFailuresTotal = new client.Counter({
  name: MetricName.INJECTED_FAILURES_TOTAL,
  help: "Total injected failures",
  registers: [register],
});

const SKIPPED_PATHS = new Set([HEALTH_PATH, METRICS_PATH]);
let initialized = false;

const initMetrics = (serviceName) => {
  if (!initialized) {
    register.setDefaultLabels({ service: serviceName });
    client.collectDefaultMetrics({ register });
    initialized = true;
  }
};

const routeLabel = (req) =>
  req.route ? `${req.baseUrl}${req.route.path}` : "unmatched";

const metricsMiddleware = (req, res, next) => {
  if (SKIPPED_PATHS.has(req.path)) {
    return next();
  }
  const stopTimer = httpRequestDuration.startTimer();
  res.on("finish", () => {
    const labels = {
      method: req.method,
      route: routeLabel(req),
      status_code: res.statusCode,
    };
    stopTimer(labels);
    httpRequestsTotal.inc(labels);
  });
  return next();
};

const metricsHandler = async (req, res) => {
  res.set("Content-Type", register.contentType);
  res.end(await register.metrics());
};

module.exports = {
  register,
  initMetrics,
  metricsMiddleware,
  metricsHandler,
  injectedFailuresTotal,
};
