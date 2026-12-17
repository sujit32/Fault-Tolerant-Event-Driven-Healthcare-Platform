const router = require("express").Router();
const controller = require("../controllers/billing.controller");

router.get("/patient/:patientId", controller.getByPatientId);
router.post("/", controller.create);
router.put("/:id", controller.updateStatus);

module.exports = router;
