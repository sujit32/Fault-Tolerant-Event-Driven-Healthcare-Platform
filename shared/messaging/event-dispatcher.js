const logger = require("../utils/logger");

const createEventDispatcher = (handlers) => async (event, context) => {
  const handler = handlers[event.eventType];
  if (!handler) {
    logger.warn(
      { eventType: event.eventType },
      "No handler registered for event type",
    );
    return;
  }
  await handler(event, context);
};

module.exports = {
  createEventDispatcher,
};
