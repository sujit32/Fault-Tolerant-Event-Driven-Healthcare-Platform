const logger = require("../utils/logger");
const { ErrorCode, HttpStatus, PgErrorCode } = require("../constants/enums");
const {
  ConflictError,
  HealthcareError,
  NotFoundError,
  ValidationError,
} = require("../constants/errors");

const BODY_PARSER_ERRORS = {
  "entity.parse.failed": "Malformed JSON body",
  "entity.too.large": "Request body too large",
};

const mapError = (err) => {
  if (err instanceof HealthcareError) {
    return err;
  }
  if (BODY_PARSER_ERRORS[err.type]) {
    return new ValidationError(BODY_PARSER_ERRORS[err.type]);
  }
  switch (err.code) {
    case PgErrorCode.UNIQUE_VIOLATION:
      return new ConflictError("Resource already exists", err.constraint);
    case PgErrorCode.FOREIGN_KEY_VIOLATION:
      return new ConflictError("Referenced resource conflict", err.constraint);
    case PgErrorCode.CHECK_VIOLATION:
    case PgErrorCode.INVALID_TEXT_REPRESENTATION:
      return new ValidationError("Invalid value supplied");
    default:
      return new HealthcareError(
        "Internal server error",
        ErrorCode.INTERNAL_ERROR,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
  }
};

const notFoundHandler = (req, res, next) => {
  next(new NotFoundError(`Route ${req.method} ${req.path} not found`, "route"));
};

const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }
  const error = mapError(err);
  const level =
    error.statusCode >= HttpStatus.INTERNAL_SERVER_ERROR ? "error" : "warn";
  logger[level]({ err, method: req.method, path: req.path }, error.message);

  const body = {
    code: error.code,
    message: error.message,
    correlationId: req.correlationId,
  };
  if (error.field) {
    body.field = error.field;
  }
  if (error.details) {
    body.details = error.details;
  }
  return res.status(error.statusCode).json({ error: body });
};

module.exports = {
  notFoundHandler,
  errorHandler,
};
