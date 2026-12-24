const { IDEMPOTENCY } = require("../constants/config");
const { ProcessingStage } = require("../constants/enums");
const { TimeoutError } = require("../constants/errors");
const { getRedis } = require("../clients/redis-client");
const { withTransaction } = require("../clients/pg-pool");
const { duplicateMessagesTotal } = require("./messaging-metrics");
const { eventsQueue } = require("./topology");
const logger = require("../utils/logger");

const INSERT_PROCESSED_EVENT =
  "INSERT INTO processed_events (event_id, event_type) VALUES ($1, $2) ON CONFLICT (event_id) DO NOTHING";

const withCacheTimeout = async (operation) => {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new TimeoutError("Cache operation timed out", "redis")),
      IDEMPOTENCY.CACHE_TIMEOUT_MS,
    );
  });
  try {
    return await Promise.race([operation(), timeout]);
  } finally {
    clearTimeout(timer);
  }
};

const wasSeenInCache = async (key) => {
  try {
    return Boolean(
      await withCacheTimeout(async () => (await getRedis()).get(key)),
    );
  } catch (err) {
    logger.warn(
      { err: err.message },
      "Idempotency cache unavailable, using the database only",
    );
    return false;
  }
};

const rememberInCache = async (key) => {
  try {
    await withCacheTimeout(async () =>
      (await getRedis()).set(key, "1", { EX: IDEMPOTENCY.TTL }),
    );
  } catch (err) {
    logger.warn({ err: err.message }, "Could not write the idempotency cache");
  }
};

const recordDuplicate = (queue, event) => {
  duplicateMessagesTotal.inc({ queue });
  logger.info(
    { stage: ProcessingStage.DUPLICATE, queue, messageId: event.eventId },
    "Duplicate message skipped",
  );
};

const withIdempotency =
  (handler, { service }) =>
  async (event, context) => {
    const key = `${IDEMPOTENCY.KEY_PREFIX}${service}:${event.idempotencyKey || event.eventId}`;
    const queue = eventsQueue(service);

    if (await wasSeenInCache(key)) {
      recordDuplicate(queue, event);
      return;
    }

    const processed = await withTransaction(async (client) => {
      const result = await client.query(INSERT_PROCESSED_EVENT, [
        event.idempotencyKey || event.eventId,
        event.eventType,
      ]);
      if (result.rowCount === 0) {
        return false;
      }
      await handler(event, { ...context, client });
      return true;
    });

    if (!processed) {
      recordDuplicate(queue, event);
    }
    await rememberInCache(key);
  };

module.exports = {
  withIdempotency,
};