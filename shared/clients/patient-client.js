const HttpClient = require("./http-client");
const { ServiceName } = require("../constants/enums");
const { validateUUID } = require("../utils/validation");

let client = null;

const getClient = () => {
  if (!client) {
    client = new HttpClient({
      serviceName: ServiceName.PATIENT,
      baseURL: process.env.PATIENT_SERVICE_URL,
    });
  }
  return client;
};

const getPatient = async (patientId) => {
  validateUUID(patientId, "patientId");
  return getClient().get(`/patients/${patientId}`);
};

module.exports = {
  getPatient,
};
