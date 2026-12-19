const { processMessage } = require("../messaging/consumer");
const { createEvent, serializeMessage } = require("../utils/message-utils");
const { EventType, MessageOutcome } = require("../constants/enums");
const { setRate } = require("../middleware/failure-injector");

const QUEUE = "lab-service.events";

const buildChannel = () => ({
  publish: jest.fn((exchange, key, content, options, callback) => {
    callback(null);
    return true;
  }),
  ack: jest.fn(),
  nack: jest.fn(),
});

const buildMessage = (content) => ({ content, properties: { headers: {} } });
const validContent = () =>
  serializeMessage(
    createEvent({
      eventType: EventType.PATIENT_CREATED,
      aggregateId: "p",
      payload: {},
    }),
  );

const run = (channel, msg, handler, dlqEnabled = true) =>
  processMessage({
    channel,
    msg,
    service: "lab-service",
    queue: QUEUE,
    handler,
    dlqEnabled,
  });

afterEach(() => setRate(0));

describe("processMessage", () => {
  it("acks after the handler succeeds and passes the event and retry count", async () => {
    const channel = buildChannel();
    const msg = buildMessage(validContent());
    const handler = jest.fn().mockResolvedValue();

    expect(await run(channel, msg, handler)).toBe(MessageOutcome.SUCCESS);
    expect(channel.ack).toHaveBeenCalledWith(msg);
    expect(handler.mock.calls[0][0].eventType).toBe(EventType.PATIENT_CREATED);
    expect(handler.mock.calls[0][1].retryCount).toBe(0);
  });

  it("schedules a retry when the handler throws", async () => {
    const channel = buildChannel();
    const msg = buildMessage(validContent());
    const outcome = await run(
      channel,
      msg,
      jest.fn().mockRejectedValue(new Error("db down")),
    );
    expect(outcome).toBe(MessageOutcome.RETRY);
    expect(channel.publish.mock.calls[0][1]).toBe("lab-service.retry.1");
    expect(channel.ack).toHaveBeenCalled();
  });

  it("dead letters invalid JSON without calling the handler", async () => {
    const channel = buildChannel();
    const msg = buildMessage(Buffer.from("{not json"));
    const handler = jest.fn();
    expect(await run(channel, msg, handler)).toBe(MessageOutcome.DEAD_LETTERED);
    expect(handler).not.toHaveBeenCalled();
    expect(channel.nack).toHaveBeenCalledWith(msg, false, false);
  });

  it("stalls on invalid JSON without a DLX", async () => {
    const channel = buildChannel();
    const msg = buildMessage(Buffer.from("{not json"));
    expect(await run(channel, msg, jest.fn(), false)).toBe(
      MessageOutcome.REQUEUED,
    );
    expect(channel.nack).toHaveBeenCalledWith(msg, false, true);
  });

  it("injects failures before the handler runs", async () => {
    setRate(1);
    const channel = buildChannel();
    const msg = buildMessage(validContent());
    const handler = jest.fn();
    expect(await run(channel, msg, handler)).toBe(MessageOutcome.RETRY);
    expect(handler).not.toHaveBeenCalled();
  });
});
