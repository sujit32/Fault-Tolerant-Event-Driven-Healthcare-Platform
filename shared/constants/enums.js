const ServiceName = Object.freeze({
  PATIENT: "patient-service",
  APPOINTMENT: "appointment-service",
  LAB: "lab-service",
  PHARMACY: "pharmacy-service",
  BILLING: "billing-service",
  NOTIFICATION: "notification-service",
  SAGA_ORCHESTRATOR: "saga-orchestrator",
  DLQ_MANAGER: "dlq-manager",
});

const HealthStatus = Object.freeze({
  UP: "UP",
  DOWN: "DOWN",
});

const DatabaseName = Object.freeze({
  PATIENT: "patient_db",
  APPOINTMENT: "appointment_db",
  LAB: "lab_db",
  PHARMACY: "pharmacy_db",
  BILLING: "billing_db",
  NOTIFICATION: "notification_db",
  SAGA: "saga_db",
  DLQ: "dlq_db",
});

const Gender = Object.freeze({
  MALE: "M",
  FEMALE: "F",
  OTHER: "O",
  UNKNOWN: "U",
});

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
  CANCELLED: "CANCELLED",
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

const NotificationStatus = Object.freeze({
  SENT: "SENT",
  FAILED: "FAILED",
});

const PaymentMethod = Object.freeze({
  INSURANCE: "INSURANCE",
  SELF_PAY: "SELF_PAY",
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
  BILLING_HOLD_PLACED: "billing.hold.placed",
  BILLING_HOLD_RELEASED: "billing.hold.released",
  NOTIFICATION_SENT: "notification.sent",
});

const SagaStatus = Object.freeze({
  PENDING: "PENDING",
  IN_PROGRESS: "IN_PROGRESS",
  COMPENSATING: "COMPENSATING",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
  COMPENSATION_FAILED: "COMPENSATION_FAILED",
});

const SagaType = Object.freeze({
  PATIENT_CARE: "PATIENT_CARE",
});

const SagaAction = Object.freeze({
  FORWARD: "FORWARD",
  COMPENSATE: "COMPENSATE",
});

const SagaStepStatus = Object.freeze({
  PENDING: "PENDING",
  DONE: "DONE",
  FAILED: "FAILED",
  CANCELLED: "CANCELLED",
});

const SagaMessageType = Object.freeze({
  APPOINTMENT_REQUESTED: "saga.appointment.requested",
  APPOINTMENT_CANCEL: "saga.appointment.cancel",
  LAB_REQUESTED: "saga.lab.requested",
  LAB_CANCEL: "saga.lab.cancel",
  PRESCRIPTION_REQUESTED: "saga.prescription.requested",
  PRESCRIPTION_CANCEL: "saga.prescription.cancel",
  BILLING_REQUESTED: "saga.billing.requested",
  BILLING_CANCEL: "saga.billing.cancel",
  NOTIFICATION_REQUESTED: "saga.notification.requested",
  NOTIFICATION_CORRECT: "saga.notification.correct",
  STEP_SUCCEEDED: "saga.step.succeeded",
  STEP_FAILED: "saga.step.failed",
});

const DlqStatus = Object.freeze({
  PENDING: "PENDING",
  REPLAYED: "REPLAYED",
  ARCHIVED: "ARCHIVED",
  DISCARDED: "DISCARDED",
});

const WorkflowStep = Object.freeze({
  APPOINTMENT: "APPOINTMENT",
  LAB: "LAB",
  PRESCRIPTION: "PRESCRIPTION",
  BILLING: "BILLING",
  NOTIFICATION: "NOTIFICATION",
});

const TopologyProfile = Object.freeze({
  EVENTS: "events",
  NO_DLX: "no-dlx",
});

const MessageOutcome = Object.freeze({
  SUCCESS: "success",
  RETRY: "retry",
  DEAD_LETTERED: "dead_lettered",
  REQUEUED: "requeued",
});

const HttpMethod = Object.freeze({
  GET: "GET",
  POST: "POST",
  PUT: "PUT",
  DELETE: "DELETE",
});

const HttpStatus = Object.freeze({
  OK: 200,
  CREATED: 201,
  ACCEPTED: 202,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  REQUEST_TIMEOUT: 408,
  CONFLICT: 409,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503,
  GATEWAY_TIMEOUT: 504,
});

const HttpHeader = Object.freeze({
  CORRELATION_ID: "x-correlation-id",
  WORKFLOW_ID: "x-workflow-id",
});

const MessageHeader = Object.freeze({
  RETRY_COUNT: "x-retry-count",
  CORRELATION_ID: "x-correlation-id",
  LAST_ERROR: "x-last-error",
  REPLAYED_FROM: "x-replayed-from",
});

const ProcessingStage = Object.freeze({
  REQUEST_COMPLETED: "request_completed",
  PUBLISHED: "published",
  RECEIVED: "received",
  SUCCEEDED: "succeeded",
  DUPLICATE: "duplicate",
  RETRY_SCHEDULED: "retry_scheduled",
  DEAD_LETTERED: "dead_lettered",
  REQUEUED: "requeued",
});

const ErrorCode = Object.freeze({
  VALIDATION_ERROR: "VALIDATION_ERROR",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE",
  TIMEOUT: "TIMEOUT",
  UPSTREAM_ERROR: "UPSTREAM_ERROR",
  MESSAGE_PROCESSING_ERROR: "MESSAGE_PROCESSING_ERROR",
  SAGA_EXECUTION_ERROR: "SAGA_EXECUTION_ERROR",
  WORKFLOW_FAILED: "WORKFLOW_FAILED",
  INJECTED_FAILURE: "INJECTED_FAILURE",
  INTERNAL_ERROR: "INTERNAL_ERROR",
});

const NetworkErrorCode = Object.freeze({
  CONNECTION_REFUSED: "ECONNREFUSED",
  CONNECTION_RESET: "ECONNRESET",
  TIMED_OUT: "ETIMEDOUT",
  ABORTED: "ECONNABORTED",
  HOST_NOT_FOUND: "ENOTFOUND",
  DNS_TEMPORARY_FAILURE: "EAI_AGAIN",
});

const PgErrorCode = Object.freeze({
  UNIQUE_VIOLATION: "23505",
  FOREIGN_KEY_VIOLATION: "23503",
  CHECK_VIOLATION: "23514",
  INVALID_TEXT_REPRESENTATION: "22P02",
});

const MetricName = Object.freeze({
  MESSAGES_PUBLISHED_TOTAL: "messages_published_total",
  MESSAGES_PROCESSED_TOTAL: "messages_processed_total",
  MESSAGE_PROCESSING_DURATION: "message_processing_duration_seconds",
  MESSAGE_END_TO_END_LATENCY: "message_end_to_end_latency_seconds",
  DLQ_MESSAGES_STORED_TOTAL: "dlq_messages_stored_total",
  DLQ_MESSAGES_REPLAYED_TOTAL: "dlq_messages_replayed_total",
  DLQ_PENDING_MESSAGES: "dlq_pending_messages",
  DUPLICATE_MESSAGES_TOTAL: "duplicate_messages_total",
  OUTBOX_PUBLISHED_TOTAL: "outbox_published_total",
  OUTBOX_PENDING_EVENTS: "outbox_pending_events",
  HTTP_REQUESTS_TOTAL: "http_requests_total",
  HTTP_REQUEST_DURATION: "http_request_duration_seconds",
  INJECTED_FAILURES_TOTAL: "injected_failures_total",
  SAGAS_FINISHED_TOTAL: "sagas_finished_total",
  SAGA_DURATION: "saga_duration_seconds",
  SAGAS_OPEN: "sagas_open",
});

module.exports = {
  DatabaseName,
  Gender,
  NotificationStatus,
  PaymentMethod,
  DlqStatus,
  ServiceName,
  HealthStatus,
  ServiceStatus,
  AppointmentStatus,
  LabOrderStatus,
  PrescriptionStatus,
  BillingStatus,
  NotificationType,
  EventType,
  SagaStatus,
  SagaType,
  SagaAction,
  SagaStepStatus,
  SagaMessageType,
  WorkflowStep,
  TopologyProfile,
  MessageOutcome,
  ProcessingStage,
  HttpMethod,
  HttpStatus,
  HttpHeader,
  MessageHeader,
  ErrorCode,
  NetworkErrorCode,
  PgErrorCode,
  MetricName,
};
