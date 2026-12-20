const repository = require("./appointment.repository");
const { AppointmentStatus } = require("../../constants/enums");
const {
  validateDateString,
  validateEnum,
  validateOptional,
  validatePositiveInteger,
  validateRequiredFields,
  validateUUID,
} = require("../../utils/validation");

const REQUIRED_FIELDS = [
  "patientId",
  "providerName",
  "appointmentType",
  "appointmentDate",
];

const allowAll = async () => {};

const createAppointmentService = ({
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
    validateDateString(data.appointmentDate, "appointmentDate");
    validateOptional(
      data.durationMinutes,
      validatePositiveInteger,
      "durationMinutes",
    );
    await ensurePatient(data.patientId);
    await ensureBillingEligible(data.patientId);
    return repository.create(data);
  },

  async updateStatus(id, status) {
    validateUUID(id);
    validateEnum(status, AppointmentStatus, "status");
    return repository.updateStatus(id, status);
  },

  async cancel(id) {
    validateUUID(id);
    return repository.cancel(id);
  },
});

module.exports = {
  createAppointmentService,
};
