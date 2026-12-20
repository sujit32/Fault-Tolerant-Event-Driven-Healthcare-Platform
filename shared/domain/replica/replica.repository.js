const { query } = require("../../clients/pg-pool");

const upsertPatient = (patient, executor = query) =>
  executor(
    `INSERT INTO patient_replicas (id, first_name, last_name, email, phone_number, status, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7::timestamptz AT TIME ZONE 'UTC')
     ON CONFLICT (id) DO UPDATE SET
       first_name = EXCLUDED.first_name,
       last_name = EXCLUDED.last_name,
       email = EXCLUDED.email,
       phone_number = EXCLUDED.phone_number,
       status = EXCLUDED.status,
       updated_at = EXCLUDED.updated_at
     WHERE patient_replicas.updated_at <= EXCLUDED.updated_at`,
    [
      patient.id,
      patient.firstName,
      patient.lastName,
      patient.email,
      patient.phoneNumber,
      patient.status,
      patient.updatedAt,
    ],
  );

const findPatient = async (id, executor = query) => {
  const result = await executor(
    "SELECT * FROM patient_replicas WHERE id = $1",
    [id],
  );
  return result.rows[0] || null;
};

const setBillingHold = (patientId, active, updatedAt, executor = query) =>
  executor(
    `INSERT INTO billing_holds (patient_id, active, updated_at)
     VALUES ($1, $2, $3::timestamptz AT TIME ZONE 'UTC')
     ON CONFLICT (patient_id) DO UPDATE SET active = EXCLUDED.active, updated_at = EXCLUDED.updated_at
     WHERE billing_holds.updated_at <= EXCLUDED.updated_at`,
    [patientId, active, updatedAt],
  );

const hasActiveBillingHold = async (patientId) => {
  const result = await query(
    "SELECT active FROM billing_holds WHERE patient_id = $1",
    [patientId],
  );
  return result.rows.length > 0 && result.rows[0].active;
};

module.exports = {
  upsertPatient,
  findPatient,
  setBillingHold,
  hasActiveBillingHold,
};
