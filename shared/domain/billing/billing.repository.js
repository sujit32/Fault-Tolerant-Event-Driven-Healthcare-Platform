const { query } = require("../../clients/pg-pool");
const { BillingStatus } = require("../../constants/enums");
const { insertRow, updateWithTransition } = require("../db-helpers");
const { BillingTransitions } = require("../transitions");

const RESOURCE = "Billing record";

const COLUMNS = {
  patientId: "patient_id",
  serviceDate: "service_date",
  serviceDescription: "service_description",
  providerName: "provider_name",
  amountCharged: "amount_charged",
  notes: "notes",
};

const UPDATE_COLUMNS = {
  status: "status",
  paymentDate: "payment_date",
  paymentMethod: "payment_method",
};

const findByPatientId = async (patientId) => {
  const result = await query(
    "SELECT * FROM billing WHERE patient_id = $1 ORDER BY service_date DESC",
    [patientId],
  );
  return result.rows;
};

const create = (data) =>
  insertRow({ table: "billing", columnMap: COLUMNS, data });

const updateStatus = (id, fields) =>
  updateWithTransition({
    table: "billing",
    id,
    columnMap: UPDATE_COLUMNS,
    fields,
    transitions: BillingTransitions,
    resource: RESOURCE,
  });

const hasUnresolvedRejection = async (patientId) => {
  const result = await query(
    "SELECT EXISTS (SELECT 1 FROM billing WHERE patient_id = $1 AND status = $2) AS held",
    [patientId, BillingStatus.REJECTED],
  );
  return result.rows[0].held;
};

module.exports = {
  hasUnresolvedRejection,
  findByPatientId,
  create,
  updateStatus,
};
