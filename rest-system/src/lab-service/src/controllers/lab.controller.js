const { asyncHandler } = require("@healthcare/shared/async-handler");
const { HttpStatus } = require("@healthcare/shared/enums");
const patientClient = require("@healthcare/shared/patient-client");
const {
  createLabService,
} = require("@healthcare/shared/domain/lab/lab.service");

const service = createLabService({ ensurePatient: patientClient.getPatient });

exports.getByPatientId = asyncHandler(async (req, res) => {
  res.json(await service.getByPatientId(req.params.patientId));
});

exports.create = asyncHandler(async (req, res) => {
  res.status(HttpStatus.CREATED).json(await service.create(req.body));
});

exports.updateStatus = asyncHandler(async (req, res) => {
  res.json(await service.updateStatus(req.params.id, req.body));
});
