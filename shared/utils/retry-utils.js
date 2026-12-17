const { RETRY_CONFIG } = require("../constants/config");
const { HttpStatus, NetworkErrorCode } = require("../constants/enums");

const RETRYABLE_STATUS_CODES = new Set([
  HttpStatus.REQUEST_TIMEOUT,
  HttpStatus.TOO_MANY_REQUESTS,
  HttpStatus.INTERNAL_SERVER_ERROR,
  HttpStatus.BAD_GATEWAY,
  HttpStatus.SERVICE_UNAVAILABLE,
  HttpStatus.GATEWAY_TIMEOUT,
]);

const RETRYABLE_NETWORK_CODES = new Set(Object.values(NetworkErrorCode));

const calculateBackoffDelay = (attempt, random = Math.random) => {
  const { BASE_DELAY_MS, MAX_DELAY_MS, BACKOFF_MULTIPLIER, JITTER_FACTOR } =
    RETRY_CONFIG;
  const exponentialDelay =
    BASE_DELAY_MS * Math.pow(BACKOFF_MULTIPLIER, attempt);
  const jitter = exponentialDelay * JITTER_FACTOR * random();
  return Math.floor(Math.min(exponentialDelay + jitter, MAX_DELAY_MS));
};

const isRetryableError = (error) => {
  if (typeof error?.retryable === "boolean") {
    return error.retryable;
  }
  const status = error?.response?.status ?? error?.statusCode;
  if (status !== undefined) {
    return RETRYABLE_STATUS_CODES.has(status);
  }
  return RETRYABLE_NETWORK_CODES.has(error?.code);
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

module.exports = {
  calculateBackoffDelay,
  isRetryableError,
  sleep,
};
