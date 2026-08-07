const db = require("../config/database");

exports.findByPatientId = async (patientId) => {
  const result = await db.query(
    `SELECT * FROM appointments
     WHERE patient_id = $1
     ORDER BY appointment_date DESC`,
    [patientId],
  );

  return result.rows;
};

exports.create = async ({
  patientId,
  providerName,
  appointmentType,
  appointmentDate,
  durationMinutes,
  location,
}) => {
  const result = await db.query(
    `INSERT INTO appointments
    (
      patient_id,
      provider_name,
      appointment_type,
      appointment_date,
      duration_minutes,
      location,
      status
    )
    VALUES
    (
      $1,$2,$3,$4,$5,$6,'SCHEDULED'
    )
    RETURNING *`,
    [
      patientId,
      providerName,
      appointmentType,
      appointmentDate,
      durationMinutes,
      location,
    ],
  );

  return result.rows[0];
};

exports.updateStatus = async (id, status) => {
  const result = await db.query(
    `UPDATE appointments
     SET status = $1,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $2
     RETURNING *`,
    [status, id],
  );

  if (!result.rows.length) {
    throw new Error("Appointment not found");
  }

  return result.rows[0];
};

exports.cancel = async (id) => {
  const result = await db.query(
    `UPDATE appointments
     SET status='CANCELLED',
         updated_at=CURRENT_TIMESTAMP
     WHERE id=$1
     RETURNING *`,
    [id],
  );

  if (!result.rows.length) {
    throw new Error("Appointment not found");
  }

  return result.rows[0];
};
