const router = require("express").Router();

const controller = require("../controllers/billing.controller");

router.get("/patient/:patientId", controller.getBillingByPatientId);

router.post("/", controller.createBillingRecord);

router.put("/:id", controller.updateBillingStatus);

module.exports = router;
