jest.mock("../domain/dlq/dlq.repository");

const {
  processDlqMessage,
  startDlqConsumer,
} = require("../messaging/dlq-consumer");

const buildMessage = () => ({
  content: Buffer.from("{bad"),
  properties: { headers: {} },
  fields: { routingKey: "healthcare.dlq" },
});

const buildChannel = () => ({ ack: jest.fn(), nack: jest.fn() });

afterEach(() => jest.useRealTimers());

describe("processDlqMessage", () => {
  it("stores the message and acknowledges it", async () => {
    const channel = buildChannel();
    const msg = buildMessage();
    const store = jest.fn().mockResolvedValue("stored");

    await expect(processDlqMessage({ channel, msg, store })).resolves.toBe(
      "stored",
    );

    expect(store.mock.calls[0][0]).toMatchObject({
      payloadRaw: "{bad",
      payloadValid: false,
    });
    expect(channel.ack).toHaveBeenCalledWith(msg);
    expect(channel.nack).not.toHaveBeenCalled();
  });

  it("acknowledges duplicates and reopened messages as well", async () => {
    const channel = buildChannel();
    await expect(
      processDlqMessage({
        channel,
        msg: buildMessage(),
        store: jest.fn().mockResolvedValue("duplicate"),
      }),
    ).resolves.toBe("duplicate");
    await expect(
      processDlqMessage({
        channel,
        msg: buildMessage(),
        store: jest.fn().mockResolvedValue("reopened"),
      }),
    ).resolves.toBe("reopened");
    expect(channel.ack).toHaveBeenCalledTimes(2);
  });

  it("requeues after a delay when the store fails, so nothing is lost", async () => {
    jest.useFakeTimers();
    const channel = buildChannel();
    const msg = buildMessage();

    await expect(
      processDlqMessage({
        channel,
        msg,
        store: jest.fn().mockRejectedValue(new Error("db down")),
      }),
    ).resolves.toBeNull();

    expect(channel.ack).not.toHaveBeenCalled();
    expect(channel.nack).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1000);
    expect(channel.nack).toHaveBeenCalledWith(msg, false, true);
  });
});

describe("startDlqConsumer", () => {
  it("does nothing in the no-dlx profile", async () => {
    const manager = { addSetup: jest.fn() };
    const consumer = startDlqConsumer({ manager, profile: "no-dlx" });
    await consumer.ready;
    expect(manager.addSetup).not.toHaveBeenCalled();
    await consumer.stop();
  });
});
