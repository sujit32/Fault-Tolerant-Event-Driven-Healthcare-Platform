const router = require("express").Router();
const controller = require("../controllers/pharmacy.controller");

router.get("/patient/:patientId", controller.getByPatientId);
router.post("/", controller.create);
router.put("/:id/dispense", controller.dispense);

module.exports = router;
