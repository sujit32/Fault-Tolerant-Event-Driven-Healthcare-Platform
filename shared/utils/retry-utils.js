const config = require("../constants/config");

const calculateBackoffDelay = (attempt) => {
  const { BASE_DELAY_MS, MAX_DELAY_MS, BACKOFF_MULTIPLIER, JITTER_FACTOR } =
    config.RETRY_CONFIG;

  const exponentialDelay =
    BASE_DELAY_MS * Math.pow(BACKOFF_MULTIPLIER, attempt);
  const cappedDelay = Math.min(exponentialDelay, MAX_DELAY_MS);
  const jitter = cappedDelay * JITTER_FACTOR * Math.random();

  return Math.floor(cappedDelay + jitter);
};

const isRetryableError = (error) => {
  const retryableStatusCodes = [408, 429, 500, 502, 503, 504];
  return (
    retryableStatusCodes.includes(error.statusCode) ||
    error.code === "ECONNREFUSED" ||
    error.code === "ETIMEDOUT"
  );
};

module.exports = {
  calculateBackoffDelay,
  isRetryableError,
};
