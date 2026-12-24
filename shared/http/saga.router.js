const express = require("express");
const { asyncHandler } = require("../middleware/async-handler");
const { HttpStatus } = require("../constants/enums");

const createSagaRouter = (orchestrator) => {
  const router = express.Router();

  router.post(
    "/patient-care",
    asyncHandler(async (req, res) =>
      res.status(HttpStatus.ACCEPTED).json(await orchestrator.start(req.body)),
    ),
  );

  router.get(
    "/",
    asyncHandler(async (req, res) =>
      res.json(await orchestrator.list(req.query)),
    ),
  );

  router.get(
    "/:id",
    asyncHandler(async (req, res) =>
      res.json(await orchestrator.get(req.params.id)),
    ),
  );

  return router;
};

module.exports = {
  createSagaRouter,
};
