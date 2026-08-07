const repository = require("../repositories/billing.repository");
const patientClient = require("../clients/patient.client");

exports.getBillingByPatientId = async (patientId) => {
  await patientClient.getPatient(patientId);

  return repository.findByPatientId(patientId);
};

exports.createBillingRecord = async (data) => {
  await patientClient.getPatient(data.patientId);

  return repository.create(data);
};

exports.updateBillingStatus = async (id, data) => {
  return repository.updateStatus(id, data);
};
