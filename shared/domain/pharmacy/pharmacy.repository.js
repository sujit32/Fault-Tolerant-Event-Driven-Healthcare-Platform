const { query } = require("../../clients/pg-pool");
const { PrescriptionStatus } = require("../../constants/enums");
const { insertRow, updateWithTransition } = require("../db-helpers");
const { PrescriptionTransitions } = require("../transitions");

const RESOURCE = "Prescription";

const COLUMNS = {
  patientId: "patient_id",
  appointmentId: "appointment_id",
  medicationName: "medication_name",
  dosage: "dosage",
  frequency: "frequency",
  quantity: "quantity",
  daysSupply: "days_supply",
  refillsAuthorized: "refills_authorized",
  startDate: "start_date",
  prescriberName: "prescriber_name",
  pharmacyInstructions: "pharmacy_instructions",
};

const findByPatientId = async (patientId) => {
  const result = await query(
    "SELECT * FROM prescriptions WHERE patient_id = $1 AND status <> $2 ORDER BY start_date DESC",
    [patientId, PrescriptionStatus.CANCELLED],
  );
  return result.rows;
};

const create = (data) =>
  insertRow({ table: "prescriptions", columnMap: COLUMNS, data });

const dispense = (id) =>
  updateWithTransition({
    table: "prescriptions",
    id,
    columnMap: { status: "status" },
    fields: { status: PrescriptionStatus.FULFILLED },
    transitions: PrescriptionTransitions,
    resource: RESOURCE,
  });

const cancel = (id) =>
  updateWithTransition({
    table: "prescriptions",
    id,
    columnMap: { status: "status" },
    fields: { status: PrescriptionStatus.CANCELLED },
    transitions: PrescriptionTransitions,
    resource: RESOURCE,
  });

module.exports = {
  cancel,
  findByPatientId,
  create,
  dispense,
};
