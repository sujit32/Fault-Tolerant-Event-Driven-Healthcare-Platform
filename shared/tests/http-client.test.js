const http = require("http");
const HttpClient = require("../clients/http-client");
const {
  NotFoundError,
  ServiceUnavailableError,
  TimeoutError,
} = require("../constants/errors");

let server;
let baseURL;
let hits;
let handler;

beforeAll((done) => {
  server = http.createServer((req, res) => {
    hits += 1;
    handler(req, res);
  });
  server.listen(0, "127.0.0.1", () => {
    baseURL = `http://127.0.0.1:${server.address().port}`;
    done();
  });
});

afterAll((done) => {
  server.close(done);
});

beforeEach(() => {
  hits = 0;
});

const reply = (res, status, body = {}) => {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
};

const buildClient = (options = {}) =>
  new HttpClient({
    baseURL,
    serviceName: "patient",
    retryDelay: () => 1,
    ...options,
  });

describe("HttpClient", () => {
  it("retries 503 responses until success", async () => {
    handler = (req, res) =>
      hits < 3 ? reply(res, 503) : reply(res, 200, { ok: true });
    await expect(buildClient().get("/x")).resolves.toEqual({ ok: true });
    expect(hits).toBe(3);
  });

  it("stops after the configured retries and maps to ServiceUnavailableError", async () => {
    handler = (req, res) => reply(res, 503);
    await expect(
      buildClient({ maxRetries: 2 }).get("/x"),
    ).rejects.toBeInstanceOf(ServiceUnavailableError);
    expect(hits).toBe(3);
  });

  it("maps 404 to NotFoundError without retrying", async () => {
    handler = (req, res) => reply(res, 404);
    await expect(buildClient().get("/x")).rejects.toBeInstanceOf(NotFoundError);
    expect(hits).toBe(1);
  });

  it("does not retry POST requests", async () => {
    handler = (req, res) => reply(res, 503);
    await expect(buildClient().post("/x", {})).rejects.toBeInstanceOf(
      ServiceUnavailableError,
    );
    expect(hits).toBe(1);
  });

  it("maps a timeout to TimeoutError", async () => {
    handler = () => {};
    await expect(
      buildClient({ timeout: 50, maxRetries: 0 }).get("/x"),
    ).rejects.toBeInstanceOf(TimeoutError);
  });

  it("maps a refused connection to ServiceUnavailableError", async () => {
    const client = new HttpClient({
      baseURL: "http://127.0.0.1:1",
      maxRetries: 1,
      retryDelay: () => 1,
    });
    await expect(client.get("/x")).rejects.toBeInstanceOf(
      ServiceUnavailableError,
    );
  });
});
