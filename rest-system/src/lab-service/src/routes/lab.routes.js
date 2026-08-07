const router = require("express").Router();

const controller = require("../controllers/lab.controller");

router.get("/patient/:patientId", controller.getLabOrdersByPatientId);

router.post("/", controller.createLabOrder);

router.put("/:id", controller.updateLabOrderStatus);

module.exports = router;
