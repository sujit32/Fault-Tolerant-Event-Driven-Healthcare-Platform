const {
  AppointmentStatus,
  BillingStatus,
  LabOrderStatus,
  PrescriptionStatus,
} = require("../constants/enums");
const {
  AppointmentTransitions,
  BillingTransitions,
  LabOrderTransitions,
  PrescriptionTransitions,
} = require("../domain/transitions");

const cases = [
  ["appointment", AppointmentTransitions, AppointmentStatus],
  ["lab order", LabOrderTransitions, LabOrderStatus],
  ["prescription", PrescriptionTransitions, PrescriptionStatus],
  ["billing", BillingTransitions, BillingStatus],
];

describe.each(cases)("%s transitions", (name, transitions, statuses) => {
  const values = Object.values(statuses);

  it("defines every status exactly once", () => {
    expect(Object.keys(transitions).sort()).toEqual([...values].sort());
  });

  it("only targets known statuses and never itself", () => {
    Object.entries(transitions).forEach(([from, targets]) => {
      targets.forEach((target) => {
        expect(values).toContain(target);
        expect(target).not.toBe(from);
      });
    });
  });

  it("can reach every non-initial status", () => {
    const reachable = new Set(Object.values(transitions).flat());
    const unreachable = values.filter((status) => !reachable.has(status));
    expect(unreachable.length).toBeLessThanOrEqual(1);
  });
});
