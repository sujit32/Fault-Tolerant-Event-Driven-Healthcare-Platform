const repository = require("./pharmacy.repository");
const {
  validateDateString,
  validateNonNegativeInteger,
  validateOptional,
  validatePositiveInteger,
  validateRequiredFields,
  validateUUID,
} = require("../../utils/validation");

const REQUIRED_FIELDS = [
  "patientId",
  "medicationName",
  "dosage",
  "frequency",
  "quantity",
];

const today = () => new Date().toISOString().slice(0, 10);

const createPharmacyService = ({ ensurePatient }) => ({
  async getByPatientId(patientId) {
    validateUUID(patientId, "patientId");
    await ensurePatient(patientId);
    return repository.findByPatientId(patientId);
  },

  async create(data) {
    validateRequiredFields(data, REQUIRED_FIELDS);
    validateUUID(data.patientId, "patientId");
    validatePositiveInteger(data.quantity, "quantity");
    validateOptional(data.daysSupply, validatePositiveInteger, "daysSupply");
    validateOptional(
      data.refillsAuthorized,
      validateNonNegativeInteger,
      "refillsAuthorized",
    );
    validateOptional(data.startDate, validateDateString, "startDate");
    validateOptional(data.appointmentId, validateUUID, "appointmentId");
    await ensurePatient(data.patientId);
    return repository.create({ ...data, startDate: data.startDate || today() });
  },

  async cancel(id) {
    validateUUID(id);
    return repository.cancel(id);
  },

  async dispense(id) {
    validateUUID(id);
    return repository.dispense(id);
  },
});

module.exports = {
  createPharmacyService,
};
