const { v4: uuidv4 } = require("uuid");

const createMessage = (eventType, payload, aggregateId) => {
  return {
    eventId: uuidv4(),
    eventType,
    aggregateId,
    aggregateType: eventType.split(".")[0],
    payload,
    timestamp: Date.now(),
    version: 1,
  };
};

const createEvent = (eventType, data, correlationId) => {
  return {
    eventId: uuidv4(),
    eventType,
    payload: data,
    correlationId: correlationId || uuidv4(),
    timestamp: new Date().toISOString(),
    version: "1.0",
  };
};

const serializeMessage = (message) => Buffer.from(JSON.stringify(message));

const deserializeMessage = (buffer) => JSON.parse(buffer.toString());

module.exports = {
  createMessage,
  createEvent,
  serializeMessage,
  deserializeMessage,
};
