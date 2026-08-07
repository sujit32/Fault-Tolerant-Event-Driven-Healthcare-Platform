const appointmentService = require("../services/appointment.service");

exports.getAppointmentsByPatientId = async (req, res, next) => {
  try {
    const result = await appointmentService.getAppointmentsByPatientId(
      req.params.patientId,
    );

    res.json(result);
  } catch (err) {
    next(err);
  }
};

exports.createAppointment = async (req, res, next) => {
  try {
    const appointment = await appointmentService.createAppointment(req.body);

    res.status(201).json(appointment);
  } catch (err) {
    next(err);
  }
};

exports.updateAppointmentStatus = async (req, res, next) => {
  try {
    const appointment = await appointmentService.updateAppointmentStatus(
      req.params.id,
      req.body.status,
    );

    res.json(appointment);
  } catch (err) {
    next(err);
  }
};

exports.cancelAppointment = async (req, res, next) => {
  try {
    const appointment = await appointmentService.cancelAppointment(
      req.params.id,
    );

    res.json(appointment);
  } catch (err) {
    next(err);
  }
};
