const { query } = require("../../clients/pg-pool");
const { insertRow, updateWithTransition } = require("../db-helpers");
const { LabOrderTransitions } = require("../transitions");

const RESOURCE = "Lab order";

const COLUMNS = {
  patientId: "patient_id",
  appointmentId: "appointment_id",
  testName: "test_name",
  testDescription: "test_description",
  specimenType: "specimen_type",
  notes: "notes",
  expectedCompletionDate: "expected_completion_date",
};

const findByPatientId = async (patientId) => {
  const result = await query(
    "SELECT * FROM lab_orders WHERE patient_id = $1 ORDER BY ordered_date DESC",
    [patientId],
  );
  return result.rows;
};

const create = (data) =>
  insertRow({ table: "lab_orders", columnMap: COLUMNS, data });

const updateStatus = (id, { status, results }) =>
  updateWithTransition({
    table: "lab_orders",
    id,
    columnMap: { status: "status", results: "results" },
    fields: { status, results },
    transitions: LabOrderTransitions,
    resource: RESOURCE,
  });

module.exports = {
  findByPatientId,
  create,
  updateStatus,
};
