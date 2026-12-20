const {
  createEventDispatcher,
} = require("@healthcare/shared/event-dispatcher");
const {
  patientEventHandlers,
} = require("@healthcare/shared/domain/replica/replica-handlers");

module.exports = createEventDispatcher({ ...patientEventHandlers });
