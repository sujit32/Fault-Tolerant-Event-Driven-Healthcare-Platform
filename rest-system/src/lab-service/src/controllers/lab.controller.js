const labService = require("../services/lab.service");

exports.getLabOrdersByPatientId = async (req, res, next) => {
  try {
    const result = await labService.getLabOrdersByPatientId(
      req.params.patientId,
    );

    res.json(result);
  } catch (err) {
    next(err);
  }
};

exports.createLabOrder = async (req, res, next) => {
  try {
    const result = await labService.createLabOrder(req.body);

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
};

exports.updateLabOrderStatus = async (req, res, next) => {
  try {
    const result = await labService.updateLabOrderStatus(
      req.params.id,
      req.body,
    );

    res.json(result);
  } catch (err) {
    next(err);
  }
};
