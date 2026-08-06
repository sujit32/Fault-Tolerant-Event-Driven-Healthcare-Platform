const crypto = require("crypto");

const generateIdempotencyKey = (payload) => {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(payload))
    .digest("hex");
};

const createIdempotencyContext = (event) => {
  return {
    key: event.idempotencyKey || generateIdempotencyKey(event.payload),
    timestamp: Date.now(),
    eventId: event.eventId,
    eventType: event.eventType,
  };
};

module.exports = {
  generateIdempotencyKey,
  createIdempotencyContext,
};
