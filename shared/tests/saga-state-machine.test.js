const { SagaAction, SagaStatus, WorkflowStep } = require("../constants/enums");
const machine = require("../domain/saga/state-machine");

const answer = (state, succeeded = true) =>
  machine.applyReply(state, {
    step: state.currentStep,
    action:
      state.status === SagaStatus.COMPENSATING
        ? SagaAction.COMPENSATE
        : SagaAction.FORWARD,
    succeeded,
    result: { id: state.currentStep },
    error: succeeded ? null : "rejected",
  });

const advance = (count) => {
  let { state } = machine.start();
  for (let index = 0; index < count; index += 1) {
    ({ state } = answer(state));
  }
  return state;
};

const drain = (transition) => {
  const compensated = [];
  let current = transition;
  while (current.command) {
    compensated.push(current.command.step);
    current = answer(current.state);
  }
  return { compensated, state: current.state };
};

describe("patient care saga", () => {
  it("completes after all five steps", () => {
    const state = advance(5);
    expect(state.status).toBe(SagaStatus.COMPLETED);
    expect(state.completedSteps).toEqual([
      WorkflowStep.APPOINTMENT,
      WorkflowStep.LAB,
      WorkflowStep.PRESCRIPTION,
      WorkflowStep.BILLING,
      WorkflowStep.NOTIFICATION,
    ]);
  });

  it("compensates completed steps in reverse order", () => {
    const { compensated, state } = drain(answer(advance(3), false));
    expect(compensated).toEqual([
      WorkflowStep.PRESCRIPTION,
      WorkflowStep.LAB,
      WorkflowStep.APPOINTMENT,
    ]);
    expect(state.status).toBe(SagaStatus.FAILED);
    expect(state.failedStep).toBe(WorkflowStep.BILLING);
  });

  it("also compensates the step whose outcome is unknown after a timeout", () => {
    const { compensated } = drain(machine.applyTimeout(advance(2)));
    expect(compensated).toEqual([
      WorkflowStep.PRESCRIPTION,
      WorkflowStep.LAB,
      WorkflowStep.APPOINTMENT,
    ]);
  });

  it("resends a compensation that times out", () => {
    const { state } = answer(advance(2), false);
    expect(machine.applyTimeout(state).command).toEqual({
      step: WorkflowStep.LAB,
      action: SagaAction.COMPENSATE,
    });
  });

  it("reports a compensation that cannot be applied", () => {
    const first = answer(advance(1), false);
    const last = answer(first.state, false);
    expect(last.state.status).toBe(SagaStatus.COMPENSATION_FAILED);
  });

  it("ignores late and repeated replies", () => {
    const state = advance(2);
    expect(
      machine.applyReply(state, {
        step: WorkflowStep.APPOINTMENT,
        action: SagaAction.FORWARD,
        succeeded: true,
      }),
    ).toBeNull();
    expect(machine.applyTimeout(advance(5))).toBeNull();
  });
});
