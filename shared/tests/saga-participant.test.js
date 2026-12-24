const { SagaMessageType, SagaStepStatus } = require("../constants/enums");
const { ConflictError } = require("../constants/errors");
const { createSagaParticipant } = require("../domain/saga/participant");

const REQUEST = SagaMessageType.APPOINTMENT_REQUESTED;
const CANCEL = SagaMessageType.APPOINTMENT_CANCEL;
const event = { payload: { sagaId: "s-1", patientId: "p-1", data: {} } };

const buildClient = ({ claimed = true, record } = {}) => ({
  query: jest.fn(async (text) => {
    if (text.startsWith("INSERT INTO saga_steps")) {
      return { rowCount: claimed ? 1 : 0 };
    }
    return { rows: [record] };
  }),
});

const replyType = (client) =>
  client.query.mock.calls.find(([text]) =>
    text.includes("enqueue_event"),
  )?.[1][0];

const build = (overrides = {}) => {
  const actions = {
    forward: jest.fn().mockResolvedValue({ id: "a-1" }),
    compensate: jest.fn().mockResolvedValue(),
    ...overrides,
  };
  return {
    actions,
    handlers: createSagaParticipant({ step: "APPOINTMENT", ...actions }),
  };
};

describe("saga participant", () => {
  it("runs the action and replies success", async () => {
    const { handlers, actions } = build();
    const client = buildClient();
    await handlers[REQUEST](event, { client });
    expect(actions.forward).toHaveBeenCalled();
    expect(replyType(client)).toBe(SagaMessageType.STEP_SUCCEEDED);
  });

  it("replies failure for a business error", async () => {
    const { handlers } = build({
      forward: jest.fn().mockRejectedValue(new ConflictError("held")),
    });
    const client = buildClient();
    await handlers[REQUEST](event, { client });
    expect(replyType(client)).toBe(SagaMessageType.STEP_FAILED);
  });

  it("lets a transient error be retried", async () => {
    const { handlers } = build({
      forward: jest.fn().mockRejectedValue(new Error("connection lost")),
    });
    await expect(
      handlers[REQUEST](event, { client: buildClient() }),
    ).rejects.toThrow("connection lost");
  });

  it("skips a command that arrives after its compensation", async () => {
    const { handlers, actions } = build();
    const client = buildClient({ claimed: false });
    await handlers[REQUEST](event, { client });
    expect(actions.forward).not.toHaveBeenCalled();
    expect(replyType(client)).toBeUndefined();
  });

  it("undoes a completed step once", async () => {
    const done = build();
    await done.handlers[CANCEL](event, {
      client: buildClient({
        claimed: false,
        record: { status: SagaStepStatus.DONE, record_id: "a-1" },
      }),
    });
    expect(done.actions.compensate).toHaveBeenCalledWith("a-1", {
      patientId: "p-1",
    });

    const repeated = build();
    await repeated.handlers[CANCEL](event, {
      client: buildClient({
        claimed: false,
        record: { status: SagaStepStatus.CANCELLED },
      }),
    });
    expect(repeated.actions.compensate).not.toHaveBeenCalled();
  });
});
