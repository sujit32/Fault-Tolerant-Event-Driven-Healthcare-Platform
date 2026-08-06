const ServiceStatus = Object.freeze({
  ACTIVE: "ACTIVE",
  INACTIVE: "INACTIVE",
  MAINTENANCE: "MAINTENANCE",
  DEGRADED: "DEGRADED",
});

const AppointmentStatus = Object.freeze({
  SCHEDULED: "SCHEDULED",
  CONFIRMED: "CONFIRMED",
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
  NO_SHOW: "NO_SHOW",
});

const LabOrderStatus = Object.freeze({
  ORDERED: "ORDERED",
  SAMPLE_COLLECTED: "SAMPLE_COLLECTED",
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  REVIEWED: "REVIEWED",
  CANCELLED: "CANCELLED",
});

const PrescriptionStatus = Object.freeze({
  ACTIVE: "ACTIVE",
  FULFILLED: "FULFILLED",
  REFILL_REQUESTED: "REFILL_REQUESTED",
  EXPIRED: "EXPIRED",
  CANCELLED: "CANCELLED",
});

const BillingStatus = Object.freeze({
  PENDING: "PENDING",
  SUBMITTED: "SUBMITTED",
  APPROVED: "APPROVED",
  PAID: "PAID",
  REJECTED: "REJECTED",
  APPEALED: "APPEALED",
});

const NotificationType = Object.freeze({
  APPOINTMENT_SCHEDULED: "APPOINTMENT_SCHEDULED",
  APPOINTMENT_REMINDER: "APPOINTMENT_REMINDER",
  APPOINTMENT_CANCELLED: "APPOINTMENT_CANCELLED",
  LAB_RESULT_READY: "LAB_RESULT_READY",
  PRESCRIPTION_READY: "PRESCRIPTION_READY",
  BILLING_UPDATED: "BILLING_UPDATED",
  SYSTEM_ALERT: "SYSTEM_ALERT",
});

const EventType = Object.freeze({
  PATIENT_CREATED: "patient.created",
  PATIENT_UPDATED: "patient.updated",
  APPOINTMENT_SCHEDULED: "appointment.scheduled",
  APPOINTMENT_CONFIRMED: "appointment.confirmed",
  APPOINTMENT_CANCELLED: "appointment.cancelled",
  LAB_ORDER_CREATED: "lab.order.created",
  LAB_RESULT_READY: "lab.result.ready",
  PRESCRIPTION_CREATED: "prescription.created",
  PRESCRIPTION_DISPENSED: "prescription.dispensed",
  BILLING_CREATED: "billing.created",
  BILLING_PAID: "billing.paid",
  NOTIFICATION_SENT: "notification.sent",
});

const SagaStatus = Object.freeze({
  PENDING: "PENDING",
  IN_PROGRESS: "IN_PROGRESS",
  COMPENSATING: "COMPENSATING",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
});

module.exports = {
  ServiceStatus,
  AppointmentStatus,
  LabOrderStatus,
  PrescriptionStatus,
  BillingStatus,
  NotificationType,
  EventType,
  SagaStatus,
};
