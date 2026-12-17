const {
  calculateBackoffDelay,
  isRetryableError,
} = require("../utils/retry-utils");
const {
  MessageProcessingError,
  ValidationError,
  InjectedFailureError,
} = require("../constants/errors");

describe("calculateBackoffDelay", () => {
  it("doubles the base delay per attempt without jitter", () => {
    const delays = [0, 1, 2, 3, 4].map((attempt) =>
      calculateBackoffDelay(attempt, () => 0),
    );
    expect(delays).toEqual([1000, 2000, 4000, 8000, 16000]);
  });

  it("adds at most 10 percent jitter", () => {
    expect(calculateBackoffDelay(0, () => 1)).toBe(1100);
    expect(calculateBackoffDelay(3, () => 1)).toBe(8800);
  });

  it("caps the total delay including jitter at 30 seconds", () => {
    expect(calculateBackoffDelay(5, () => 1)).toBe(30000);
    expect(calculateBackoffDelay(10, () => 1)).toBe(30000);
  });
});

describe("isRetryableError", () => {
  it("retries upstream 5xx and 429 responses", () => {
    [429, 500, 502, 503, 504].forEach((status) =>
      expect(isRetryableError({ response: { status } })).toBe(true),
    );
  });

  it("does not retry upstream 4xx responses", () => {
    [400, 404, 409].forEach((status) =>
      expect(isRetryableError({ response: { status } })).toBe(false),
    );
  });

  it("retries connection level errors", () => {
    [
      "ECONNREFUSED",
      "ECONNRESET",
      "ETIMEDOUT",
      "ECONNABORTED",
      "ENOTFOUND",
    ].forEach((code) => expect(isRetryableError({ code })).toBe(true));
  });

  it("respects the retryable flag and internal status codes", () => {
    expect(
      isRetryableError(new MessageProcessingError("bad", null, false)),
    ).toBe(false);
    expect(
      isRetryableError(new MessageProcessingError("busy", null, true)),
    ).toBe(true);
    expect(isRetryableError(new ValidationError("bad"))).toBe(false);
    expect(isRetryableError(new InjectedFailureError())).toBe(true);
  });
});
