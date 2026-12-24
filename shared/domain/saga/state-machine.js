const { SagaAction, SagaStatus } = require("../../constants/enums");
const { PATIENT_CARE_STEPS } = require("./saga-definition");

const STEPS = PATIENT_CARE_STEPS.map(({ step }) => step);

const TERMINAL_STATUSES = Object.freeze([
  SagaStatus.COMPLETED,
  SagaStatus.FAILED,
  SagaStatus.COMPENSATION_FAILED,
]);

const forward = (step) => ({ step, action: SagaAction.FORWARD });
const compensate = (step) => ({ step, action: SagaAction.COMPENSATE });

const finish = (state, status) => ({
  state: {
    ...state,
    status,
    currentStep: null,
    pendingCompensations: [],
  },
  command: null,
});

const continueCompensation = (state, pending) => {
  if (pending.length === 0) {
    return finish(
      state,
      state.compensationFailures.length > 0
        ? SagaStatus.COMPENSATION_FAILED
        : SagaStatus.FAILED,
    );
  }
  return {
    state: {
      ...state,
      status: SagaStatus.COMPENSATING,
      currentStep: pending[0],
      pendingCompensations: pending,
    },
    command: compensate(pending[0]),
  };
};

const startCompensation = (state, steps, errorMessage) =>
  continueCompensation(
    { ...state, failedStep: state.currentStep, errorMessage },
    [...steps].reverse(),
  );

const start = () => ({
  state: {
    status: SagaStatus.IN_PROGRESS,
    currentStep: STEPS[0],
    completedSteps: [],
    pendingCompensations: [],
    compensationFailures: [],
    results: {},
    failedStep: null,
    errorMessage: null,
  },
  command: forward(STEPS[0]),
});

const applyForwardReply = (state, reply) => {
  if (!reply.succeeded) {
    return startCompensation(state, state.completedSteps, reply.error);
  }
  const completedSteps = [...state.completedSteps, reply.step];
  const next = {
    ...state,
    completedSteps,
    results: { ...state.results, [reply.step]: reply.result },
  };
  const nextStep = STEPS[completedSteps.length];
  return nextStep
    ? { state: { ...next, currentStep: nextStep }, command: forward(nextStep) }
    : finish(next, SagaStatus.COMPLETED);
};

const applyCompensationReply = (state, reply) =>
  continueCompensation(
    reply.succeeded
      ? state
      : {
          ...state,
          compensationFailures: [...state.compensationFailures, reply.step],
        },
    state.pendingCompensations.slice(1),
  );

const applyReply = (state, reply) => {
  if (reply.step !== state.currentStep) {
    return null;
  }
  if (
    state.status === SagaStatus.IN_PROGRESS &&
    reply.action === SagaAction.FORWARD
  ) {
    return applyForwardReply(state, reply);
  }
  if (
    state.status === SagaStatus.COMPENSATING &&
    reply.action === SagaAction.COMPENSATE
  ) {
    return applyCompensationReply(state, reply);
  }
  return null;
};

const applyTimeout = (state) => {
  if (state.status === SagaStatus.IN_PROGRESS) {
    return startCompensation(
      state,
      [...state.completedSteps, state.currentStep],
      `${state.currentStep} timed out`,
    );
  }
  if (state.status === SagaStatus.COMPENSATING) {
    return { state, command: compensate(state.currentStep) };
  }
  return null;
};

module.exports = {
  TERMINAL_STATUSES,
  start,
  applyReply,
  applyTimeout,
};
