const { asyncHandler } = require("@healthcare/shared/async-handler");
const { HttpStatus } = require("@healthcare/shared/enums");
const patientClient = require("@healthcare/shared/patient-client");
const {
  createBillingService,
} = require("@healthcare/shared/domain/billing/billing.service");

const service = createBillingService({
  ensurePatient: patientClient.getPatient,
});

exports.getByPatientId = asyncHandler(async (req, res) => {
  res.json(await service.getByPatientId(req.params.patientId));
});

exports.create = asyncHandler(async (req, res) => {
  res.status(HttpStatus.CREATED).json(await service.create(req.body));
});

exports.updateStatus = asyncHandler(async (req, res) => {
  res.json(await service.updateStatus(req.params.id, req.body));
});
