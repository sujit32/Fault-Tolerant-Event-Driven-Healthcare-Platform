const express = require("express");
const { asyncHandler } = require("../middleware/async-handler");
const { HttpStatus } = require("../constants/enums");

const createAppointmentRouter = (service) => {
  const router = express.Router();

  router.get(
    "/patient/:patientId",
    asyncHandler(async (req, res) =>
      res.json(await service.getByPatientId(req.params.patientId)),
    ),
  );
  router.post(
    "/",
    asyncHandler(async (req, res) =>
      res.status(HttpStatus.CREATED).json(await service.create(req.body)),
    ),
  );
  router.put(
    "/:id/status",
    asyncHandler(async (req, res) =>
      res.json(await service.updateStatus(req.params.id, req.body.status)),
    ),
  );
  router.delete(
    "/:id",
    asyncHandler(async (req, res) =>
      res.json(await service.cancel(req.params.id)),
    ),
  );

  return router;
};

module.exports = {
  createAppointmentRouter,
};
