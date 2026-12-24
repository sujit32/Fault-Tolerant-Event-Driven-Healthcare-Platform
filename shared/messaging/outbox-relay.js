const { OUTBOX_CONFIG } = require("../constants/config");
const { MessageHeader, ProcessingStage } = require("../constants/enums");
const { query, withTransaction } = require("../clients/pg-pool");
const { ExchangeName } = require("./topology");
const {
  outboxPendingEvents,
  outboxPublishedTotal,
} = require("./messaging-metrics");
const logger = require("../utils/logger");

const MS_PER_SECOND = 1000;
const FAILURE_BACKOFF_MS = 1000;

const toPublishOptions = (row) => ({
  messageId: row.id,
  correlationId: row.event.correlationId,
  type: row.routing_key,
  timestamp: Math.floor(Date.parse(row.event.timestamp) / MS_PER_SECOND),
  headers: { [MessageHeader.CORRELATION_ID]: row.event.correlationId },
});

const publishPendingBatch = async (publisher) => {
  let failure = null;
  const published = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT id, routing_key, event FROM outbox_events
       WHERE published_at IS NULL ORDER BY created_at, id
       LIMIT $1 FOR UPDATE SKIP LOCKED`,
      [OUTBOX_CONFIG.BATCH_SIZE],
    );
    const ids = [];
    for (const row of rows) {
      try {
        await publisher.publishRaw(
          ExchangeName.EVENTS,
          row.routing_key,
          Buffer.from(JSON.stringify(row.event)),
          toPublishOptions(row),
        );
        ids.push(row.id);
        logger.info(
          {
            stage: ProcessingStage.PUBLISHED,
            messageId: row.id,
            eventType: row.routing_key,
            correlationId: row.event.correlationId,
            workflowId: row.event.workflowId,
          },
          "Event published",
        );
      } catch (err) {
        failure = err;
        break;
      }
    }
    if (ids.length > 0) {
      await client.query(
        "UPDATE outbox_events SET published_at = CURRENT_TIMESTAMP WHERE id = ANY($1)",
        [ids],
      );
    }
    return ids.length;
  });
  outboxPublishedTotal.inc(published);
  if (failure) {
    throw failure;
  }
  return published;
};

const startOutboxRelay = ({ publisher, pollMs = OUTBOX_CONFIG.POLL_MS }) => {
  let stopped = false;
  let timer = null;
  let running = Promise.resolve();
  const intervals = [];

  const scheduleNext = (delay) => {
    if (!stopped) {
      timer = setTimeout(() => {
        running = tick();
      }, delay);
    }
  };

  const tick = async () => {
    try {
      const published = await publishPendingBatch(publisher);
      scheduleNext(published >= OUTBOX_CONFIG.BATCH_SIZE ? 0 : pollMs);
    } catch (err) {
      logger.warn({ err: err.message }, "Outbox publish failed, will retry");
      scheduleNext(FAILURE_BACKOFF_MS);
    }
  };

  const refreshPending = async () => {
    try {
      const result = await query(
        "SELECT count(*)::int AS pending FROM outbox_events WHERE published_at IS NULL",
      );
      outboxPendingEvents.set(result.rows[0].pending);
    } catch (err) {
      logger.warn({ err: err.message }, "Outbox stats query failed");
    }
  };

  const purgePublished = async () => {
    try {
      await query(
        "DELETE FROM outbox_events WHERE published_at < CURRENT_TIMESTAMP - ($1 * INTERVAL '1 minute')",
        [OUTBOX_CONFIG.RETENTION_MINUTES],
      );
    } catch (err) {
      logger.warn({ err: err.message }, "Outbox purge failed");
    }
  };

  intervals.push(setInterval(refreshPending, OUTBOX_CONFIG.STATS_INTERVAL_MS));
  intervals.push(setInterval(purgePublished, OUTBOX_CONFIG.PURGE_INTERVAL_MS));
  running = tick();
  logger.info({ pollMs }, "Outbox relay started");

  return {
    stop: async () => {
      stopped = true;
      clearTimeout(timer);
      intervals.forEach(clearInterval);
      await running;
    },
  };
};

module.exports = {
  publishPendingBatch,
  startOutboxRelay,
};
