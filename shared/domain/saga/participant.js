const { stepDefinition } = require("./saga-definition");
const {
  SagaAction,
  SagaMessageType,
  SagaStepStatus,
} = require("../../constants/enums");
const { getContext, runWithContext } = require("../../utils/request-context");
const logger = require("../../utils/logger");

const CLAIM_STEP = `INSERT INTO saga_steps (saga_id, step, status) VALUES ($1, $2, $3)
  ON CONFLICT (saga_id, step) DO NOTHING`;
const LOCK_STEP =
  "SELECT status, record_id FROM saga_steps WHERE saga_id = $1 AND step = $2 FOR UPDATE";
const UPDATE_STEP = `UPDATE saga_steps SET status = $3, record_id = COALESCE($4, record_id)
  WHERE saga_id = $1 AND step = $2`;
const ENQUEUE_REPLY = "SELECT enqueue_event($1, $2::uuid, $3::jsonb)";
const SAVEPOINT = "saga_action";

const isBusinessError = (error) =>
  error.statusCode >= 400 && error.statusCode < 500;

const attempt = async (client, action) => {
  await client.query(`SAVEPOINT ${SAVEPOINT}`);
  try {
    const value = await runWithContext({ ...getContext(), client }, action);
    return { succeeded: true, value };
  } catch (error) {
    if (!isBusinessError(error)) {
      throw error;
    }
    await client.query(`ROLLBACK TO SAVEPOINT ${SAVEPOINT}`);
    return { succeeded: false, error: error.message };
  }
};

const reply = (client, { sagaId, step, action }, outcome) =>
  client.query(ENQUEUE_REPLY, [
    outcome.succeeded
      ? SagaMessageType.STEP_SUCCEEDED
      : SagaMessageType.STEP_FAILED,
    sagaId,
    {
      sagaId,
      step,
      action,
      result: outcome.value ?? null,
      error: outcome.error ?? null,
    },
  ]);

const createSagaParticipant = ({ step, forward, compensate }) => {
  const definition = stepDefinition(step);

  const handleForward = async (event, { client }) => {
    const { sagaId, data } = event.payload;
    const key = [sagaId, step];
    const claim = await client.query(CLAIM_STEP, [
      ...key,
      SagaStepStatus.PENDING,
    ]);
    if (claim.rowCount === 0) {
      logger.info({ sagaId, step }, "Saga command superseded, skipped");
      return;
    }
    const outcome = await attempt(client, () => forward(data));
    await client.query(UPDATE_STEP, [
      ...key,
      outcome.succeeded ? SagaStepStatus.DONE : SagaStepStatus.FAILED,
      outcome.value?.id ?? null,
    ]);
    await reply(client, { sagaId, step, action: SagaAction.FORWARD }, outcome);
  };

  const handleCompensation = async (event, { client }) => {
    const { sagaId, patientId } = event.payload;
    const key = [sagaId, step];
    const context = { sagaId, step, action: SagaAction.COMPENSATE };
    const claim = await client.query(CLAIM_STEP, [
      ...key,
      SagaStepStatus.CANCELLED,
    ]);
    let outcome = { succeeded: true };
    if (claim.rowCount === 0) {
      const {
        rows: [record],
      } = await client.query(LOCK_STEP, key);
      if (record.status === SagaStepStatus.DONE) {
        outcome = await attempt(client, () =>
          compensate(record.record_id, { patientId }),
        );
      }
      if (outcome.succeeded) {
        await client.query(UPDATE_STEP, [
          ...key,
          SagaStepStatus.CANCELLED,
          null,
        ]);
      }
    }
    await reply(client, context, { ...outcome, value: null });
  };

  return {
    [definition.requestType]: handleForward,
    [definition.compensateType]: handleCompensation,
  };
};

module.exports = {
  createSagaParticipant,
};
