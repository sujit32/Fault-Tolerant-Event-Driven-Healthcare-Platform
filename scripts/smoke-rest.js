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

const call = async (service, path, { method = "GET", body } = {}) => {
  const response = await fetch(`${HOST}:${PORTS[service]}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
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

const section = (title) => console.log(`\n${title}`);

const run = async () => {
  const stamp = Date.now();
  const futureDate = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
  let patientId = null;

  try {
    section("Health");
    for (const service of Object.keys(PORTS)) {
      const response = await call(service, "/health");
      check(
        `${service} is UP`,
        response.status === 200 && response.json?.status === "UP",
        response.text,
      );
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
      "all four steps completed",
      JSON.stringify(workflow.json?.completedSteps) ===
        JSON.stringify([
          "APPOINTMENT",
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
          prescription: {},
          billing: {},
        },
      }),
      404,
    );

    section("Failure injection and metrics");
    const rate = await call("patient", "/admin/failure-injection");
    check("injection starts at 0", rate.json?.rate === 0, rate.text);
    expectStatus(
      "invalid rate is rejected",
      await call("patient", "/admin/failure-injection", {
        method: "PUT",
        body: { rate: 2 },
      }),
      400,
    );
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
  } finally {
    if (patientId) {
      section("Cleanup");
      expectStatus(
        "delete patient",
        await call("patient", `/patients/${patientId}`, { method: "DELETE" }),
        200,
      );
      expectStatus(
        "deleted patient is gone",
        await call("patient", `/patients/${patientId}`),
        404,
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
