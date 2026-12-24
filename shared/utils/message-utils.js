const { v4: uuidv4 } = require("uuid");
const { MessageProcessingError } = require("../constants/errors");
const { getCorrelationId, getWorkflowId } = require("./request-context");

const EVENT_VERSION = "1.0";
const REQUIRED_EVENT_FIELDS = ["eventId", "eventType", "payload"];

const createEvent = ({
  eventType,
  aggregateId,
  payload,
  correlationId,
  workflowId,
  idempotencyKey,
}) => {
  const eventId = uuidv4();
  const resolvedCorrelationId = correlationId || getCorrelationId() || uuidv4();
  return {
    eventId,
    eventType,
    correlationId: resolvedCorrelationId,
    workflowId: workflowId || getWorkflowId() || resolvedCorrelationId,
    aggregateId,
    payload,
    timestamp: new Date().toISOString(),
    version: EVENT_VERSION,
    idempotencyKey: idempotencyKey || eventId,
  };
};

const serializeMessage = (message) => Buffer.from(JSON.stringify(message));

const deserializeMessage = (buffer) => {
  let event;
  try {
    event = JSON.parse(buffer.toString());
  } catch (err) {
    throw new MessageProcessingError("Invalid JSON message", null, false);
  }
  const missing = REQUIRED_EVENT_FIELDS.filter(
    (field) => event?.[field] === undefined,
  );
  if (missing.length > 0) {
    throw new MessageProcessingError(
      `Invalid event envelope, missing: ${missing.join(", ")}`,
      event?.eventId ?? null,
      false,
    );
  }
  return event;
};

module.exports = {
  createEvent,
  serializeMessage,
  deserializeMessage,
};
