const patientRepository = require("../repositories/patient.repository");

const {
  validateEmail,
  validatePhoneNumber,
} = require("@healthcare/shared/validation");

exports.getPatientById = (id) => {
  return patientRepository.findById(id);
};

exports.createPatient = async (data) => {
  validateEmail(data.email);
  validatePhoneNumber(data.phoneNumber);

  return patientRepository.create(data);
};

exports.updatePatient = async (id, data) => {
  if (data.email) validateEmail(data.email);
  if (data.phoneNumber) validatePhoneNumber(data.phoneNumber);

  return patientRepository.update(id, data);
};

exports.deletePatient = (id) => {
  return patientRepository.remove(id);
};

exports.getAllPatients = (query) => {
  return patientRepository.findAll(query);
};
