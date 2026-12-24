const SYSTEM = process.argv[2] || "rest";
const EVENTUAL = SYSTEM === "rabbitmq";
const HOST = process.env.SMOKE_HOST || "http://localhost";
const PORTS = {
  patient: 3001,
  appointment: 3002,
  lab: 3003,
  pharmacy: 3004,
  billing: 3005,
  notification: 3006,
};
const RANDOM_UUID = "00000000-0000-4000-8000-000000000000";
const EVENTUAL_TIMEOUT_MS = 30000;
const POLL_MS = 250;
const WAIT_SECONDS = Number(process.env.SMOKE_WAIT_SECONDS || 120);
const WAIT_POLL_MS = 2000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const call = async (service, path, { method = "GET", body } = {}) => {
  let response;
  try {
    response = await fetch(`${HOST}:${PORTS[service]}${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    return {
      status: 0,
      json: null,
      text: `unreachable (${err.cause?.code || err.message})`,
    };
  }
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch (err) {
    json = null;
  }
  return { status: response.status, json, text };
};

let passed = 0;
const failures = [];

const check = (name, condition, detail = "") => {
  if (condition) {
    passed += 1;
    console.log(`  ok   ${name}`);
  } else {
    failures.push(name);
    console.log(`  FAIL ${name} ${detail}`);
  }
};

const expectStatus = (name, response, status) =>
  check(
    name,
    response.status === status,
    `(expected ${status}, got ${response.status}: ${response.text.slice(0, 200)})`,
  );

const eventually = async (action, status, timeoutMs = EVENTUAL_TIMEOUT_MS) => {
  const deadline = Date.now() + timeoutMs;
  let last = await action();
  while (last.status !== status && Date.now() < deadline) {
    await sleep(POLL_MS);
    last = await action();
  }
  return last;
};

const settle = (name, action, status) =>
  EVENTUAL
    ? eventually(action, status).then((response) => {
        expectStatus(name, response, status);
        return response;
      })
    : action().then((response) => {
        expectStatus(name, response, status);
        return response;
      });

const section = (title) => console.log(`\n${title}`);

const isUp = (response) =>
  response.status === 200 && response.json?.status === "UP";

const waitForServices = async () => {
  const deadline = Date.now() + WAIT_SECONDS * 1000;
  let pending = Object.keys(PORTS);
  let announced = false;
  while (pending.length > 0 && Date.now() < deadline) {
    const results = await Promise.all(
      pending.map(async (service) => ({
        service,
        response: await call(service, "/health"),
      })),
    );
    pending = results
      .filter(({ response }) => !isUp(response))
      .map(({ service }) => service);
    if (pending.length > 0) {
      if (!announced) {
        console.log(
          `Waiting up to ${WAIT_SECONDS}s for: ${pending.join(", ")}`,
        );
        announced = true;
      }
      await sleep(WAIT_POLL_MS);
    }
  }
};

const waitForReplication = async (patientId) => {
  if (!EVENTUAL) {
    return;
  }
  for (const [service, path] of [
    ["appointment", "/appointments/patient"],
    ["lab", "/lab-orders/patient"],
    ["pharmacy", "/prescriptions/patient"],
    ["billing", "/billing/patient"],
    ["notification", "/notifications/patient"],
  ]) {
    const response = await eventually(
      () => call(service, `${path}/${patientId}`),
      200,
    );
    check(
      `patient replicated to ${service}`,
      response.status === 200,
      response.text.slice(0, 120),
    );
  }
};

const run = async () => {
  console.log(`Smoke test against the ${SYSTEM} system`);
  await waitForServices();
  const stamp = Date.now();
  const futureDate = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
  let patientId = null;
  const extraPatients = [];

  try {
    section("Health");
    const unhealthy = [];
    for (const service of Object.keys(PORTS)) {
      const response = await call(service, "/health");
      const up = isUp(response);
      check(`${service} is UP`, up, response.text);
      if (!up) {
        unhealthy.push(service);
      }
    }
    if (unhealthy.length > 0) {
      console.log(
        `\nStart the ${SYSTEM} stack first. Not healthy: ${unhealthy.join(", ")}`,
      );
      process.exit(1);
    }

    section("Patients");
    const list = await call("patient", "/patients?limit=2");
    expectStatus("list patients", list, 200);
    check(
      "list returns a page of patients",
      Array.isArray(list.json?.data) && list.json.limit === 2,
    );
    expectStatus(
      "limit 0 is rejected",
      await call("patient", "/patients?limit=0"),
      400,
    );

    const patientBody = {
      firstName: "Smoke",
      lastName: "Test",
      email: `smoke.${stamp}@example.test`,
      phoneNumber: "+15559990000",
      dateOfBirth: "1990-05-05",
      gender: "F",
    };
    const created = await call("patient", "/patients", {
      method: "POST",
      body: patientBody,
    });
    expectStatus("create patient", created, 201);
    patientId = created.json?.id;
    check("created patient has an id", Boolean(patientId));
    expectStatus(
      "duplicate email conflicts",
      await call("patient", "/patients", { method: "POST", body: patientBody }),
      409,
    );
    expectStatus(
      "invalid email is rejected",
      await call("patient", "/patients", {
        method: "POST",
        body: { ...patientBody, email: "bad" },
      }),
      400,
    );
    expectStatus(
      "missing field is rejected",
      await call("patient", "/patients", {
        method: "POST",
        body: { firstName: "x" },
      }),
      400,
    );
    expectStatus(
      "get patient",
      await call("patient", `/patients/${patientId}`),
      200,
    );
    expectStatus(
      "invalid id is rejected",
      await call("patient", "/patients/123"),
      400,
    );
    expectStatus(
      "unknown patient is 404",
      await call("patient", `/patients/${RANDOM_UUID}`),
      404,
    );
    const updated = await call("patient", `/patients/${patientId}`, {
      method: "PUT",
      body: { city: "Boston" },
    });
    expectStatus("update patient", updated, 200);
    check("update persisted", updated.json?.city === "Boston");
    expectStatus(
      "empty update is rejected",
      await call("patient", `/patients/${patientId}`, {
        method: "PUT",
        body: {},
      }),
      400,
    );
    expectStatus(
      "invalid gender is rejected",
      await call("patient", `/patients/${patientId}`, {
        method: "PUT",
        body: { gender: "X" },
      }),
      400,
    );

    if (EVENTUAL) {
      section("Replication");
      await waitForReplication(patientId);
    }

    section("Appointments");
    const appointmentBody = {
      patientId,
      providerName: "Dr. Smoke",
      appointmentType: "Checkup",
      appointmentDate: futureDate,
      durationMinutes: 30,
      location: "Room 1",
    };
    const appointment = await call("appointment", "/appointments", {
      method: "POST",
      body: appointmentBody,
    });
    expectStatus("create appointment", appointment, 201);
    const appointmentId = appointment.json?.id;
    expectStatus(
      "unknown patient is 404",
      await call("appointment", "/appointments", {
        method: "POST",
        body: { ...appointmentBody, patientId: RANDOM_UUID },
      }),
      404,
    );
    expectStatus(
      "invalid date is rejected",
      await call("appointment", "/appointments", {
        method: "POST",
        body: { ...appointmentBody, appointmentDate: "nope" },
      }),
      400,
    );
    const appointments = await call(
      "appointment",
      `/appointments/patient/${patientId}`,
    );
    check(
      "list includes the appointment",
      appointments.json?.some((row) => row.id === appointmentId),
    );
    const confirmed = await call(
      "appointment",
      `/appointments/${appointmentId}/status`,
      { method: "PUT", body: { status: "CONFIRMED" } },
    );
    check(
      "confirm appointment",
      confirmed.status === 200 && confirmed.json?.status === "CONFIRMED",
    );
    expectStatus(
      "backward transition conflicts",
      await call("appointment", `/appointments/${appointmentId}/status`, {
        method: "PUT",
        body: { status: "SCHEDULED" },
      }),
      409,
    );
    expectStatus(
      "unknown status is rejected",
      await call("appointment", `/appointments/${appointmentId}/status`, {
        method: "PUT",
        body: { status: "DONE" },
      }),
      400,
    );
    const cancelled = await call(
      "appointment",
      `/appointments/${appointmentId}`,
      { method: "DELETE" },
    );
    check(
      "cancel appointment",
      cancelled.status === 200 && cancelled.json?.status === "CANCELLED",
    );
    expectStatus(
      "cancel is idempotent",
      await call("appointment", `/appointments/${appointmentId}`, {
        method: "DELETE",
      }),
      200,
    );
    expectStatus(
      "unknown appointment is 404",
      await call("appointment", `/appointments/${RANDOM_UUID}`, {
        method: "DELETE",
      }),
      404,
    );

    section("Lab orders");
    const lab = await call("lab", "/lab-orders", {
      method: "POST",
      body: {
        patientId,
        testName: "Complete Blood Count",
        specimenType: "Blood",
      },
    });
    expectStatus("create lab order", lab, 201);
    const labId = lab.json?.id;
    expectStatus(
      "skipping a step conflicts",
      await call("lab", `/lab-orders/${labId}`, {
        method: "PUT",
        body: { status: "COMPLETED" },
      }),
      409,
    );
    for (const status of ["SAMPLE_COLLECTED", "IN_PROGRESS"]) {
      expectStatus(
        `move to ${status}`,
        await call("lab", `/lab-orders/${labId}`, {
          method: "PUT",
          body: { status },
        }),
        200,
      );
    }
    const completed = await call("lab", `/lab-orders/${labId}`, {
      method: "PUT",
      body: { status: "COMPLETED", results: "Normal" },
    });
    check(
      "complete with results",
      completed.status === 200 && completed.json?.results === "Normal",
    );
    expectStatus(
      "list lab orders",
      await call("lab", `/lab-orders/patient/${patientId}`),
      200,
    );

    section("Pharmacy");
    const rx = await call("pharmacy", "/prescriptions", {
      method: "POST",
      body: {
        patientId,
        medicationName: "Amoxicillin",
        dosage: "500 MG",
        frequency: "Twice daily",
        quantity: 20,
      },
    });
    expectStatus("create prescription", rx, 201);
    check("start date defaults", Boolean(rx.json?.start_date));
    expectStatus(
      "zero quantity is rejected",
      await call("pharmacy", "/prescriptions", {
        method: "POST",
        body: {
          patientId,
          medicationName: "x",
          dosage: "x",
          frequency: "x",
          quantity: 0,
        },
      }),
      400,
    );
    const dispensed = await call(
      "pharmacy",
      `/prescriptions/${rx.json?.id}/dispense`,
      { method: "PUT" },
    );
    check(
      "dispense prescription",
      dispensed.status === 200 && dispensed.json?.status === "FULFILLED",
    );
    expectStatus(
      "list prescriptions",
      await call("pharmacy", `/prescriptions/patient/${patientId}`),
      200,
    );

    section("Billing");
    const bill = await call("billing", "/billing", {
      method: "POST",
      body: {
        patientId,
        serviceDate: "2026-12-01",
        serviceDescription: "Consultation",
        providerName: "Dr. Smoke",
        amountCharged: 150.5,
      },
    });
    expectStatus("create billing record", bill, 201);
    expectStatus(
      "negative amount is rejected",
      await call("billing", "/billing", {
        method: "POST",
        body: { patientId, serviceDate: "2026-12-01", amountCharged: -1 },
      }),
      400,
    );
    expectStatus(
      "invalid payment method is rejected",
      await call("billing", `/billing/${bill.json?.id}`, {
        method: "PUT",
        body: { status: "PAID", paymentMethod: "BITCOIN" },
      }),
      400,
    );
    const paid = await call("billing", `/billing/${bill.json?.id}`, {
      method: "PUT",
      body: { status: "PAID", paymentMethod: "INSURANCE" },
    });
    check(
      "mark as paid",
      paid.status === 200 &&
        paid.json?.status === "PAID" &&
        Boolean(paid.json?.payment_date),
    );
    expectStatus(
      "paid cannot go back",
      await call("billing", `/billing/${bill.json?.id}`, {
        method: "PUT",
        body: { status: "PENDING" },
      }),
      409,
    );
    expectStatus(
      "list billing",
      await call("billing", `/billing/patient/${patientId}`),
      200,
    );

    section("Billing hold");
    const eligibleBefore = await call(
      "billing",
      `/billing/eligibility/${patientId}`,
    );
    check(
      "patient is eligible",
      eligibleBefore.status === 200 && eligibleBefore.json?.eligible === true,
      eligibleBefore.text,
    );
    const disputed = await call("billing", "/billing", {
      method: "POST",
      body: { patientId, serviceDate: "2026-12-02", amountCharged: 99 },
    });
    expectStatus("create a second billing record", disputed, 201);
    for (const status of ["SUBMITTED", "REJECTED"]) {
      expectStatus(
        `move billing to ${status}`,
        await call("billing", `/billing/${disputed.json?.id}`, {
          method: "PUT",
          body: { status },
        }),
        200,
      );
    }
    const eligibleDuring = await call(
      "billing",
      `/billing/eligibility/${patientId}`,
    );
    check(
      "rejected claim makes the patient ineligible",
      eligibleDuring.json?.eligible === false,
      eligibleDuring.text,
    );
    await settle(
      "appointment blocked by the hold",
      () =>
        call("appointment", "/appointments", {
          method: "POST",
          body: appointmentBody,
        }),
      409,
    );
    await settle(
      "lab order blocked by the hold",
      () =>
        call("lab", "/lab-orders", {
          method: "POST",
          body: { patientId, testName: "Glucose" },
        }),
      409,
    );
    for (const status of ["APPEALED", "APPROVED"]) {
      expectStatus(
        `move billing to ${status}`,
        await call("billing", `/billing/${disputed.json?.id}`, {
          method: "PUT",
          body: { status },
        }),
        200,
      );
    }
    await settle(
      "appointment allowed after the hold is released",
      () =>
        call("appointment", "/appointments", {
          method: "POST",
          body: appointmentBody,
        }),
      201,
    );
    await settle(
      "lab order allowed after the hold is released",
      () =>
        call("lab", "/lab-orders", {
          method: "POST",
          body: { patientId, testName: "Glucose" },
        }),
      201,
    );

    section("Notifications");
    const notification = await call("notification", "/notifications", {
      method: "POST",
      body: {
        patientId,
        type: "SYSTEM_ALERT",
        subject: "Hello",
        message: "Smoke test",
      },
    });
    expectStatus("send notification", notification, 201);
    expectStatus(
      "unknown type is rejected",
      await call("notification", "/notifications", {
        method: "POST",
        body: { patientId, type: "SPAM", message: "x" },
      }),
      400,
    );
    const notifications = await call(
      "notification",
      `/notifications/patient/${patientId}`,
    );
    check(
      "list notifications",
      notifications.status === 200 && notifications.json?.data?.length >= 1,
    );
    const read = await call(
      "notification",
      `/notifications/${notification.json?.id}/read`,
      { method: "PUT" },
    );
    check("mark as read", read.status === 200 && Boolean(read.json?.read_at));

    if (EVENTUAL) {
      section("Event driven notifications");
      const generated = await eventually(async () => {
        const response = await call(
          "notification",
          `/notifications/patient/${patientId}?limit=100`,
        );
        const found = response.json?.data?.some(
          (row) => row.type === "APPOINTMENT_SCHEDULED",
        );
        return { ...response, status: found ? 200 : 202 };
      }, 200);
      check(
        "appointment event created a notification",
        generated.status === 200,
      );
    } else {
      section("Synchronous workflow");
      const workflow = await call("appointment", "/workflows/patient-care", {
        method: "POST",
        body: {
          patientId,
          appointment: {
            providerName: "Dr. Flow",
            appointmentType: "Follow-up",
            appointmentDate: futureDate,
            durationMinutes: 20,
          },
          labOrder: { testName: "Full blood count" },
          prescription: {
            medicationName: "Ibuprofen",
            dosage: "200 MG",
            frequency: "As needed",
            quantity: 10,
          },
          billing: { amountCharged: 80 },
        },
      });
      expectStatus("run patient care workflow", workflow, 201);
      check(
        "all five steps completed",
        JSON.stringify(workflow.json?.completedSteps) ===
          JSON.stringify([
            "APPOINTMENT",
            "LAB",
            "PRESCRIPTION",
            "BILLING",
            "NOTIFICATION",
          ]),
        workflow.text.slice(0, 200),
      );
      expectStatus(
        "workflow validates input",
        await call("appointment", "/workflows/patient-care", {
          method: "POST",
          body: { patientId },
        }),
        400,
      );
      expectStatus(
        "workflow rejects unknown patient",
        await call("appointment", "/workflows/patient-care", {
          method: "POST",
          body: {
            patientId: RANDOM_UUID,
            appointment: {},
            labOrder: {},
            prescription: {},
            billing: {},
          },
        }),
        404,
      );
    }

    section("Failure injection and metrics");
    const rate = await call("appointment", "/admin/failure-injection");
    check("injection starts at 0", rate.json?.rate === 0, rate.text);
    expectStatus(
      "invalid rate is rejected",
      await call("appointment", "/admin/failure-injection", {
        method: "PUT",
        body: { rate: 2 },
      }),
      400,
    );
    if (EVENTUAL) {
      try {
        await call("appointment", "/admin/failure-injection", {
          method: "PUT",
          body: { rate: 1 },
        });
        expectStatus(
          "HTTP requests are not injected in this system",
          await call("appointment", `/appointments/patient/${patientId}`),
          200,
        );
        const second = await call("patient", "/patients", {
          method: "POST",
          body: { ...patientBody, email: `smoke2.${stamp}@example.test` },
        });
        expectStatus("create a second patient", second, 201);
        extraPatients.push(second.json?.id);
        await sleep(2500);
        const blocked = await call(
          "appointment",
          `/appointments/patient/${second.json?.id}`,
        );
        check(
          "consumer failures delay replication",
          blocked.status === 404,
          blocked.text.slice(0, 120),
        );
      } finally {
        await call("appointment", "/admin/failure-injection", {
          method: "PUT",
          body: { rate: 0 },
        });
      }
      const recovered = await eventually(
        () => call("appointment", `/appointments/patient/${extraPatients[0]}`),
        200,
        60000,
      );
      check(
        "retries deliver the event once failures stop",
        recovered.status === 200,
        recovered.text.slice(0, 120),
      );
      const consumerMetrics = await call("appointment", "/metrics");
      check(
        "metrics record retries and successes",
        consumerMetrics.text.includes(
          'messages_processed_total{queue="appointment-service.events",outcome="retry"',
        ) && consumerMetrics.text.includes('outcome="success"'),
      );
      check(
        "metrics expose the outbox",
        consumerMetrics.text.includes("outbox_pending_events"),
      );
    } else {
      try {
        await call("patient", "/admin/failure-injection", {
          method: "PUT",
          body: { rate: 1 },
        });
        const failed = await call("patient", "/patients?limit=1");
        check(
          "requests fail while injecting",
          failed.status === 500 &&
            failed.json?.error?.code === "INJECTED_FAILURE",
          failed.text,
        );
        expectStatus(
          "health is not affected",
          await call("patient", "/health"),
          200,
        );
      } finally {
        await call("patient", "/admin/failure-injection", {
          method: "PUT",
          body: { rate: 0 },
        });
      }
      expectStatus(
        "requests recover",
        await call("patient", "/patients?limit=1"),
        200,
      );
      const metrics = await call("patient", "/metrics");
      check(
        "metrics expose request durations",
        metrics.text.includes("http_request_duration_seconds") &&
          metrics.text.includes("injected_failures_total"),
      );
    }
  } finally {
    section("Cleanup");
    for (const id of [patientId, ...extraPatients].filter(Boolean)) {
      expectStatus(
        "delete patient",
        await call("patient", `/patients/${id}`, { method: "DELETE" }),
        200,
      );
    }
  }

  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length > 0) {
    console.log(`Failed: ${failures.join("; ")}`);
    process.exit(1);
  }
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
