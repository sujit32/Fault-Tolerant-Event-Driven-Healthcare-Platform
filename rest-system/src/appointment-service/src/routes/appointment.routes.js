const router = require("express").Router();
const controller = require("../controllers/appointment.controller");

router.get("/patient/:patientId", controller.getByPatientId);
router.post("/", controller.create);
router.put("/:id/status", controller.updateStatus);
router.delete("/:id", controller.cancel);

module.exports = router;
