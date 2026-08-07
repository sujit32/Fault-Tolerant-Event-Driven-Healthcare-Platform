const router = require("express").Router();

const controller = require("../controllers/pharmacy.controller");

router.get("/patient/:patientId", controller.getPrescriptionsByPatientId);

router.post("/", controller.createPrescription);

router.put("/:id/dispense", controller.dispensePrescription);

module.exports = router;
