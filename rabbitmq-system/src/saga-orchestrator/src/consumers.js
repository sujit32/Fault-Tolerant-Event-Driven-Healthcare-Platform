const {
  createEventDispatcher,
} = require("@healthcare/shared/event-dispatcher");
const { SagaMessageType } = require("@healthcare/shared/enums");

module.exports = (orchestrator) =>
  createEventDispatcher({
    [SagaMessageType.STEP_SUCCEEDED]: orchestrator.handleReply,
    [SagaMessageType.STEP_FAILED]: orchestrator.handleReply,
  });
