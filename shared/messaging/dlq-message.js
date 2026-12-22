const crypto = require("crypto");
const { MessageHeader } = require("../constants/enums");

const EVENTS_QUEUE_SUFFIX = ".events";
const RETRY_QUEUE_PATTERN = /^(.+)\.retry\.\d+$/;
const REJECTED_REASON = "rejected";
const NUL_CHARACTER = /\u0000/g;
const JSON_NUL_ESCAPE = "\\u0000";
const REPLACEMENT_CHARACTER = "\uFFFD";
const INVALID_PAYLOAD_ERROR = "Payload is not valid JSON";
const RETRIES_EXHAUSTED_ERROR = "Failed after the maximum number of retries";

const toPlainHeaders = (headers) => JSON.parse(JSON.stringify(headers ?? {}));

const findRejectedDeath = (headers) => {
  const deaths = Array.isArray(headers["x-death"]) ? headers["x-death"] : [];
  return deaths.find(
    (death) =>
      death.reason === REJECTED_REASON &&
      String(death.queue).endsWith(EVENTS_QUEUE_SUFFIX),
  );
};

const sourceQueueFrom = (headers) => {
  const rejected = findRejectedDeath(headers);
  if (rejected) {
    return rejected.queue;
  }
  const firstDeath = headers["x-first-death-queue"];
  if (!firstDeath) {
    return null;
  }
  const retryMatch = RETRY_QUEUE_PATTERN.exec(firstDeath);
  return retryMatch ? `${retryMatch[1]}${EVENTS_QUEUE_SUFFIX}` : firstDeath;
};

const parsePayload = (raw) => {
  try {
    return { valid: true, value: JSON.parse(raw) };
  } catch (err) {
    return { valid: false, value: null };
  }
};

const buildDlqRecord = (msg) => {
  const rawBody = msg.content.toString("utf8");
  const raw = rawBody.replace(NUL_CHARACTER, REPLACEMENT_CHARACTER);
  const parsed =
    rawBody === raw ? parsePayload(raw) : { valid: false, value: null };
  const headers = toPlainHeaders(msg.properties.headers);
  const sourceQueue = sourceQueueFrom(headers) ?? "unknown";
  const messageId = msg.properties.messageId || null;
  const rejected = findRejectedDeath(headers);
  const eventType =
    (parsed.valid && parsed.value?.eventType) || msg.properties.type || null;

  return {
    dedupeKey:
      messageId ||
      crypto.createHash("sha256").update(`${sourceQueue}|${raw}`).digest("hex"),
    messageId,
    sourceQueue,
    routingKey: rejected?.["routing-keys"]?.[0] ?? eventType,
    eventType,
    payloadRaw: raw,
    payloadValid: parsed.valid,
    payload:
      parsed.valid && !raw.includes(JSON_NUL_ESCAPE)
        ? JSON.stringify(parsed.value)
        : null,
    headers: JSON.stringify(headers),
    retryCount: Number(headers[MessageHeader.RETRY_COUNT] ?? 0),
    errorMessage:
      headers[MessageHeader.LAST_ERROR] ||
      (parsed.valid ? RETRIES_EXHAUSTED_ERROR : INVALID_PAYLOAD_ERROR),
  };
};

module.exports = {
  EVENTS_QUEUE_SUFFIX,
  buildDlqRecord,
  sourceQueueFrom,
};
