const express = require("express");
const { asyncHandler } = require("../middleware/async-handler");
const { HttpStatus } = require("../constants/enums");

const createNotificationRouter = (service) => {
  const router = express.Router();

  router.post(
    "/",
    asyncHandler(async (req, res) =>
      res.status(HttpStatus.CREATED).json(await service.send(req.body)),
    ),
  );
  router.get(
    "/patient/:patientId",
    asyncHandler(async (req, res) =>
      res.json(await service.getByPatientId(req.params.patientId, req.query)),
    ),
  );
  router.put(
    "/:id/read",
    asyncHandler(async (req, res) =>
      res.json(await service.markAsRead(req.params.id)),
    ),
  );

  return router;
};

module.exports = {
  createNotificationRouter,
};
