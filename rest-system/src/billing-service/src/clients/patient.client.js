const axios = require("axios");

const patientServiceUrl =
  process.env.PATIENT_SERVICE_URL || "http://patient-service:3001";

exports.getPatient = async (patientId) => {
  const response = await axios.get(
    `${patientServiceUrl}/patients/${patientId}`,
  );

  return response.data;
};
