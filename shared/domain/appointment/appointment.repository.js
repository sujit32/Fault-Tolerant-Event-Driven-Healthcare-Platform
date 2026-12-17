const { query } = require("../../clients/pg-pool");
const { AppointmentStatus } = require("../../constants/enums");
const { insertRow, updateWithTransition } = require("../db-helpers");
const { AppointmentTransitions } = require("../transitions");

const RESOURCE = "Appointment";

const COLUMNS = {
  patientId: "patient_id",
  providerName: "provider_name",
  appointmentType: "appointment_type",
  appointmentDate: "appointment_date",
  durationMinutes: "duration_minutes",
  location: "location",
  notes: "notes",
};

const findByPatientId = async (patientId) => {
  const result = await query(
    "SELECT * FROM appointments WHERE patient_id = $1 ORDER BY appointment_date DESC",
    [patientId],
  );
  return result.rows;
};

const create = (data) =>
  insertRow({ table: "appointments", columnMap: COLUMNS, data });

const updateStatus = (id, status) =>
  updateWithTransition({
    table: "appointments",
    id,
    columnMap: { status: "status" },
    fields: { status },
    transitions: AppointmentTransitions,
    resource: RESOURCE,
  });

const cancel = (id) => updateStatus(id, AppointmentStatus.CANCELLED);

module.exports = {
  findByPatientId,
  create,
  updateStatus,
  cancel,
};
