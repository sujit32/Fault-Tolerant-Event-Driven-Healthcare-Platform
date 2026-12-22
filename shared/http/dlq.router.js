const express = require("express");
const { asyncHandler } = require("../middleware/async-handler");

const createDlqRouter = (service) => {
  const router = express.Router();

  router.get(
    "/stats",
    asyncHandler(async (req, res) => res.json(await service.stats())),
  );
  router.get(
    "/",
    asyncHandler(async (req, res) => res.json(await service.list(req.query))),
  );
  router.post(
    "/replay-all",
    asyncHandler(async (req, res) =>
      res.json(await service.replayAll(req.body)),
    ),
  );
  router.get(
    "/:id",
    asyncHandler(async (req, res) =>
      res.json(await service.get(req.params.id)),
    ),
  );
  router.post(
    "/:id/replay",
    asyncHandler(async (req, res) =>
      res.json(await service.replay(req.params.id, req.body)),
    ),
  );
  router.delete(
    "/:id",
    asyncHandler(async (req, res) =>
      res.json(await service.discard(req.params.id)),
    ),
  );

  return router;
};

module.exports = {
  createDlqRouter,
};
