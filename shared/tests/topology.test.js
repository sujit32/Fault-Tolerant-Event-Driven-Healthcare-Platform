const {
  MessageHeader,
  ServiceName,
  TopologyProfile,
} = require("../constants/enums");
const { EventType, SagaMessageType } = require("../constants/enums");

const ROUTABLE_TYPES = [
  ...Object.values(EventType),
  ...Object.values(SagaMessageType),
];
const {
  CONSUMER_SERVICES,
  DLQ_QUEUE,
  EVENT_SUBSCRIPTIONS,
  ExchangeName,
  RETRY_TIERS,
  buildDefinitions,
  eventsQueue,
  retryQueue,
} = require("../messaging/topology");

const events = buildDefinitions(TopologyProfile.EVENTS);
const noDlx = buildDefinitions(TopologyProfile.NO_DLX);

const names = (items) => items.map((item) => item.name);

describe("topology with DLX", () => {
  it("declares the three exchanges and the dead letter queue", () => {
    expect(names(events.exchanges)).toEqual([
      ExchangeName.EVENTS,
      ExchangeName.RETRY,
      ExchangeName.DLX,
    ]);
    expect(names(events.queues)).toContain(DLQ_QUEUE);
  });

  it("gives every consumer one events queue and ten retry tiers", () => {
    expect(RETRY_TIERS).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    CONSUMER_SERVICES.forEach((service) => {
      expect(names(events.queues)).toContain(eventsQueue(service));
      RETRY_TIERS.forEach((tier) =>
        expect(names(events.queues)).toContain(retryQueue(service, tier)),
      );
    });
  });

  it("dead letters every events queue to the DLX", () => {
    CONSUMER_SERVICES.forEach((service) => {
      const queue = events.queues.find(
        (item) => item.name === eventsQueue(service),
      );
      expect(queue.arguments["x-dead-letter-exchange"]).toBe(ExchangeName.DLX);
    });
  });

  it("returns retried messages only to the originating service queue", () => {
    CONSUMER_SERVICES.forEach((service) => {
      RETRY_TIERS.forEach((tier) => {
        const queue = events.queues.find(
          (item) => item.name === retryQueue(service, tier),
        );
        expect(queue.arguments["x-dead-letter-exchange"]).toBe(
          ExchangeName.RETRY,
        );
        expect(queue.arguments["x-dead-letter-routing-key"]).toBe(service);
        expect(queue.arguments["x-message-ttl"]).toBeUndefined();
      });
      const returnBindings = events.bindings.filter(
        (item) =>
          item.source === ExchangeName.RETRY && item.routing_key === service,
      );
      expect(returnBindings).toHaveLength(1);
      expect(returnBindings[0].destination).toBe(eventsQueue(service));
    });
  });

  it("binds each service to exactly its subscribed event types", () => {
    Object.entries(EVENT_SUBSCRIPTIONS).forEach(([service, eventTypes]) => {
      const keys = events.bindings
        .filter(
          (item) =>
            item.source === ExchangeName.EVENTS &&
            item.destination === eventsQueue(service),
        )
        .map((item) => item.routing_key);
      expect(keys.sort()).toEqual([...eventTypes].sort());
      eventTypes.forEach((type) => expect(ROUTABLE_TYPES).toContain(type));
    });
  });

  it("only references declared exchanges and queues", () => {
    const exchanges = new Set(names(events.exchanges));
    const queues = new Set(names(events.queues));
    events.bindings.forEach((item) => {
      expect(exchanges.has(item.source)).toBe(true);
      expect(queues.has(item.destination)).toBe(true);
    });
    events.queues.forEach((queue) => {
      const target = queue.arguments["x-dead-letter-exchange"];
      if (target) {
        expect(exchanges.has(target)).toBe(true);
      }
    });
  });

  it("does not create a queue for the patient service", () => {
    expect(
      names(events.queues).some((name) => name.startsWith(ServiceName.PATIENT)),
    ).toBe(false);
  });
});

describe("topology without DLX", () => {
  it("has no DLX, no dead letter queue and no dead letter arguments on events queues", () => {
    expect(names(noDlx.exchanges)).not.toContain(ExchangeName.DLX);
    expect(names(noDlx.queues)).not.toContain(DLQ_QUEUE);
    CONSUMER_SERVICES.forEach((service) => {
      const queue = noDlx.queues.find(
        (item) => item.name === eventsQueue(service),
      );
      expect(queue.arguments).toEqual({});
    });
  });

  it("keeps the retry machinery", () => {
    expect(names(noDlx.exchanges)).toContain(ExchangeName.RETRY);
    expect(
      noDlx.queues.filter((queue) => queue.name.includes(".retry.")),
    ).toHaveLength(CONSUMER_SERVICES.length * RETRY_TIERS.length);
  });

  it("uses the retry count header name from the enums", () => {
    expect(MessageHeader.RETRY_COUNT).toBe("x-retry-count");
  });
});
