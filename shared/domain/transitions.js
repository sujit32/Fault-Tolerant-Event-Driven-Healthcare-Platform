const {
  AppointmentStatus,
  BillingStatus,
  LabOrderStatus,
  PrescriptionStatus,
} = require("../constants/enums");

const AppointmentTransitions = Object.freeze({
  [AppointmentStatus.SCHEDULED]: [
    AppointmentStatus.CONFIRMED,
    AppointmentStatus.CANCELLED,
    AppointmentStatus.NO_SHOW,
  ],
  [AppointmentStatus.CONFIRMED]: [
    AppointmentStatus.IN_PROGRESS,
    AppointmentStatus.CANCELLED,
    AppointmentStatus.NO_SHOW,
  ],
  [AppointmentStatus.IN_PROGRESS]: [
    AppointmentStatus.COMPLETED,
    AppointmentStatus.CANCELLED,
  ],
  [AppointmentStatus.COMPLETED]: [],
  [AppointmentStatus.CANCELLED]: [],
  [AppointmentStatus.NO_SHOW]: [],
});

const LabOrderTransitions = Object.freeze({
  [LabOrderStatus.ORDERED]: [
    LabOrderStatus.SAMPLE_COLLECTED,
    LabOrderStatus.CANCELLED,
  ],
  [LabOrderStatus.SAMPLE_COLLECTED]: [
    LabOrderStatus.IN_PROGRESS,
    LabOrderStatus.CANCELLED,
  ],
  [LabOrderStatus.IN_PROGRESS]: [
    LabOrderStatus.COMPLETED,
    LabOrderStatus.CANCELLED,
  ],
  [LabOrderStatus.COMPLETED]: [LabOrderStatus.REVIEWED],
  [LabOrderStatus.REVIEWED]: [],
  [LabOrderStatus.CANCELLED]: [],
});

const PrescriptionTransitions = Object.freeze({
  [PrescriptionStatus.ACTIVE]: [
    PrescriptionStatus.FULFILLED,
    PrescriptionStatus.REFILL_REQUESTED,
    PrescriptionStatus.EXPIRED,
    PrescriptionStatus.CANCELLED,
  ],
  [PrescriptionStatus.REFILL_REQUESTED]: [
    PrescriptionStatus.FULFILLED,
    PrescriptionStatus.EXPIRED,
    PrescriptionStatus.CANCELLED,
  ],
  [PrescriptionStatus.FULFILLED]: [
    PrescriptionStatus.REFILL_REQUESTED,
    PrescriptionStatus.EXPIRED,
  ],
  [PrescriptionStatus.EXPIRED]: [],
  [PrescriptionStatus.CANCELLED]: [],
});

const BillingTransitions = Object.freeze({
  [BillingStatus.PENDING]: [
    BillingStatus.SUBMITTED,
    BillingStatus.PAID,
    BillingStatus.CANCELLED,
  ],
  [BillingStatus.SUBMITTED]: [
    BillingStatus.APPROVED,
    BillingStatus.REJECTED,
    BillingStatus.CANCELLED,
  ],
  [BillingStatus.APPROVED]: [BillingStatus.PAID, BillingStatus.CANCELLED],
  [BillingStatus.REJECTED]: [BillingStatus.APPEALED],
  [BillingStatus.APPEALED]: [BillingStatus.APPROVED, BillingStatus.REJECTED],
  [BillingStatus.PAID]: [],
  [BillingStatus.CANCELLED]: [],
});

module.exports = {
  AppointmentTransitions,
  LabOrderTransitions,
  PrescriptionTransitions,
  BillingTransitions,
};
