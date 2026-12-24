const { ValidationError } = require("../../constants/errors");
const {
  validateRequiredFields,
  validateUUID,
} = require("../../utils/validation");
const { PATIENT_CARE_STEPS } = require("./saga-definition");

const SECTIONS = PATIENT_CARE_STEPS.map(({ requestKey }) => requestKey).filter(
  Boolean,
);

const validatePatientCareRequest = (body) => {
  validateRequiredFields(body, ["patientId", ...SECTIONS]);
  validateUUID(body.patientId, "patientId");
  SECTIONS.forEach((section) => {
    if (typeof body[section] !== "object") {
      throw new ValidationError(`${section} must be an object`, section);
    }
  });
};

module.exports = {
  validatePatientCareRequest,
};
