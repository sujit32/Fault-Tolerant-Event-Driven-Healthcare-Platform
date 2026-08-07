const repository = require("../repositories/pharmacy.repository");
const patientClient = require("../clients/patient.client");

exports.getPrescriptionsByPatientId = async (patientId) => {
  await patientClient.getPatient(patientId);

  return repository.findByPatientId(patientId);
};

exports.createPrescription = async (data) => {
  await patientClient.getPatient(data.patientId);

  return repository.create(data);
};

exports.dispensePrescription = async (id) => {
  return repository.dispense(id);
};
