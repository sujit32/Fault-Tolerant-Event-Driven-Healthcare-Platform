const { v4: uuidv4 } = require("uuid");
const repository = require("./saga.repository");
const machine = require("./state-machine");
const { buildStepData } = require("./step-data");
const { stepDefinition } = require("./saga-definition");
const { validatePatientCareRequest } = require("./saga-request");
const { parsePagination } = require("../db-helpers");
const { withTransaction } = require("../../clients/pg-pool");
const { SAGA_CONFIG } = require("../../constants/config");
const {
  ProcessingStage,
  SagaAction,
  SagaMessageType,
  SagaStatus,
} = require("../../constants/enums");
const {
  sagaDurationSeconds,
  sagasFinishedTotal,
  sagasOpen,
} = require("../../messaging/messaging-metrics");
const { getContext, runWithContext } = require("../../utils/request-context");
const { validateEnum, validateUUID } = require("../../utils/validation");
const logger = require("../../utils/logger");

const ENQUEUE_COMMAND = "SELECT enqueue_event($1, $2::uuid, $3::jsonb)";

const sendCommand = (client, { sagaId, request, state }, command) => {
  const definition = stepDefinition(command.step);
  const compensating = command.action === SagaAction.COMPENSATE;
  const context = {
    request,
    patientId: request.patientId,
    results: state.results,
  };
  return client.query(ENQUEUE_COMMAND, [
    compensating ? definition.compensateType : definition.requestType,
    sagaId,
    {
      sagaId,
      step: command.step,
      action: command.action,
      patientId: request.patientId,
      data: compensating ? null : buildStepData(command.step, context),
    },
  ]);
};

const advance = async (client, saga, transition) => {
  const terminal = machine.TERMINAL_STATUSES.includes(transition.state.status);
  const row = await repository.save(client, saga.sagaId, transition.state, {
    timeoutMs: SAGA_CONFIG.STEP_TIMEOUT_MS,
    terminal,
  });
  if (transition.command) {
    await sendCommand(
      client,
      { ...saga, state: transition.state },
      transition.command,
    );
  }
  logger.info(
    {
      sagaId: saga.sagaId,
      status: transition.state.status,
      step: transition.command?.step,
      action: transition.command?.action,
      error: transition.state.errorMessage,
    },
    "Saga advanced",
  );
  if (terminal) {
    sagasFinishedTotal.inc({ status: row.status });
    sagaDurationSeconds.observe({ status: row.status }, row.duration_seconds);
  }
  return row;
};

const OPEN_STATUSES = [SagaStatus.IN_PROGRESS, SagaStatus.COMPENSATING];

const refreshOpenSagas = async () => {
  const rows = await repository.countByStatus();
  OPEN_STATUSES.forEach((status) => {
    const row = rows.find((entry) => entry.status === status);
    sagasOpen.set({ status }, row?.total ?? 0);
  });
};

const createSagaOrchestrator = () => {
  const handleReply = async (event, { client }) => {
    const { sagaId, step, action, result, error } = event.payload;
    const saga = await repository.lock(client, sagaId);
    const transition =
      saga &&
      machine.applyReply(saga.state, {
        step,
        action,
        result,
        error,
        succeeded: event.eventType === SagaMessageType.STEP_SUCCEEDED,
      });
    if (!transition) {
      logger.info(
        { sagaId, step, action, stage: ProcessingStage.DUPLICATE },
        "Saga reply ignored",
      );
      return;
    }
    await advance(client, saga, transition);
  };

  const expire = ({ saga_id: sagaId, correlation_id, workflow_id }) =>
    runWithContext(
      { correlationId: correlation_id, workflowId: workflow_id, sagaId },
      () =>
        withTransaction(async (client) => {
          const saga = await repository.lock(client, sagaId);
          if (saga?.overdue) {
            await advance(client, saga, machine.applyTimeout(saga.state));
          }
        }),
    );

  return {
    handleReply,
    async start(request) {
      validatePatientCareRequest(request);
      const sagaId = uuidv4();
      const { correlationId = sagaId, workflowId = correlationId } =
        getContext();
      return runWithContext({ correlationId, workflowId, sagaId }, () =>
        withTransaction(async (client) => {
          const saga = { sagaId, request };
          await repository.insert(client, {
            sagaId,
            correlationId,
            workflowId,
            request,
          });
          return advance(client, saga, machine.start());
        }),
      );
    },
    async get(sagaId) {
      validateUUID(sagaId, "sagaId");
      return repository.findById(sagaId);
    },
    async list(filters = {}) {
      const { status } = filters;
      if (status !== undefined) {
        validateEnum(status, SagaStatus, "status");
      }
      const pagination = parsePagination(filters);
      const data = await repository.list({ status, ...pagination });
      return { data, page: pagination.page, limit: pagination.limit };
    },
    async expireOverdue() {
      const overdue = await repository.findOverdue(SAGA_CONFIG.SWEEP_BATCH);
      for (const saga of overdue) {
        await expire(saga);
      }
      return overdue.length;
    },
    refreshOpenSagas,
  };
};

const startSagaSweeper = (orchestrator) => {
  const startedAt = Date.now();
  let running = null;
  const timer = setInterval(() => {
    if (running || Date.now() - startedAt < SAGA_CONFIG.SWEEP_GRACE_MS) {
      return;
    }
    running = orchestrator
      .expireOverdue()
      .then(() => orchestrator.refreshOpenSagas())
      .catch((err) =>
        logger.warn({ err: err.message }, "Saga timeout sweep failed"),
      )
      .finally(() => {
        running = null;
      });
  }, SAGA_CONFIG.SWEEP_INTERVAL_MS);
  return {
    stop: async () => {
      clearInterval(timer);
      await running;
    },
  };
};

module.exports = {
  createSagaOrchestrator,
  startSagaSweeper,
};
