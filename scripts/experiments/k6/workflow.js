import http from "k6/http";

const rate = Number(__ENV.RATE);

export const options = {
  scenarios: {
    workflow: {
      executor: "constant-arrival-rate",
      rate,
      timeUnit: "1s",
      duration: __ENV.DURATION,
      preAllocatedVUs: Math.max(10, rate),
      maxVUs: Math.max(100, rate * 10),
    },
  },
  summaryTrendStats: ["med", "p(95)", "p(99)"],
};

export default function () {
  http.post(__ENV.TARGET, __ENV.BODY, {
    headers: { "content-type": "application/json" },
  });
}

export function handleSummary({ metrics }) {
  return {
    stdout: JSON.stringify({
      requests: metrics.http_reqs.values.count,
      rate: metrics.http_reqs.values.rate,
      failedRate: metrics.http_req_failed.values.rate,
      dropped: metrics.dropped_iterations?.values.count ?? 0,
      p50: metrics.http_req_duration.values.med,
      p95: metrics.http_req_duration.values["p(95)"],
      p99: metrics.http_req_duration.values["p(99)"],
    }),
  };
}
