const {
  handleFailure,
  getRetryCount,
  isRetryableMessageError,
} = require("../messaging/retry-handler");
const { MessageOutcome } = require("../constants/enums");
const {
  MessageProcessingError,
  ValidationError,
} = require("../constants/errors");

const SERVICE = "lab-service";

const buildChannel = ({ publishError } = {}) => ({
  publish: jest.fn((exchange, key, content, options, callback) => {
    callback(publishError || null);
    return true;
  }),
  ack: jest.fn(),
  nack: jest.fn(),
});

const buildMessage = (retryCount) => ({
  content: Buffer.from("{}"),
  properties: {
    headers: retryCount === undefined ? {} : { "x-retry-count": retryCount },
    contentType: "application/json",
    messageId: "m-1",
    correlationId: "c-1",
    type: "patient.created",
  },
});

const failure = new MessageProcessingError("boom", "m-1", true);

describe("handleFailure", () => {
  it("reads the retry count header", () => {
    expect(getRetryCount(buildMessage())).toBe(0);
    expect(getRetryCount(buildMessage(3))).toBe(3);
  });

  it.each([
    [0, 1, 1000, 1100],
    [1, 2, 2000, 2200],
    [2, 3, 4000, 4400],
    [3, 4, 8000, 8800],
    [4, 5, 16000, 17600],
  ])(
    "retry count %i goes to tier %i with a delay between %i and %i ms",
    async (count, tier, min, max) => {
      const channel = buildChannel();
      const msg = buildMessage(count);

      const outcome = await handleFailure({
        channel,
        msg,
        error: failure,
        service: SERVICE,
        dlqEnabled: true,
      });

      expect(outcome).toBe(MessageOutcome.RETRY);
      const [exchange, key, , options] = channel.publish.mock.calls[0];
      expect(exchange).toBe("");
      expect(key).toBe(`${SERVICE}.retry.${tier}`);
      expect(options.headers["x-retry-count"]).toBe(tier);
      expect(options.headers["x-last-error"]).toBe("boom");
      expect(Number(options.expiration)).toBeGreaterThanOrEqual(min);
      expect(Number(options.expiration)).toBeLessThanOrEqual(max);
      expect(options.persistent).toBe(true);
      expect(channel.ack).toHaveBeenCalledWith(msg);
      expect(channel.nack).not.toHaveBeenCalled();
    },
  );

  it("dead letters after the fifth retry", async () => {
    const channel = buildChannel();
    const msg = buildMessage(5);
    const outcome = await handleFailure({
      channel,
      msg,
      error: failure,
      service: SERVICE,
      dlqEnabled: true,
    });
    expect(outcome).toBe(MessageOutcome.DEAD_LETTERED);
    expect(channel.nack).toHaveBeenCalledWith(msg, false, false);
    expect(channel.publish).not.toHaveBeenCalled();
  });

  it("dead letters non retryable errors immediately", async () => {
    const channel = buildChannel();
    const msg = buildMessage(0);
    const poison = new MessageProcessingError(
      "Invalid JSON message",
      null,
      false,
    );
    expect(
      await handleFailure({
        channel,
        msg,
        error: poison,
        service: SERVICE,
        dlqEnabled: true,
      }),
    ).toBe(MessageOutcome.DEAD_LETTERED);
    expect(
      await handleFailure({
        channel,
        msg,
        error: new ValidationError("bad"),
        service: SERVICE,
        dlqEnabled: true,
      }),
    ).toBe(MessageOutcome.DEAD_LETTERED);
    expect(channel.publish).not.toHaveBeenCalled();
  });

  it("treats unknown errors as transient and client errors as permanent", () => {
    expect(isRetryableMessageError(new Error("db down"))).toBe(true);
    expect(
      isRetryableMessageError(
        Object.assign(new Error("x"), { code: "ECONNREFUSED" }),
      ),
    ).toBe(true);
    expect(isRetryableMessageError(new ValidationError("bad"))).toBe(false);
    expect(
      isRetryableMessageError(new MessageProcessingError("x", null, false)),
    ).toBe(false);
  });

  it("requeues forever when no DLX is configured", async () => {
    const channel = buildChannel();
    const msg = buildMessage(0);
    const poison = new MessageProcessingError(
      "Invalid JSON message",
      null,
      false,
    );
    const outcome = await handleFailure({
      channel,
      msg,
      error: poison,
      service: SERVICE,
      dlqEnabled: false,
    });
    expect(outcome).toBe(MessageOutcome.REQUEUED);
    expect(channel.nack).toHaveBeenCalledWith(msg, false, true);
  });

  it("requeues instead of losing the message when the retry publish fails", async () => {
    const channel = buildChannel({
      publishError: new Error("nack from broker"),
    });
    const msg = buildMessage(0);
    const outcome = await handleFailure({
      channel,
      msg,
      error: failure,
      service: SERVICE,
      dlqEnabled: true,
    });
    expect(outcome).toBe(MessageOutcome.REQUEUED);
    expect(channel.nack).toHaveBeenCalledWith(msg, false, true);
    expect(channel.ack).not.toHaveBeenCalled();
  });
});
