const logger = require("../utils/logger");
const { QUEUE_CONFIG } = require("../constants/config");
const {
  MessageOutcome,
  ProcessingStage,
  TopologyProfile,
} = require("../constants/enums");
const { runWithContext } = require("../utils/request-context");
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

const OUTCOME_STAGES = Object.freeze({
  [MessageOutcome.SUCCESS]: ProcessingStage.SUCCEEDED,
  [MessageOutcome.RETRY]: ProcessingStage.RETRY_SCHEDULED,
  [MessageOutcome.DEAD_LETTERED]: ProcessingStage.DEAD_LETTERED,
  [MessageOutcome.REQUEUED]: ProcessingStage.REQUEUED,
});

const processMessage = async ({
  channel,
  msg,
  service,
  queue,
  handler,
  dlqEnabled,
}) => {
  const stopTimer = messageProcessingDuration.startTimer({ queue });
  const retryCount = getRetryCount(msg);
  const attempt = retryCount + 1;
  let trace = { queue, attempt, messageId: msg.properties?.messageId };
  let outcome;

  try {
    const event = deserializeMessage(msg.content);
    const context = {
      correlationId: event.correlationId,
      workflowId: event.workflowId,
      sagaId: event.sagaId,
    };
    trace = {
      ...trace,
      ...context,
      messageId: event.eventId,
      eventType: event.eventType,
    };
    logger.info(
      { ...trace, stage: ProcessingStage.RECEIVED },
      "Message received",
    );

    await runWithContext(context, async () => {
      maybeInject();
      await handler(event, {
        retryCount,
        headers: msg.properties.headers,
      });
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
    messagesProcessedTotal.inc({ queue, outcome, attempt });
    logger.info(
      { ...trace, stage: OUTCOME_STAGES[outcome], outcome },
      "Message processed",
    );
  }

  return outcome;
};

const CONSUMER_RECOVERY_DELAY_MS = 1000;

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
  let stopped = false;

  const attach = async (connection) => {
    const created = await connection.createConfirmChannel();
    created.on("error", (err) =>
      logger.error({ err, queue }, "Consumer channel error"),
    );
    created.on("close", () => {
      if (channel === created) {
        channel = null;
      }
      if (!stopped && manager.connection === connection) {
        logger.warn({ queue }, "Consumer channel closed, re-attaching");
        setTimeout(
          () =>
            attach(connection).catch((err) =>
              logger.error({ err, queue }, "Re-attach failed"),
            ),
          CONSUMER_RECOVERY_DELAY_MS,
        );
      }
    });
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
  };

  const ready = manager.addSetup(attach);
  ready.catch((err) => logger.error({ err, queue }, "Consumer setup failed"));

  return {
    ready,
    stop: async () => {
      stopped = true;
      if (channel) {
        const closing = channel;
        channel = null;
        await closing.close().catch(() => {});
      }
    },
  };
};

module.exports = {
  processMessage,
  startConsumer,
};
