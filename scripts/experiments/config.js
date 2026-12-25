const Experiment = Object.freeze({
  E1: "e1",
  E2: "e2",
  E3: "e3",
  E4: "e4",
  E5: "e5",
});

const System = Object.freeze({ REST: "rest", RABBITMQ: "rabbitmq" });

const TopologyProfile = Object.freeze({ EVENTS: "events", NO_DLX: "no-dlx" });

const PORTS = Object.freeze({
  "patient-service": 3001,
  "appointment-service": 3002,
  "lab-service": 3003,
  "pharmacy-service": 3004,
  "billing-service": 3005,
  "notification-service": 3006,
  "saga-orchestrator": 3007,
  "dlq-manager": 3008,
});

const SERVICES = Object.freeze({
  [System.REST]: Object.keys(PORTS).slice(0, 6),
  [System.RABBITMQ]: Object.keys(PORTS),
});

const PARAMETERS = Object.freeze({
  [Experiment.E1]: {
    preSeconds: 30,
    outageSeconds: 60,
    postSeconds: 60,
    intervalMs: 1000,
    probeLimitMs: 2000,
    drainSeconds: 120,
  },
  [Experiment.E2]: {
    rates: [0, 0.1, 0.25, 0.5],
    messages: 200,
    concurrency: 10,
    drainSeconds: 240,
  },
  [Experiment.E3]: {
    ratios: [0.05, 0.2],
    profiles: [TopologyProfile.EVENTS, TopologyProfile.NO_DLX],
    messages: 500,
    concurrency: 10,
    windowSeconds: 60,
  },
  [Experiment.E4]: {
    partitions: [10, 30],
    workflows: 10,
    intervalMs: 500,
    restartSeconds: 5,
    drainSeconds: 180,
  },
  [Experiment.E5]: {
    messageRates: [1000, 5000, 10000],
    workflowRates: [10, 25, 50],
    seconds: 30,
    drainSeconds: 300,
  },
});

const QUICK = Object.freeze({
  [Experiment.E1]: {
    preSeconds: 5,
    outageSeconds: 10,
    postSeconds: 10,
    drainSeconds: 60,
  },
  [Experiment.E2]: { rates: [0, 0.25], messages: 30, drainSeconds: 90 },
  [Experiment.E3]: { ratios: [0.2], messages: 50, windowSeconds: 15 },
  [Experiment.E4]: { partitions: [10], workflows: 3, drainSeconds: 90 },
  [Experiment.E5]: {
    messageRates: [200],
    workflowRates: [5],
    seconds: 5,
    drainSeconds: 60,
  },
});

module.exports = {
  Experiment,
  System,
  TopologyProfile,
  PORTS,
  SERVICES,
  PARAMETERS,
  QUICK,
};
