const { createClient } = require("redis");
const logger = require("../utils/logger");
const { IDEMPOTENCY } = require("../constants/config");

let client = null;

const connect = () => {
  const created = createClient({
    url: `redis://${process.env.REDIS_HOST}:${process.env.REDIS_PORT}`,
    disableOfflineQueue: true,
    socket: {
      connectTimeout: IDEMPOTENCY.CACHE_CONNECT_TIMEOUT_MS,
      reconnectStrategy: (retries) =>
        Math.min(
          retries * IDEMPOTENCY.CACHE_RECONNECT_STEP_MS,
          IDEMPOTENCY.CACHE_CONNECT_TIMEOUT_MS,
        ),
    },
  });
  created.on("error", (err) =>
    logger.error({ err: err.message }, "Redis client error"),
  );
  created
    .connect()
    .catch((err) =>
      logger.warn({ err: err.message }, "Redis connection stopped"),
    );
  return created;
};

const getRedis = async () => {
  if (!client) {
    client = connect();
  }
  return client;
};

const closeRedis = async () => {
  if (!client) {
    return;
  }
  const closing = client;
  client = null;
  if (closing.isReady) {
    await closing.quit();
  } else {
    await closing.disconnect().catch(() => {});
  }
};

module.exports = {
  getRedis,
  closeRedis,
};