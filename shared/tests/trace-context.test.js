const express = require("express");
const {
  assignCorrelationId,
  bindCorrelationContext,
} = require("../middleware/correlation-id");
const { getContext } = require("../utils/request-context");
const { createEvent } = require("../utils/message-utils");

let server;
let baseUrl;

beforeAll((done) => {
  const app = express();
  app.use(assignCorrelationId, bindCorrelationContext);
  app.get("/context", (req, res) => res.json(getContext()));
  server = app.listen(0, "127.0.0.1", () => {
    baseUrl = `http://127.0.0.1:${server.address().port}/context`;
    done();
  });
});

afterAll((done) => {
  server.close(done);
});

const read = async (headers) => (await fetch(baseUrl, { headers })).json();

describe("trace context", () => {
  it("keeps valid identifiers from the request", async () => {
    await expect(
      read({ "x-correlation-id": "c-1", "x-workflow-id": "w-1" }),
    ).resolves.toEqual({ correlationId: "c-1", workflowId: "w-1" });
  });

  it("uses the correlation id as the workflow id when none is sent", async () => {
    const context = await read({ "x-correlation-id": "c-2" });
    expect(context.workflowId).toBe("c-2");
  });

  it("replaces an identifier that is too long for a message property", async () => {
    const context = await read({ "x-correlation-id": "a".repeat(300) });
    expect(context.correlationId).toHaveLength(36);
  });

  it("adds a workflow id to created events", () => {
    const event = createEvent({
      eventType: "patient.created",
      payload: {},
      correlationId: "c-3",
    });
    expect(event.workflowId).toBe("c-3");
  });
});
