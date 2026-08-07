const pharmacyService = require("../services/pharmacy.service");

exports.getPrescriptionsByPatientId = async (req, res, next) => {
  try {
    const prescriptions = await pharmacyService.getPrescriptionsByPatientId(
      req.params.patientId,
    );

    res.json(prescriptions);
  } catch (err) {
    next(err);
  }
};

exports.createPrescription = async (req, res, next) => {
  try {
    const prescription = await pharmacyService.createPrescription(req.body);

    res.status(201).json(prescription);
  } catch (err) {
    next(err);
  }
};

exports.dispensePrescription = async (req, res, next) => {
  try {
    const prescription = await pharmacyService.dispensePrescription(
      req.params.id,
    );

    res.json(prescription);
  } catch (err) {
    next(err);
  }
};
