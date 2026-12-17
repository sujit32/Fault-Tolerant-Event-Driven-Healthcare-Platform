const { asyncHandler } = require("@healthcare/shared/async-handler");
const { HttpStatus } = require("@healthcare/shared/enums");
const patientClient = require("@healthcare/shared/patient-client");
const {
  createPharmacyService,
} = require("@healthcare/shared/domain/pharmacy/pharmacy.service");

const service = createPharmacyService({
  ensurePatient: patientClient.getPatient,
});

exports.getByPatientId = asyncHandler(async (req, res) => {
  res.json(await service.getByPatientId(req.params.patientId));
});

exports.create = asyncHandler(async (req, res) => {
  res.status(HttpStatus.CREATED).json(await service.create(req.body));
});

exports.dispense = asyncHandler(async (req, res) => {
  res.json(await service.dispense(req.params.id));
});
