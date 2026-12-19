const { AMQP_CONFIG } = require("../constants/config");
const { MessageHeader } = require("../constants/enums");
const { ServiceUnavailableError } = require("../constants/errors");
const { ExchangeName } = require("./topology");
const { messagesPublishedTotal } = require("./messaging-metrics");
const { publishWithConfirm } = require("./publish-confirm");
const { serializeMessage } = require("../utils/message-utils");
const logger = require("../utils/logger");

const JSON_CONTENT_TYPE = "application/json";

const createPublisher = (manager) => {
  let channel = null;

  const setupDone = manager
    .addSetup(async (connection) => {
      const created = await connection.createConfirmChannel();
      created.on("error", (err) =>
        logger.error({ err }, "Publisher channel error"),
      );
      created.on("close", () => {
        if (channel === created) {
          channel = null;
        }
      });
      channel = created;
    })
    .catch((err) => logger.error({ err }, "Publisher setup failed"));

  const getChannel = async () => {
    if (!channel) {
      await setupDone;
    }
    if (!channel) {
      await manager.ready(AMQP_CONFIG.READY_TIMEOUT_MS);
    }
    if (!channel) {
      throw new ServiceUnavailableError(
        "Message broker unavailable",
        "rabbitmq",
      );
    }
    return channel;
  };

  const publishRaw = async (exchange, routingKey, content, options = {}) => {
    const target = await getChannel();
    await publishWithConfirm(target, exchange, routingKey, content, {
      persistent: true,
      contentType: JSON_CONTENT_TYPE,
      ...options,
    });
    messagesPublishedTotal.inc({
      exchange: exchange || "default",
      routing_key: routingKey,
    });
  };

  const publishEvent = (event, routingKey = event.eventType) =>
    publishRaw(ExchangeName.EVENTS, routingKey, serializeMessage(event), {
      messageId: event.eventId,
      correlationId: event.correlationId,
      type: event.eventType,
      timestamp: Math.floor(Date.parse(event.timestamp) / 1000),
      headers: { [MessageHeader.CORRELATION_ID]: event.correlationId },
    });

  const publishToQueue = (queueName, content, options = {}) =>
    publishRaw("", queueName, content, options);

  return {
    publishEvent,
    publishToQueue,
    publishRaw,
  };
};

module.exports = {
  createPublisher,
};
