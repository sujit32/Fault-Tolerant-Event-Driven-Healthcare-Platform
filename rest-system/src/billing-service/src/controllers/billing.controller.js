const billingService = require("../services/billing.service");

exports.getBillingByPatientId = async (req, res, next) => {
  try {
    const billing = await billingService.getBillingByPatientId(
      req.params.patientId,
    );

    res.json(billing);
  } catch (err) {
    next(err);
  }
};

exports.createBillingRecord = async (req, res, next) => {
  try {
    const billing = await billingService.createBillingRecord(req.body);

    res.status(201).json(billing);
  } catch (err) {
    next(err);
  }
};

exports.updateBillingStatus = async (req, res, next) => {
  try {
    const billing = await billingService.updateBillingStatus(
      req.params.id,
      req.body,
    );

    res.json(billing);
  } catch (err) {
    next(err);
  }
};
