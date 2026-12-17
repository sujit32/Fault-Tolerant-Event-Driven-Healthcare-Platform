const router = require("express").Router();
const controller = require("../controllers/workflow.controller");

router.post("/patient-care", controller.runPatientCare);

module.exports = router;
