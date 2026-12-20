const repository = require("./billing.repository");
const { BillingStatus, PaymentMethod } = require("../../constants/enums");
const {
  validateDateString,
  validateEnum,
  validateOptional,
  validatePositiveNumber,
  validateRequiredFields,
  validateUUID,
} = require("../../utils/validation");

const REQUIRED_FIELDS = ["patientId", "serviceDate", "amountCharged"];

const today = () => new Date().toISOString().slice(0, 10);

const createBillingService = ({ ensurePatient }) => ({
  async getByPatientId(patientId) {
    validateUUID(patientId, "patientId");
    await ensurePatient(patientId);
    return repository.findByPatientId(patientId);
  },

  async create(data) {
    validateRequiredFields(data, REQUIRED_FIELDS);
    validateUUID(data.patientId, "patientId");
    validateDateString(data.serviceDate, "serviceDate");
    validatePositiveNumber(data.amountCharged, "amountCharged");
    await ensurePatient(data.patientId);
    return repository.create(data);
  },

  async getEligibility(patientId) {
    validateUUID(patientId, "patientId");
    const held = await repository.hasUnresolvedRejection(patientId);
    return { patientId, eligible: !held };
  },

  async updateStatus(id, data) {
    validateUUID(id);
    validateEnum(data.status, BillingStatus, "status");
    validateOptional(data.paymentDate, validateDateString, "paymentDate");
    validateOptional(
      data.paymentMethod,
      validateEnum,
      PaymentMethod,
      "paymentMethod",
    );
    const fields = { ...data };
    if (data.status === BillingStatus.PAID && !data.paymentDate) {
      fields.paymentDate = today();
    }
    return repository.updateStatus(id, fields);
  },
});

module.exports = {
  createBillingService,
};
