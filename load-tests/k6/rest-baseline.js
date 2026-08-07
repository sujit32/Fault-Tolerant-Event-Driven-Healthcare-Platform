import { check, sleep } from "k6";
import { Rate, Trend, Gauge, Counter } from "k6/metrics";
import {
  BASE_URL_REST,
  createPatient,
  createAppointment,
  createLabOrder,
  createPrescription,
  createBillingRecord,
  sendNotification,
} from "./common.js";

const restErrorRate = new Rate("rest_errors");
const restDuration = new Trend("rest_duration_ms");
const activeConnections = new Gauge("rest_active_connections");
const totalRequests = new Counter("rest_total_requests");

export const options = {
  stages: [
    { duration: "30s", target: 10 },
    { duration: "1m", target: 50 },
    { duration: "1m", target: 100 },
    { duration: "30s", target: 0 },
  ],
  thresholds: {
    rest_errors: ["rate<0.1"],
    rest_duration_ms: ["p(95)<2000"],
  },
};

export default function () {
  const patient = createPatient();
  const patientId = patient.id;

  totalRequests.add(1);
  restDuration.add(
    check(patient, {
      patient_created: (p) => p.id !== undefined,
      patient_has_email: (p) => p.email !== undefined,
    })
      ? 0
      : 1,
  );

  if (!patient.id) {
    restErrorRate.add(1);
    return;
  }

  sleep(0.1);

  const appointment = createAppointment(patientId);
  totalRequests.add(1);
  restDuration.add(
    check(appointment, {
      appointment_created: (a) => a.id !== undefined,
    })
      ? 0
      : 1,
  );

  sleep(0.1);

  const labOrder = createLabOrder(patientId);
  totalRequests.add(1);
  check(labOrder, {
    lab_order_created: (l) => l.id !== undefined,
  })
    ? restErrorRate.add(0)
    : restErrorRate.add(1);

  sleep(0.1);

  const prescription = createPrescription(patientId);
  totalRequests.add(1);
  check(prescription, {
    prescription_created: (p) => p.id !== undefined,
  })
    ? restErrorRate.add(0)
    : restErrorRate.add(1);

  sleep(0.1);

  const billing = createBillingRecord(patientId);
  totalRequests.add(1);
  check(billing, {
    billing_created: (b) => b.id !== undefined,
  })
    ? restErrorRate.add(0)
    : restErrorRate.add(1);

  sleep(0.1);

  const notification = sendNotification(patientId);
  totalRequests.add(1);
  check(notification, {
    notification_sent: (n) => n.id !== undefined,
  })
    ? restErrorRate.add(0)
    : restErrorRate.add(1);

  sleep(1);
}
