const HttpClient = require("./http-client");
const { FEATURE_FLAGS } = require("../constants/config");
const { ServiceName } = require("../constants/enums");
const { ConflictError } = require("../constants/errors");
const { validateUUID } = require("../utils/validation");

let client = null;

const getClient = () => {
  if (!client) {
    client = new HttpClient({
      serviceName: ServiceName.BILLING,
      baseURL: process.env.BILLING_SERVICE_URL,
    });
  }
  return client;
};

const assertEligible = async (patientId) => {
  if (!FEATURE_FLAGS.BILLING_CHECK_ENABLED) {
    return;
  }
  validateUUID(patientId, "patientId");
  const result = await getClient().get(`/billing/eligibility/${patientId}`);
  if (!result.eligible) {
    throw new ConflictError(
      "Patient has an unresolved billing hold",
      "billing",
    );
  }
};

module.exports = {
  assertEligible,
};
