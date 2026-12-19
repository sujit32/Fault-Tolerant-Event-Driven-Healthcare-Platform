const logger = require("../utils/logger");
const { QUEUE_CONFIG } = require("../constants/config");
const { MessageOutcome, TopologyProfile } = require("../constants/enums");
const { maybeInject } = require("../middleware/failure-injector");
const { deserializeMessage } = require("../utils/message-utils");
const { eventsQueue } = require("./topology");
const { getRetryCount, handleFailure } = require("./retry-handler");
const {
  messageEndToEndLatency,
  messageProcessingDuration,
  messagesProcessedTotal,
} = require("./messaging-metrics");

const MS_PER_SECOND = 1000;

const processMessage = async ({
  channel,
  msg,
  service,
  queue,
  handler,
  dlqEnabled,
}) => {
  const stopTimer = messageProcessingDuration.startTimer({ queue });
  let outcome;
  try {
    const event = deserializeMessage(msg.content);
    maybeInject();
    await handler(event, {
      retryCount: getRetryCount(msg),
      headers: msg.properties.headers,
    });
    channel.ack(msg);
    outcome = MessageOutcome.SUCCESS;
    const createdAt = Date.parse(event.timestamp);
    if (Number.isFinite(createdAt)) {
      messageEndToEndLatency.observe(
        { queue },
        (Date.now() - createdAt) / MS_PER_SECOND,
      );
    }
  } catch (error) {
    outcome = await handleFailure({ channel, msg, error, service, dlqEnabled });
  } finally {
    stopTimer();
    messagesProcessedTotal.inc({ queue, outcome });
  }
  return outcome;
};

const startConsumer = ({
  manager,
  service,
  handler,
  queue = eventsQueue(service),
  prefetch = QUEUE_CONFIG.PREFETCH,
  profile = process.env.TOPOLOGY_PROFILE || TopologyProfile.EVENTS,
}) => {
  const dlqEnabled = profile !== TopologyProfile.NO_DLX;
  let channel = null;

  const ready = manager.addSetup(async (connection) => {
    const created = await connection.createConfirmChannel();
    created.on("error", (err) =>
      logger.error({ err, queue }, "Consumer channel error"),
    );
    await created.prefetch(prefetch);
    await created.consume(queue, (msg) => {
      if (msg) {
        processMessage({
          channel: created,
          msg,
          service,
          queue,
          handler,
          dlqEnabled,
        }).catch((err) =>
          logger.error({ err, queue }, "Message processing crashed"),
        );
      }
    });
    channel = created;
    logger.info({ queue, prefetch, dlqEnabled }, "Consumer started");
  });
  ready.catch((err) => logger.error({ err, queue }, "Consumer setup failed"));

  return {
    ready,
    stop: async () => {
      if (channel) {
        await channel.close().catch(() => {});
        channel = null;
      }
    },
  };
};

module.exports = {
  processMessage,
  startConsumer,
};
