jest.mock("../domain/patient/patient.repository");
jest.mock("../domain/appointment/appointment.repository");
jest.mock("../domain/lab/lab.repository");
jest.mock("../domain/pharmacy/pharmacy.repository");
jest.mock("../domain/billing/billing.repository");
jest.mock("../domain/notification/notification.repository");

const patientRepository = require("../domain/patient/patient.repository");
const appointmentRepository = require("../domain/appointment/appointment.repository");
const billingRepository = require("../domain/billing/billing.repository");
const pharmacyRepository = require("../domain/pharmacy/pharmacy.repository");
const { createPatientService } = require("../domain/patient/patient.service");
const {
  createAppointmentService,
} = require("../domain/appointment/appointment.service");
const { createLabService } = require("../domain/lab/lab.service");
const {
  createPharmacyService,
} = require("../domain/pharmacy/pharmacy.service");
const { createBillingService } = require("../domain/billing/billing.service");
const {
  createNotificationService,
} = require("../domain/notification/notification.service");

const PATIENT_ID = "123e4567-e89b-12d3-a456-426614174000";
const ensurePatient = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  ensurePatient.mockResolvedValue({});
});

describe("patient service", () => {
  const service = createPatientService();
  const valid = {
    firstName: "A",
    lastName: "B",
    email: "a@b.co",
    phoneNumber: "+15550001111",
    dateOfBirth: "1990-01-01",
  };

  it("creates a valid patient", async () => {
    patientRepository.create.mockResolvedValue({ id: PATIENT_ID });
    await expect(service.create(valid)).resolves.toEqual({ id: PATIENT_ID });
  });

  it.each([
    [{ ...valid, email: "bad" }],
    [{ ...valid, firstName: undefined }],
    [{ ...valid, gender: "X" }],
    [{ ...valid, state: "Massachusetts" }],
    [{ ...valid, dateOfBirth: "2999-01-01" }],
    [{ ...valid, dateOfBirth: "not a date" }],
  ])("rejects invalid input %#", async (data) => {
    await expect(service.create(data)).rejects.toMatchObject({
      statusCode: 400,
    });
    expect(patientRepository.create).not.toHaveBeenCalled();
  });

  it("rejects an invalid id and paginates", async () => {
    await expect(service.getById("1")).rejects.toMatchObject({
      statusCode: 400,
    });
    patientRepository.findAll.mockResolvedValue([]);
    await expect(service.getAll({ page: "2", limit: "5" })).resolves.toEqual({
      data: [],
      page: 2,
      limit: 5,
    });
    expect(patientRepository.findAll).toHaveBeenCalledWith({
      page: 2,
      limit: 5,
      offset: 5,
    });
  });
});

describe("appointment service", () => {
  const service = createAppointmentService({ ensurePatient });
  const valid = {
    patientId: PATIENT_ID,
    providerName: "Dr. A",
    appointmentType: "Checkup",
    appointmentDate: "2027-01-01T10:00:00Z",
  };

  it("checks the patient before creating", async () => {
    appointmentRepository.create.mockResolvedValue({ id: "x" });
    await service.create(valid);
    expect(ensurePatient).toHaveBeenCalledWith(PATIENT_ID);
    expect(appointmentRepository.create).toHaveBeenCalled();
  });

  it("does not create when the patient lookup fails", async () => {
    ensurePatient.mockRejectedValue(new Error("down"));
    await expect(service.create(valid)).rejects.toThrow("down");
    expect(appointmentRepository.create).not.toHaveBeenCalled();
  });

  it("validates input before calling the patient lookup", async () => {
    await expect(
      service.create({ ...valid, appointmentDate: "nope" }),
    ).rejects.toMatchObject({ statusCode: 400 });
    await expect(
      service.create({ ...valid, durationMinutes: 0 }),
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(ensurePatient).not.toHaveBeenCalled();
  });

  it("rejects an unknown status", async () => {
    await expect(
      service.updateStatus(PATIENT_ID, "DONE"),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("checks billing eligibility after the patient and before creating", async () => {
    const ensureBillingEligible = jest.fn().mockResolvedValue();
    const guarded = createAppointmentService({
      ensurePatient,
      ensureBillingEligible,
    });
    appointmentRepository.create.mockResolvedValue({ id: "x" });
    await guarded.create(valid);
    expect(ensureBillingEligible).toHaveBeenCalledWith(PATIENT_ID);
    expect(ensurePatient.mock.invocationCallOrder[0]).toBeLessThan(
      ensureBillingEligible.mock.invocationCallOrder[0],
    );
  });

  it("does not create when the patient has a billing hold", async () => {
    const guarded = createAppointmentService({
      ensurePatient,
      ensureBillingEligible: jest
        .fn()
        .mockRejectedValue(
          Object.assign(new Error("hold"), { statusCode: 409 }),
        ),
    });
    await expect(guarded.create(valid)).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(appointmentRepository.create).not.toHaveBeenCalled();
  });
});

describe("lab, pharmacy and billing services", () => {
  it("blocks lab orders for a patient with a billing hold", async () => {
    const labRepository = require("../domain/lab/lab.repository");
    const lab = createLabService({
      ensurePatient,
      ensureBillingEligible: jest
        .fn()
        .mockRejectedValue(
          Object.assign(new Error("hold"), { statusCode: 409 }),
        ),
    });
    await expect(
      lab.create({ patientId: PATIENT_ID, testName: "Glucose" }),
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(labRepository.create).not.toHaveBeenCalled();
  });

  it("validates lab orders", async () => {
    const lab = createLabService({ ensurePatient });
    await expect(lab.create({ patientId: PATIENT_ID })).rejects.toMatchObject({
      field: "testName",
    });
    await expect(
      lab.updateStatus(PATIENT_ID, { status: "NOPE" }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("defaults the prescription start date to today", async () => {
    const pharmacy = createPharmacyService({ ensurePatient });
    pharmacyRepository.create.mockResolvedValue({});
    await pharmacy.create({
      patientId: PATIENT_ID,
      medicationName: "M",
      dosage: "10 MG",
      frequency: "Daily",
      quantity: 2,
    });
    const saved = pharmacyRepository.create.mock.calls[0][0];
    expect(saved.startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await expect(
      pharmacy.create({
        patientId: PATIENT_ID,
        medicationName: "M",
        dosage: "d",
        frequency: "f",
        quantity: 0,
      }),
    ).rejects.toMatchObject({ field: "quantity" });
  });

  it("validates billing and fills the payment date when paid", async () => {
    const billing = createBillingService({ ensurePatient });
    await expect(
      billing.create({
        patientId: PATIENT_ID,
        serviceDate: "2026-01-01",
        amountCharged: -5,
      }),
    ).rejects.toMatchObject({ field: "amountCharged" });
    billingRepository.updateStatus.mockResolvedValue({});
    await billing.updateStatus(PATIENT_ID, {
      status: "PAID",
      paymentMethod: "INSURANCE",
    });
    expect(
      billingRepository.updateStatus.mock.calls[0][1].paymentDate,
    ).toBeTruthy();
    await expect(
      billing.updateStatus(PATIENT_ID, {
        status: "PAID",
        paymentMethod: "BITCOIN",
      }),
    ).rejects.toMatchObject({ field: "paymentMethod" });
  });
});

describe("notification service", () => {
  const service = createNotificationService({ ensurePatient });

  it("rejects an unknown type", async () => {
    await expect(
      service.send({ patientId: PATIENT_ID, type: "SPAM", message: "hi" }),
    ).rejects.toMatchObject({ field: "type" });
    expect(ensurePatient).not.toHaveBeenCalled();
  });
});
