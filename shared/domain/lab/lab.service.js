const repository = require("./lab.repository");
const { LabOrderStatus } = require("../../constants/enums");
const {
  validateDateString,
  validateEnum,
  validateOptional,
  validateRequiredFields,
  validateUUID,
} = require("../../utils/validation");

const REQUIRED_FIELDS = ["patientId", "testName"];

const allowAll = async () => {};

const createLabService = ({
  ensurePatient,
  ensureBillingEligible = allowAll,
}) => ({
  async getByPatientId(patientId) {
    validateUUID(patientId, "patientId");
    await ensurePatient(patientId);
    return repository.findByPatientId(patientId);
  },

  async create(data) {
    validateRequiredFields(data, REQUIRED_FIELDS);
    validateUUID(data.patientId, "patientId");
    validateOptional(data.appointmentId, validateUUID, "appointmentId");
    validateOptional(
      data.expectedCompletionDate,
      validateDateString,
      "expectedCompletionDate",
    );
    await ensurePatient(data.patientId);
    await ensureBillingEligible(data.patientId);
    return repository.create(data);
  },

  async updateStatus(id, data) {
    validateUUID(id);
    validateEnum(data.status, LabOrderStatus, "status");
    return repository.updateStatus(id, data);
  },
});

module.exports = {
  createLabService,
};
