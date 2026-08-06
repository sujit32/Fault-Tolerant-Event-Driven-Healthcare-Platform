const { ValidationError } = require("../constants/errors");

const validateEmail = (email) => {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!re.test(email)) {
    throw new ValidationError("Invalid email format", "email");
  }
};

const validatePhoneNumber = (phone) => {
  const re = /^\+?[\d\s\-\(\)]{10,}$/;
  if (!re.test(phone)) {
    throw new ValidationError("Invalid phone number", "phone");
  }
};

const validateUUID = (uuid) => {
  const re = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!re.test(uuid)) {
    throw new ValidationError("Invalid UUID", "id");
  }
};

const validateNotEmpty = (value, fieldName) => {
  if (!value || (typeof value === "string" && value.trim() === "")) {
    throw new ValidationError(`${fieldName} is required`, fieldName);
  }
};

module.exports = {
  validateEmail,
  validatePhoneNumber,
  validateUUID,
  validateNotEmpty,
};
