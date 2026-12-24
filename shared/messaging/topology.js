const { RETRY_CONFIG } = require("../constants/config");
const {
  EventType,
  ServiceName,
  TopologyProfile,
} = require("../constants/enums");

const VHOST = "/";

const ExchangeName = Object.freeze({
  EVENTS: "healthcare.events",
  RETRY: "healthcare.retry",
  DLX: "healthcare.dlx",
});

const DLQ_QUEUE = "healthcare.dlq";
const DLQ_ROUTING_KEY = "healthcare.dlq";

const PATIENT_EVENTS = [EventType.PATIENT_CREATED, EventType.PATIENT_UPDATED];

const BILLING_HOLD_EVENTS = [
  EventType.BILLING_HOLD_PLACED,
  EventType.BILLING_HOLD_RELEASED,
];

const EVENT_SUBSCRIPTIONS = Object.freeze({
  [ServiceName.APPOINTMENT]: [...PATIENT_EVENTS, ...BILLING_HOLD_EVENTS],
  [ServiceName.LAB]: [...PATIENT_EVENTS, ...BILLING_HOLD_EVENTS],
  [ServiceName.PHARMACY]: PATIENT_EVENTS,
  [ServiceName.BILLING]: PATIENT_EVENTS,
  [ServiceName.NOTIFICATION]: [
    ...PATIENT_EVENTS,
    EventType.APPOINTMENT_SCHEDULED,
    EventType.APPOINTMENT_CANCELLED,
    EventType.LAB_RESULT_READY,
    EventType.PRESCRIPTION_DISPENSED,
    EventType.BILLING_PAID,
  ],
  [ServiceName.SAGA_ORCHESTRATOR]: [
    EventType.APPOINTMENT_SCHEDULED,
    EventType.PRESCRIPTION_CREATED,
    EventType.BILLING_CREATED,
    EventType.NOTIFICATION_SENT,
  ],
});

const CONSUMER_SERVICES = Object.freeze(Object.keys(EVENT_SUBSCRIPTIONS));

const RETRY_TIERS = Array.from(
  { length: RETRY_CONFIG.MAX_RETRY_TIERS },
  (_, index) => index + 1,
);

const eventsQueue = (service) => `${service}.events`;
const retryQueue = (service, tier) => `${service}.retry.${tier}`;

const exchange = (name, type) => ({
  name,
  vhost: VHOST,
  type,
  durable: true,
  auto_delete: false,
  internal: false,
  arguments: {},
});

const queue = (name, args = {}) => ({
  name,
  vhost: VHOST,
  durable: true,
  auto_delete: false,
  arguments: args,
});

const binding = (source, destination, routingKey) => ({
  source,
  vhost: VHOST,
  destination,
  destination_type: "queue",
  routing_key: routingKey,
  arguments: {},
});

const buildDefinitions = (profile = TopologyProfile.EVENTS) => {
  const dlxEnabled = profile === TopologyProfile.EVENTS;

  const exchanges = [
    exchange(ExchangeName.EVENTS, "topic"),
    exchange(ExchangeName.RETRY, "direct"),
    ...(dlxEnabled ? [exchange(ExchangeName.DLX, "direct")] : []),
  ];

  const mainQueueArgs = dlxEnabled
    ? {
        "x-dead-letter-exchange": ExchangeName.DLX,
        "x-dead-letter-routing-key": DLQ_ROUTING_KEY,
      }
    : {};

  const queues = [];
  const bindings = [];

  CONSUMER_SERVICES.forEach((service) => {
    queues.push(queue(eventsQueue(service), mainQueueArgs));
    RETRY_TIERS.forEach((tier) => {
      queues.push(
        queue(retryQueue(service, tier), {
          "x-dead-letter-exchange": ExchangeName.RETRY,
          "x-dead-letter-routing-key": service,
        }),
      );
    });
    EVENT_SUBSCRIPTIONS[service].forEach((eventType) => {
      bindings.push(
        binding(ExchangeName.EVENTS, eventsQueue(service), eventType),
      );
    });
    bindings.push(binding(ExchangeName.RETRY, eventsQueue(service), service));
  });

  if (dlxEnabled) {
    queues.push(queue(DLQ_QUEUE));
    bindings.push(binding(ExchangeName.DLX, DLQ_QUEUE, DLQ_ROUTING_KEY));
  }

  return { exchanges, queues, bindings };
};

module.exports = {
  ExchangeName,
  DLQ_QUEUE,
  DLQ_ROUTING_KEY,
  EVENT_SUBSCRIPTIONS,
  CONSUMER_SERVICES,
  RETRY_TIERS,
  eventsQueue,
  retryQueue,
  buildDefinitions,
};