const router = require("express").Router();
const controller = require("../controllers/notification.controller");

router.post("/", controller.send);
router.get("/patient/:patientId", controller.getByPatientId);
router.put("/:id/read", controller.markAsRead);

module.exports = router;
