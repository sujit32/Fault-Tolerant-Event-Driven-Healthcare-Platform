const { v4: uuidv4 } = require("uuid");
const { HttpHeader, ProcessingStage } = require("../constants/enums");
const { HEALTH_PATH, METRICS_PATH } = require("../constants/paths");
const { runWithContext } = require("../utils/request-context");
const logger = require("../utils/logger");

const TRACE_ID_PATTERN = /^[\w.:-]{1,128}$/;
const UNLOGGED_PATHS = new Set([HEALTH_PATH, METRICS_PATH]);

const readTraceId = (req, header) => {
  const value = req.get(header);
  return value && TRACE_ID_PATTERN.test(value) ? value : null;
};

const logCompletion = (req, res) => {
  const startedAt = Date.now();
  res.on("finish", () => {
    logger.info(
      {
        stage: ProcessingStage.REQUEST_COMPLETED,
        correlationId: req.correlationId,
        workflowId: req.workflowId,
        operation: `${req.method} ${req.baseUrl}${req.route?.path ?? ""}`,
        statusCode: res.statusCode,
        durationMs: Date.now() - startedAt,
      },
      "Request completed",
    );
  });
};

const assignCorrelationId = (req, res, next) => {
  req.correlationId = readTraceId(req, HttpHeader.CORRELATION_ID) || uuidv4();
  req.workflowId =
    readTraceId(req, HttpHeader.WORKFLOW_ID) || req.correlationId;
  res.setHeader(HttpHeader.CORRELATION_ID, req.correlationId);
  res.setHeader(HttpHeader.WORKFLOW_ID, req.workflowId);
  if (!UNLOGGED_PATHS.has(req.path)) {
    logCompletion(req, res);
  }
  next();
};

const bindCorrelationContext = (req, res, next) => {
  runWithContext(
    { correlationId: req.correlationId, workflowId: req.workflowId },
    next,
  );
};

module.exports = {
  assignCorrelationId,
  bindCorrelationContext,
};
