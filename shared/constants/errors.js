class HealthcareError extends Error {
  constructor(message, code, statusCode = 500) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.statusCode = statusCode;
    Error.captureStackTrace(this, this.constructor);
  }
}

class ValidationError extends HealthcareError {
  constructor(message, field = null) {
    super(message, "VALIDATION_ERROR", 400);
    this.field = field;
  }
}

class NotFoundError extends HealthcareError {
  constructor(message, resource = null) {
    super(message, "NOT_FOUND", 404);
    this.resource = resource;
  }
}

class ConflictError extends HealthcareError {
  constructor(message, conflictField = null) {
    super(message, "CONFLICT", 409);
    this.conflictField = conflictField;
  }
}

class ServiceUnavailableError extends HealthcareError {
  constructor(message, service = null) {
    super(message, "SERVICE_UNAVAILABLE", 503);
    this.service = service;
  }
}

class TimeoutError extends HealthcareError {
  constructor(message, operation = null) {
    super(message, "TIMEOUT", 504);
    this.operation = operation;
  }
}

class MessageProcessingError extends HealthcareError {
  constructor(message, messageId = null, retryable = true) {
    super(message, "MESSAGE_PROCESSING_ERROR", 500);
    this.messageId = messageId;
    this.retryable = retryable;
  }
}

class SagaExecutionError extends HealthcareError {
  constructor(message, sagaId = null, step = null) {
    super(message, "SAGA_EXECUTION_ERROR", 500);
    this.sagaId = sagaId;
    this.step = step;
  }
}

module.exports = {
  HealthcareError,
  ValidationError,
  NotFoundError,
  ConflictError,
  ServiceUnavailableError,
  TimeoutError,
  MessageProcessingError,
  SagaExecutionError,
};
