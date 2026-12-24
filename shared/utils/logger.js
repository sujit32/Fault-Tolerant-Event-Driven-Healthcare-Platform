const pino = require("pino");
const { getContext } = require("./request-context");

const SENSITIVE_PATHS = [
  "err.detail",
  "err.where",
  "err.body",
  "err.config",
  "err.request",
  "err.response",
  "err.parameters",
  "err.internalQuery",
];

module.exports = pino({
  level: process.env.LOG_LEVEL || "info",
  base: null,
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: { paths: SENSITIVE_PATHS, remove: true },
  formatters: {
    level: (label) => ({ level: label }),
  },
  mixin: () => {
    const { correlationId, workflowId } = getContext();
    return {
      ...(correlationId && { correlationId }),
      ...(workflowId && { workflowId }),
    };
  },
});
