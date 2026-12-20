jest.mock("../domain/replica/replica.repository");

const repository = require("../domain/replica/replica.repository");
const {
  patientEventHandlers,
  billingHoldHandlers,
} = require("../domain/replica/replica-handlers");
const { EventType } = require("../constants/enums");

const PATIENT_ID = "123e4567-e89b-12d3-a456-426614174000";
const client = { query: jest.fn() };

beforeEach(() => jest.clearAllMocks());

describe("replica lookups", () => {
  const load = (env = {}) => {
    let lookups;
    jest.isolateModules(() => {
      Object.assign(process.env, env);
      lookups = require("../domain/replica/replica-lookups");
    });
    return lookups;
  };

  afterEach(() => {
    delete process.env.BILLING_CHECK_ENABLED;
  });

  it("returns the patient when the replica exists", async () => {
    const lookups = load();
    const replicaRepository = require("../domain/replica/replica.repository");
    replicaRepository.findPatient.mockResolvedValue({ id: PATIENT_ID });
    await expect(lookups.ensurePatientExists(PATIENT_ID)).resolves.toEqual({
      id: PATIENT_ID,
    });
  });

  it("rejects an unknown patient with 404", async () => {
    const lookups = load();
    require("../domain/replica/replica.repository").findPatient.mockResolvedValue(
      null,
    );
    await expect(lookups.ensurePatientExists(PATIENT_ID)).rejects.toMatchObject(
      { statusCode: 404 },
    );
  });

  it("rejects a patient with an active billing hold with 409", async () => {
    const lookups = load();
    require("../domain/replica/replica.repository").hasActiveBillingHold.mockResolvedValue(
      true,
    );
    await expect(
      lookups.ensureBillingEligible(PATIENT_ID),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("skips the hold check when the feature flag is off", async () => {
    const lookups = load({ BILLING_CHECK_ENABLED: "false" });
    const replicaRepository = require("../domain/replica/replica.repository");
    replicaRepository.hasActiveBillingHold.mockResolvedValue(true);
    await expect(
      lookups.ensureBillingEligible(PATIENT_ID),
    ).resolves.toBeUndefined();
    expect(replicaRepository.hasActiveBillingHold).not.toHaveBeenCalled();
  });
});

describe("replica handlers", () => {
  it("maps a patient event payload to a replica upsert", async () => {
    const event = {
      eventType: EventType.PATIENT_CREATED,
      timestamp: "2026-12-19T10:00:00.000Z",
      payload: {
        id: PATIENT_ID,
        first_name: "A",
        last_name: "B",
        email: "a@b.co",
        phone_number: "+15550001111",
        status: "ACTIVE",
      },
    };
    await patientEventHandlers[EventType.PATIENT_CREATED](event, { client });
    expect(repository.upsertPatient.mock.calls[0][0]).toEqual({
      id: PATIENT_ID,
      firstName: "A",
      lastName: "B",
      email: "a@b.co",
      phoneNumber: "+15550001111",
      status: "ACTIVE",
      updatedAt: "2026-12-19T10:00:00.000Z",
    });
  });

  it("sets and releases the billing hold from the event type", async () => {
    const base = {
      timestamp: "2026-12-19T10:00:00.000Z",
      payload: { patient_id: PATIENT_ID },
    };
    await billingHoldHandlers[EventType.BILLING_HOLD_PLACED](
      { ...base, eventType: EventType.BILLING_HOLD_PLACED },
      { client },
    );
    await billingHoldHandlers[EventType.BILLING_HOLD_RELEASED](
      { ...base, eventType: EventType.BILLING_HOLD_RELEASED },
      { client },
    );
    expect(repository.setBillingHold.mock.calls[0].slice(0, 3)).toEqual([
      PATIENT_ID,
      true,
      base.timestamp,
    ]);
    expect(repository.setBillingHold.mock.calls[1].slice(0, 3)).toEqual([
      PATIENT_ID,
      false,
      base.timestamp,
    ]);
  });
});
