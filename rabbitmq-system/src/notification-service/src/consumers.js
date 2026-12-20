const {
  createEventDispatcher,
} = require("@healthcare/shared/event-dispatcher");
const {
  patientEventHandlers,
} = require("@healthcare/shared/domain/replica/replica-handlers");
const {
  notificationEventHandlers,
} = require("@healthcare/shared/domain/notification/notification-events");

module.exports = createEventDispatcher({
  ...patientEventHandlers,
  ...notificationEventHandlers,
});
