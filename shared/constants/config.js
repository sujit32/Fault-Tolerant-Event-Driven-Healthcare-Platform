const { HttpMethod } = require("./enums");

const toNumber = (value, fallback) => {
  const parsed = Number(value);
  return value === undefined || value === "" || !Number.isFinite(parsed)
    ? fallback
    : parsed;
};

const env = process.env;
const MAX_RETRY_TIERS = 10;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

module.exports = {
  RETRY_CONFIG: {
    MAX_RETRY_TIERS,
    MAX_RETRIES: clamp(
      Math.floor(toNumber(env.RETRY_MAX_RETRIES, 5)),
      0,
      MAX_RETRY_TIERS,
    ),
    BASE_DELAY_MS: toNumber(env.RETRY_BASE_DELAY_MS, 1000),
    MAX_DELAY_MS: toNumber(env.RETRY_MAX_DELAY_MS, 30000),
    JITTER_FACTOR: clamp(toNumber(env.RETRY_JITTER_FACTOR, 0.1), 0, 1),
    BACKOFF_MULTIPLIER: toNumber(env.RETRY_BACKOFF_MULTIPLIER, 2),
  },
  HTTP_CLIENT_CONFIG: {
    TIMEOUT_MS: toNumber(env.HTTP_TIMEOUT_MS, 5000),
    MAX_RETRIES: toNumber(env.HTTP_MAX_RETRIES, 5),
    RETRY_METHODS: [HttpMethod.GET, HttpMethod.PUT, HttpMethod.DELETE],
  },
  QUEUE_CONFIG: {
    PREFETCH: 10,
  },
  AMQP_CONFIG: {
    HEARTBEAT_SECONDS: 30,
    RECONNECT_MIN_MS: 1000,
    RECONNECT_MAX_MS: 10000,
    READY_TIMEOUT_MS: 10000,
    CONFIRM_TIMEOUT_MS: 10000,
  },
  TIMEOUT_CONFIG: {
    SHUTDOWN: 10000,
  },
  SAGA_CONFIG: {
    STEP_TIMEOUT_MS: toNumber(env.SAGA_STEP_TIMEOUT_MS, 15000),
    SWEEP_INTERVAL_MS: 1000,
    SWEEP_GRACE_MS: 5000,
    SWEEP_BATCH: 50,
  },
  IDEMPOTENCY: {
    TTL: 86400,
    KEY_PREFIX: "idempotency:",
    CACHE_TIMEOUT_MS: 500,
    CACHE_CONNECT_TIMEOUT_MS: 2000,
    CACHE_RECONNECT_STEP_MS: 200,
  },
  DATABASE: {
    CONNECTION_POOL_SIZE: 20,
    IDLE_TIMEOUT: 30000,
    STATEMENT_TIMEOUT: 15000,
    CONNECTION_TIMEOUT: 5000,
  },
  OUTBOX_CONFIG: {
    POLL_MS: toNumber(env.OUTBOX_POLL_MS, 200),
    BATCH_SIZE: 100,
    STATS_INTERVAL_MS: 5000,
    PURGE_INTERVAL_MS: 60000,
    RETENTION_MINUTES: 60,
  },
  FEATURE_FLAGS: {
    BILLING_CHECK_ENABLED: env.BILLING_CHECK_ENABLED !== "false",
  },
  PAGINATION: {
    DEFAULT_PAGE: 1,
    DEFAULT_LIMIT: 10,
    MAX_LIMIT: 100,
  },
  METRICS: {
    HTTP_BUCKETS_SECONDS: [
      0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10,
    ],
    MESSAGE_BUCKETS_SECONDS: [
      0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 60, 120, 300,
    ],
  },
  FAILURE_INJECTION_CONFIG: {
    INITIAL_RATE: toNumber(env.FAILURE_RATE, 0),
  },
};
