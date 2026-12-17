const { ValidationError } = require("../constants/errors");

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[\d\s\-\(\)]{10,}$/;

const isBlank = (value) =>
  value === undefined ||
  value === null ||
  (typeof value === "string" && value.trim() === "");

const validateEmail = (email) => {
  if (!EMAIL_PATTERN.test(email)) {
    throw new ValidationError("Invalid email format", "email");
  }
};

const validatePhoneNumber = (phone) => {
  if (!PHONE_PATTERN.test(phone)) {
    throw new ValidationError("Invalid phone number", "phone");
  }
};

const validateUUID = (uuid, field = "id") => {
  if (!UUID_PATTERN.test(uuid)) {
    throw new ValidationError(`Invalid ${field}`, field);
  }
};

const validateNotEmpty = (value, fieldName) => {
  if (isBlank(value)) {
    throw new ValidationError(`${fieldName} is required`, fieldName);
  }
};

const validateRequiredFields = (body, fields) => {
  fields.forEach((field) => validateNotEmpty(body?.[field], field));
};

const validateEnum = (value, enumObject, fieldName) => {
  if (!Object.values(enumObject).includes(value)) {
    throw new ValidationError(
      `${fieldName} must be one of: ${Object.values(enumObject).join(", ")}`,
      fieldName,
    );
  }
};

const validateDateString = (value, fieldName) => {
  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) {
    throw new ValidationError(`${fieldName} must be a valid date`, fieldName);
  }
};

const validatePositiveInteger = (value, fieldName) => {
  if (!Number.isInteger(value) || value < 1) {
    throw new ValidationError(
      `${fieldName} must be a positive integer`,
      fieldName,
    );
  }
};

const validateNonNegativeInteger = (value, fieldName) => {
  if (!Number.isInteger(value) || value < 0) {
    throw new ValidationError(
      `${fieldName} must be zero or a positive integer`,
      fieldName,
    );
  }
};

const validatePositiveNumber = (value, fieldName) => {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new ValidationError(
      `${fieldName} must be a positive number`,
      fieldName,
    );
  }
};

const validateOptional = (value, validator, ...args) => {
  if (value !== undefined && value !== null) {
    validator(value, ...args);
  }
};

module.exports = {
  validateDateString,
  validatePositiveInteger,
  validateNonNegativeInteger,
  validatePositiveNumber,
  validateOptional,
  validateEmail,
  validatePhoneNumber,
  validateUUID,
  validateNotEmpty,
  validateRequiredFields,
  validateEnum,
};
