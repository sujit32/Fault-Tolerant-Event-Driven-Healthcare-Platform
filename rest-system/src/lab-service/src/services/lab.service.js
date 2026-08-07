const repository = require("../repositories/lab.repository");
const patientClient = require("../clients/patient.client");

exports.getLabOrdersByPatientId = async (patientId) => {
  await patientClient.getPatient(patientId);

  return repository.findByPatientId(patientId);
};

exports.createLabOrder = async (data) => {
  await patientClient.getPatient(data.patientId);

  return repository.create(data);
};

exports.updateLabOrderStatus = async (id, data) => {
  return repository.updateStatus(id, data);
};
