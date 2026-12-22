const { QUEUE_CONFIG, OUTBOX_CONFIG } = require("../constants/config");
const { TopologyProfile } = require("../constants/enums");
const repository = require("../domain/dlq/dlq.repository");
const { buildDlqRecord } = require("./dlq-message");
const {
  dlqMessagesStoredTotal,
  dlqPendingMessages,
} = require("./messaging-metrics");
const { DLQ_QUEUE } = require("./topology");
const logger = require("../utils/logger");

const REQUEUE_DELAY_MS = 1000;

const processDlqMessage = async ({
  channel,
  msg,
  store = repository.store,
}) => {
  try {
    const record = buildDlqRecord(msg);
    const outcome = await store(record);
    channel.ack(msg);
    dlqMessagesStoredTotal.inc({ source_queue: record.sourceQueue, outcome });
    logger.info(
      { sourceQueue: record.sourceQueue, eventType: record.eventType, outcome },
      "Dead letter stored",
    );
    return outcome;
  } catch (err) {
    logger.error({ err }, "Could not store the dead letter, requeueing");
    setTimeout(() => {
      try {
        channel.nack(msg, false, true);
      } catch (nackError) {
        logger.warn(
          { err: nackError.message },
          "Channel closed before the message was requeued",
        );
      }
    }, REQUEUE_DELAY_MS);
    return null;
  }
};

const startDlqConsumer = ({
  manager,
  profile = process.env.TOPOLOGY_PROFILE,
}) => {
  if (profile === TopologyProfile.NO_DLX) {
    logger.info(
      "No dead letter queue in the no-dlx profile, DLQ consumer disabled",
    );
    return { ready: Promise.resolve(), stop: async () => {} };
  }

  let channel = null;

  const ready = manager.addSetup(async (connection) => {
    const created = await connection.createConfirmChannel();
    created.on("error", (err) => logger.error({ err }, "DLQ channel error"));
    await created.prefetch(QUEUE_CONFIG.PREFETCH);
    await created.consume(DLQ_QUEUE, (msg) => {
      if (msg) {
        processDlqMessage({ channel: created, msg });
      }
    });
    channel = created;
    logger.info({ queue: DLQ_QUEUE }, "DLQ consumer started");
  });
  ready.catch((err) => logger.error({ err }, "DLQ consumer setup failed"));

  const refreshPending = async () => {
    try {
      dlqPendingMessages.set(await repository.pendingCount());
    } catch (err) {
      logger.warn({ err: err.message }, "DLQ stats query failed");
    }
  };
  const statsTimer = setInterval(
    refreshPending,
    OUTBOX_CONFIG.STATS_INTERVAL_MS,
  );

  return {
    ready,
    stop: async () => {
      clearInterval(statsTimer);
      if (channel) {
        const closing = channel;
        channel = null;
        await closing.close().catch(() => {});
      }
    },
  };
};

module.exports = {
  processDlqMessage,
  startDlqConsumer,
};
