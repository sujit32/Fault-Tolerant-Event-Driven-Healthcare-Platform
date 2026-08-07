const patientClient = require("../clients/patient.client");
const repository = require("../repositories/appointment.repository");

exports.getAppointmentsByPatientId = async (patientId) => {
  await patientClient.getPatient(patientId);

  return repository.findByPatientId(patientId);
};

exports.createAppointment = async (data) => {
  await patientClient.getPatient(data.patientId);

  return repository.create(data);
};

exports.updateAppointmentStatus = (id, status) => {
  return repository.updateStatus(id, status);
};

exports.cancelAppointment = (id) => {
  return repository.cancel(id);
};
