const { ErrorCode, HttpStatus } = require("./enums");

class HealthcareError extends Error {
  constructor(
    message,
    code,
    statusCode = HttpStatus.INTERNAL_SERVER_ERROR,
    details = null,
  ) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

class ValidationError extends HealthcareError {
  constructor(message, field = null) {
    super(message, ErrorCode.VALIDATION_ERROR, HttpStatus.BAD_REQUEST);
    this.field = field;
  }
}

class NotFoundError extends HealthcareError {
  constructor(message, resource = null) {
    super(message, ErrorCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    this.resource = resource;
  }
}

class ConflictError extends HealthcareError {
  constructor(message, conflictField = null) {
    super(message, ErrorCode.CONFLICT, HttpStatus.CONFLICT);
    this.conflictField = conflictField;
  }
}

class ServiceUnavailableError extends HealthcareError {
  constructor(message, service = null) {
    super(
      message,
      ErrorCode.SERVICE_UNAVAILABLE,
      HttpStatus.SERVICE_UNAVAILABLE,
    );
    this.service = service;
  }
}

class TimeoutError extends HealthcareError {
  constructor(message, operation = null) {
    super(message, ErrorCode.TIMEOUT, HttpStatus.GATEWAY_TIMEOUT);
    this.operation = operation;
  }
}

class InjectedFailureError extends HealthcareError {
  constructor() {
    super(
      "Injected failure",
      ErrorCode.INJECTED_FAILURE,
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
}

class MessageProcessingError extends HealthcareError {
  constructor(message, messageId = null, retryable = true) {
    super(
      message,
      ErrorCode.MESSAGE_PROCESSING_ERROR,
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
    this.messageId = messageId;
    this.retryable = retryable;
  }
}

class SagaExecutionError extends HealthcareError {
  constructor(message, sagaId = null, step = null) {
    super(
      message,
      ErrorCode.SAGA_EXECUTION_ERROR,
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
    this.sagaId = sagaId;
    this.step = step;
  }
}

class WorkflowError extends HealthcareError {
  constructor(message, step, completedSteps, cause) {
    super(
      message,
      ErrorCode.WORKFLOW_FAILED,
      cause?.statusCode ?? HttpStatus.INTERNAL_SERVER_ERROR,
      {
        failedStep: step,
        completedSteps: [...completedSteps],
        cause: cause?.message,
      },
    );
  }
}

module.exports = {
  HealthcareError,
  ValidationError,
  NotFoundError,
  ConflictError,
  ServiceUnavailableError,
  TimeoutError,
  InjectedFailureError,
  MessageProcessingError,
  SagaExecutionError,
  WorkflowError,
};
