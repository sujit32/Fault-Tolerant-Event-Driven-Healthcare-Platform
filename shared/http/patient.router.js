const express = require("express");
const { asyncHandler } = require("../middleware/async-handler");
const { HttpStatus } = require("../constants/enums");

const createPatientRouter = (service) => {
  const router = express.Router();

  router.get(
    "/",
    asyncHandler(async (req, res) => res.json(await service.getAll(req.query))),
  );
  router.post(
    "/",
    asyncHandler(async (req, res) =>
      res.status(HttpStatus.CREATED).json(await service.create(req.body)),
    ),
  );
  router.get(
    "/:id",
    asyncHandler(async (req, res) =>
      res.json(await service.getById(req.params.id)),
    ),
  );
  router.put(
    "/:id",
    asyncHandler(async (req, res) =>
      res.json(await service.update(req.params.id, req.body)),
    ),
  );
  router.delete(
    "/:id",
    asyncHandler(async (req, res) =>
      res.json(await service.remove(req.params.id)),
    ),
  );

  return router;
};

module.exports = {
  createPatientRouter,
};
