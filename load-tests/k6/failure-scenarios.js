import { check, sleep } from "k6";
import { Rate, Trend } from "k6/metrics";
import { BASE_URL_REST } from "./common.js";
import http from "k6/http";

const cascadeFailureRate = new Rate("cascade_failure_rate");
const failureResponseTime = new Trend("failure_response_time_ms");

export const options = {
  stages: [{ duration: "1m", target: 20 }],
  thresholds: {
    cascade_failure_rate: ["rate<0.5"],
  },
};

export default function () {
  // Test cascade failure: create patient first
  const patientPayload = {
    firstName: `FailTest${Date.now()}`,
    lastName: "Patient",
    email: `failtest${Date.now()}@test.com`,
    phoneNumber: "+1-555-0001",
    dateOfBirth: "1990-01-01",
    gender: "M",
  };

  const patientRes = http.post(
    `${BASE_URL_REST}/patients`,
    JSON.stringify(patientPayload),
    {
      headers: { "Content-Type": "application/json" },
    },
  );

  failureResponseTime.add(patientRes.timings.duration);

  if (patientRes.status !== 201) {
    cascadeFailureRate.add(1);
    return;
  }

  const patientId = patientRes.json().id;

  // Attempt appointment creation (may fail if downstream service is down)
  const appointmentPayload = {
    patientId,
    providerName: "Dr. Test",
    appointmentType: "Test Appointment",
    appointmentDate: new Date().toISOString(),
    durationMinutes: 30,
    location: "Test Room",
  };

  const appointmentRes = http.post(
    `${BASE_URL_REST}/appointments`,
    JSON.stringify(appointmentPayload),
    {
      headers: { "Content-Type": "application/json" },
    },
  );

  failureResponseTime.add(appointmentRes.timings.duration);

  check(appointmentRes, {
    appointment_request_completed: (r) => r.status === 201 || r.status === 500,
  })
    ? cascadeFailureRate.add(0)
    : cascadeFailureRate.add(1);

  sleep(0.5);
}
