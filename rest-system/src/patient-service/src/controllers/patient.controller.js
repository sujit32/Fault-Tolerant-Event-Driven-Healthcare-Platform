const { asyncHandler } = require("@healthcare/shared/async-handler");
const { HttpStatus } = require("@healthcare/shared/enums");
const {
  createPatientService,
} = require("@healthcare/shared/domain/patient/patient.service");

const service = createPatientService();

exports.getAll = asyncHandler(async (req, res) => {
  res.json(await service.getAll(req.query));
});

exports.getById = asyncHandler(async (req, res) => {
  res.json(await service.getById(req.params.id));
});

exports.create = asyncHandler(async (req, res) => {
  res.status(HttpStatus.CREATED).json(await service.create(req.body));
});

exports.update = asyncHandler(async (req, res) => {
  res.json(await service.update(req.params.id, req.body));
});

exports.remove = asyncHandler(async (req, res) => {
  res.json(await service.remove(req.params.id));
});
