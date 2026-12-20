const repository = require("./replica.repository");
const { FEATURE_FLAGS } = require("../../constants/config");
const { ConflictError, NotFoundError } = require("../../constants/errors");

const ensurePatientExists = async (patientId) => {
  const patient = await repository.findPatient(patientId);
  if (!patient) {
    throw new NotFoundError("Patient not found", "Patient");
  }
  return patient;
};

const ensureBillingEligible = async (patientId) => {
  if (
    FEATURE_FLAGS.BILLING_CHECK_ENABLED &&
    (await repository.hasActiveBillingHold(patientId))
  ) {
    throw new ConflictError(
      "Patient has an unresolved billing hold",
      "billing",
    );
  }
};

module.exports = {
  ensurePatientExists,
  ensureBillingEligible,
};
