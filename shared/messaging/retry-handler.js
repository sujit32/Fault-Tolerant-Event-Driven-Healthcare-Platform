const { RETRY_CONFIG } = require("../constants/config");
const { MessageHeader, MessageOutcome } = require("../constants/enums");
const {
  calculateBackoffDelay,
  isRetryableError,
} = require("../utils/retry-utils");
const { publishWithConfirm } = require("./publish-confirm");
const { retryQueue } = require("./topology");
const logger = require("../utils/logger");

const getRetryCount = (msg) =>
  Number(msg.properties.headers?.[MessageHeader.RETRY_COUNT] ?? 0);

const isRetryableMessageError = (error) => {
  if (typeof error?.retryable === "boolean") {
    return error.retryable;
  }
  const status = error?.statusCode ?? error?.response?.status;
  return status === undefined ? true : isRetryableError(error);
};

const deadLetter = (channel, msg, dlqEnabled) => {
  channel.nack(msg, false, !dlqEnabled);
  return dlqEnabled ? MessageOutcome.DEAD_LETTERED : MessageOutcome.REQUEUED;
};

const MAX_ERROR_LENGTH = 500;

const scheduleRetry = async (channel, msg, service, retryCount, error) => {
  const tier = retryCount + 1;
  const delay = calculateBackoffDelay(retryCount);
  const {
    headers = {},
    contentType,
    messageId,
    correlationId,
    type,
  } = msg.properties;
  await publishWithConfirm(
    channel,
    "",
    retryQueue(service, tier),
    msg.content,
    {
      persistent: true,
      expiration: String(delay),
      contentType,
      messageId,
      correlationId,
      type,
      headers: {
        ...headers,
        [MessageHeader.RETRY_COUNT]: tier,
        [MessageHeader.LAST_ERROR]: String(error?.message ?? error).slice(
          0,
          MAX_ERROR_LENGTH,
        ),
      },
    },
  );
  channel.ack(msg);
  return { delay, tier };
};

const handleFailure = async ({ channel, msg, error, service, dlqEnabled }) => {
  const retryCount = getRetryCount(msg);

  if (
    !isRetryableMessageError(error) ||
    retryCount >= RETRY_CONFIG.MAX_RETRIES
  ) {
    logger.warn(
      { err: error.message, retryCount, service },
      "Message cannot be retried",
    );
    return deadLetter(channel, msg, dlqEnabled);
  }

  try {
    const { delay, tier } = await scheduleRetry(
      channel,
      msg,
      service,
      retryCount,
      error,
    );
    logger.warn(
      { err: error.message, service, tier, delayMs: delay },
      "Message scheduled for retry",
    );
    return MessageOutcome.RETRY;
  } catch (publishError) {
    logger.error({ err: publishError }, "Retry publish failed, requeueing");
    channel.nack(msg, false, true);
    return MessageOutcome.REQUEUED;
  }
};

module.exports = {
  getRetryCount,
  isRetryableMessageError,
  handleFailure,
};
