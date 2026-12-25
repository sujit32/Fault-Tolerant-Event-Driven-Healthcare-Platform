const { query } = require("../../clients/pg-pool");
const { SagaType } = require("../../constants/enums");
const { NotFoundError } = require("../../constants/errors");

const RESOURCE = "Saga";

const toRecord = (row) => ({
  sagaId: row.saga_id,
  correlationId: row.correlation_id,
  workflowId: row.workflow_id,
  request: row.payload,
  state: {
    status: row.status,
    currentStep: row.current_step,
    completedSteps: row.completed_steps,
    pendingCompensations: row.compensations_pending,
    compensationFailures: row.compensation_failures,
    results: row.results,
    failedStep: row.failed_step,
    errorMessage: row.error_message,
  },
});

const insert = (client, { sagaId, correlationId, workflowId, request }) =>
  client.query(
    `INSERT INTO saga_state (saga_id, saga_type, correlation_id, workflow_id, payload)
     VALUES ($1, $2, $3, $4, $5)`,
    [sagaId, SagaType.PATIENT_CARE, correlationId, workflowId, request],
  );

const save = async (client, sagaId, state, { timeoutMs, terminal }) => {
  const result = await client.query(
    `UPDATE saga_state SET
       status = $2, current_step = $3, completed_steps = $4, compensations_pending = $5,
       compensation_failures = $6, results = $7, failed_step = $8, error_message = $9,
       step_deadline = CASE WHEN $10::boolean THEN NULL ELSE clock_timestamp() + $11 * INTERVAL '1 millisecond' END,
       completed_at = CASE WHEN $10::boolean THEN clock_timestamp() ELSE NULL END
     WHERE saga_id = $1
     RETURNING *, EXTRACT(EPOCH FROM (completed_at - started_at))::float AS duration_seconds`,
    [
      sagaId,
      state.status,
      state.currentStep,
      state.completedSteps,
      state.pendingCompensations,
      state.compensationFailures,
      state.results,
      state.failedStep,
      state.errorMessage,
      terminal,
      timeoutMs,
    ],
  );
  return result.rows[0];
};

const lock = async (client, sagaId) => {
  const result = await client.query(
    `SELECT *, step_deadline < clock_timestamp() AS overdue
     FROM saga_state WHERE saga_id = $1 FOR UPDATE`,
    [sagaId],
  );
  const row = result.rows[0];
  return row ? { ...toRecord(row), overdue: row.overdue } : null;
};

const findOverdue = async (limit) => {
  const result = await query(
    `SELECT saga_id, correlation_id, workflow_id FROM saga_state
     WHERE step_deadline < clock_timestamp() ORDER BY step_deadline LIMIT $1`,
    [limit],
  );
  return result.rows;
};

const findById = async (sagaId) => {
  const result = await query("SELECT * FROM saga_state WHERE saga_id = $1", [
    sagaId,
  ]);
  if (result.rows.length === 0) {
    throw new NotFoundError(`${RESOURCE} not found`, RESOURCE);
  }
  return result.rows[0];
};

const list = async ({ status, limit, offset }) => {
  const result = await query(
    `SELECT * FROM saga_state WHERE ($1::text IS NULL OR status = $1)
     ORDER BY started_at DESC, id LIMIT $2 OFFSET $3`,
    [status ?? null, limit, offset],
  );
  return result.rows;
};

const countByStatus = async () => {
  const result = await query(
    `SELECT status, COUNT(*)::int AS total FROM saga_state
     WHERE completed_at IS NULL GROUP BY status`,
  );
  return result.rows;
};

module.exports = {
  countByStatus,
  insert,
  save,
  lock,
  findOverdue,
  findById,
  list,
};
