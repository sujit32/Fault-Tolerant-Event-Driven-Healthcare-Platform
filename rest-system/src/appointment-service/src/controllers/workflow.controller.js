const { asyncHandler } = require("@healthcare/shared/async-handler");
const { HttpStatus } = require("@healthcare/shared/enums");
const {
  runPatientCareWorkflow,
} = require("../workflows/patient-care.workflow");

exports.runPatientCare = asyncHandler(async (req, res) => {
  res.status(HttpStatus.CREATED).json(await runPatientCareWorkflow(req.body));
});
