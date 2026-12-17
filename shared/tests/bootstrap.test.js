const { createApp } = require("../bootstrap/create-app");
const { NotFoundError } = require("../constants/errors");
const { getCorrelationId } = require("../utils/request-context");
const { setRate } = require("../middleware/failure-injector");
const { HttpHeader } = require("../constants/enums");

let server;
let base;

beforeAll((done) => {
  const app = createApp({
    name: "test-service",
    registerRoutes: (instance) => {
      instance.get("/ok", (req, res) => res.json({ ok: true }));
      instance.get("/missing", () => {
        throw new NotFoundError("Thing not found", "thing");
      });
      instance.post("/echo", (req, res) =>
        res.json({ body: req.body, correlationId: getCorrelationId() }),
      );
    },
  });
  server = app.listen(0, "127.0.0.1", () => {
    base = `http://127.0.0.1:${server.address().port}`;
    done();
  });
});

afterAll((done) => {
  server.close(done);
});
afterEach(() => setRate(0));

const send = (path, options = {}) =>
  fetch(`${base}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

describe("createApp", () => {
  it("serves health and prometheus metrics", async () => {
    const health = await send("/health");
    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({
      status: "UP",
      service: "test-service",
    });

    await send("/ok");
    const metrics = await (await send("/metrics")).text();
    expect(metrics).toContain("http_request_duration_seconds");
    expect(metrics).toContain('route="/ok"');
    expect(metrics).toContain('service="test-service"');
  });

  it("returns a structured 404 for unknown routes and thrown NotFoundError", async () => {
    const unknown = await send("/nope");
    expect(unknown.status).toBe(404);
    expect((await unknown.json()).error.code).toBe("NOT_FOUND");

    const missing = await send("/missing");
    expect(missing.status).toBe(404);
    expect((await missing.json()).error.message).toBe("Thing not found");
  });

  it("returns 400 for malformed JSON", async () => {
    const response = await send("/echo", { method: "POST", body: "{bad" });
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it("propagates the correlation id through async handlers", async () => {
    const response = await send("/echo", {
      method: "POST",
      body: JSON.stringify({ a: 1 }),
      headers: {
        "Content-Type": "application/json",
        [HttpHeader.CORRELATION_ID]: "corr-123",
      },
    });
    const json = await response.json();
    expect(response.headers.get(HttpHeader.CORRELATION_ID)).toBe("corr-123");
    expect(json).toEqual({ body: { a: 1 }, correlationId: "corr-123" });
  });

  it("injects failures at the configured rate and exposes the admin endpoint", async () => {
    const update = await send("/admin/failure-injection", {
      method: "PUT",
      body: JSON.stringify({ rate: 1 }),
    });
    expect(await update.json()).toEqual({ rate: 1 });

    const failed = await send("/ok");
    expect(failed.status).toBe(500);
    expect((await failed.json()).error.code).toBe("INJECTED_FAILURE");

    const health = await send("/health");
    expect(health.status).toBe(200);

    const reset = await send("/admin/failure-injection", {
      method: "PUT",
      body: JSON.stringify({ rate: 0 }),
    });
    expect(await reset.json()).toEqual({ rate: 0 });
    expect((await send("/ok")).status).toBe(200);
  });

  it("rejects an invalid failure rate", async () => {
    const response = await send("/admin/failure-injection", {
      method: "PUT",
      body: JSON.stringify({ rate: 2 }),
    });
    expect(response.status).toBe(400);
  });
});
