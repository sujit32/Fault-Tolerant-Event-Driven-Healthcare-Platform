const { asyncHandler } = require("@healthcare/shared/async-handler");
const { HttpStatus } = require("@healthcare/shared/enums");
const patientClient = require("@healthcare/shared/patient-client");
const {
  createNotificationService,
} = require("@healthcare/shared/domain/notification/notification.service");

const service = createNotificationService({
  ensurePatient: patientClient.getPatient,
});

exports.send = asyncHandler(async (req, res) => {
  res.status(HttpStatus.CREATED).json(await service.send(req.body));
});

exports.getByPatientId = asyncHandler(async (req, res) => {
  res.json(await service.getByPatientId(req.params.patientId, req.query));
});

exports.markAsRead = asyncHandler(async (req, res) => {
  res.json(await service.markAsRead(req.params.id));
});
