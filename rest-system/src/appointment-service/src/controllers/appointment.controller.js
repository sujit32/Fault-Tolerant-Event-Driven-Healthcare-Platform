const { asyncHandler } = require("@healthcare/shared/async-handler");
const { HttpStatus } = require("@healthcare/shared/enums");
const patientClient = require("@healthcare/shared/patient-client");
const {
  createAppointmentService,
} = require("@healthcare/shared/domain/appointment/appointment.service");

const service = createAppointmentService({
  ensurePatient: patientClient.getPatient,
});

exports.getByPatientId = asyncHandler(async (req, res) => {
  res.json(await service.getByPatientId(req.params.patientId));
});

exports.create = asyncHandler(async (req, res) => {
  res.status(HttpStatus.CREATED).json(await service.create(req.body));
});

exports.updateStatus = asyncHandler(async (req, res) => {
  res.json(await service.updateStatus(req.params.id, req.body.status));
});

exports.cancel = asyncHandler(async (req, res) => {
  res.json(await service.cancel(req.params.id));
});
