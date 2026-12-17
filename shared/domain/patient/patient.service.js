const repository = require("./patient.repository");
const { Gender, ServiceStatus } = require("../../constants/enums");
const { ValidationError } = require("../../constants/errors");
const { parsePagination } = require("../db-helpers");
const {
  validateDateString,
  validateEmail,
  validateEnum,
  validateOptional,
  validatePhoneNumber,
  validateRequiredFields,
  validateUUID,
} = require("../../utils/validation");

const REQUIRED_FIELDS = [
  "firstName",
  "lastName",
  "email",
  "phoneNumber",
  "dateOfBirth",
];
const STATE_LENGTH = 2;

const validateFields = (data) => {
  validateOptional(data.email, validateEmail);
  validateOptional(data.phoneNumber, validatePhoneNumber);
  validateOptional(data.gender, validateEnum, Gender, "gender");
  validateOptional(data.status, validateEnum, ServiceStatus, "status");
  validateOptional(data.dateOfBirth, validateDateString, "dateOfBirth");
  if (data.dateOfBirth && Date.parse(data.dateOfBirth) > Date.now()) {
    throw new ValidationError(
      "dateOfBirth cannot be in the future",
      "dateOfBirth",
    );
  }
  if (
    data.state !== undefined &&
    data.state !== null &&
    String(data.state).length !== STATE_LENGTH
  ) {
    throw new ValidationError("state must be a 2 letter code", "state");
  }
};

const createPatientService = () => ({
  async getAll(query) {
    const pagination = parsePagination(query);
    const data = await repository.findAll(pagination);
    return { data, page: pagination.page, limit: pagination.limit };
  },

  async getById(id) {
    validateUUID(id);
    return repository.findById(id);
  },

  async create(data) {
    validateRequiredFields(data, REQUIRED_FIELDS);
    validateFields(data);
    return repository.create(data);
  },

  async update(id, data) {
    validateUUID(id);
    validateFields(data);
    return repository.update(id, data);
  },

  async remove(id) {
    validateUUID(id);
    return repository.remove(id);
  },
});

module.exports = {
  createPatientService,
};
