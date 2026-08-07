import http from "k6/http";

export const BASE_URL_REST = "http://api-gateway:8000";
export const BASE_URL_RABBITMQ = "http://api-gateway:8000";

export function createPatient() {
  const payload = {
    firstName: `John${Date.now()}`,
    lastName: `Doe`,
    email: `patient${Date.now()}@test.com`,
    phoneNumber: `+1-555-${String(Math.floor(Math.random() * 10000)).padStart(4, "0")}`,
    dateOfBirth: "1990-01-15",
    gender: "M",
  };

  const response = http.post(
    `${BASE_URL_REST}/patients`,
    JSON.stringify(payload),
    {
      headers: { "Content-Type": "application/json" },
    },
  );

  return response.json();
}

export function createAppointment(patientId) {
  const appointmentDate = new Date();
  appointmentDate.setDate(appointmentDate.getDate() + 7);

  const payload = {
    patientId,
    providerName: "Dr. Smith",
    appointmentType: "General Checkup",
    appointmentDate: appointmentDate.toISOString(),
    durationMinutes: 30,
    location: "Room 101",
  };

  return http.post(`${BASE_URL_REST}/appointments`, JSON.stringify(payload), {
    headers: { "Content-Type": "application/json" },
  });
}

export function createLabOrder(patientId) {
  const payload = {
    patientId,
    testName: "Complete Blood Count",
    specimenType: "Blood",
    testDescription: "Standard CBC test",
  };

  return http.post(`${BASE_URL_REST}/lab-orders`, JSON.stringify(payload), {
    headers: { "Content-Type": "application/json" },
  });
}

export function createPrescription(patientId) {
  const payload = {
    patientId,
    medicationName: "Ibuprofen",
    dosage: "400mg",
    frequency: "Every 6 hours",
    quantity: 30,
    daysSupply: 10,
    startDate: new Date().toISOString().split("T")[0],
    prescriberName: "Dr. Johnson",
  };

  return http.post(`${BASE_URL_REST}/prescriptions`, JSON.stringify(payload), {
    headers: { "Content-Type": "application/json" },
  });
}

export function createBillingRecord(patientId) {
  const payload = {
    patientId,
    serviceDate: new Date().toISOString().split("T")[0],
    serviceDescription: "Doctor Consultation",
    providerName: "Dr. Williams",
    amountCharged: 150.0,
  };

  return http.post(`${BASE_URL_REST}/billing`, JSON.stringify(payload), {
    headers: { "Content-Type": "application/json" },
  });
}

export function sendNotification(patientId) {
  const payload = {
    patientId,
    type: "APPOINTMENT_REMINDER",
    subject: "Appointment Reminder",
    message: "Your appointment is coming up soon",
    recipientEmail: `patient${patientId}@test.com`,
  };

  return http.post(`${BASE_URL_REST}/notifications`, JSON.stringify(payload), {
    headers: { "Content-Type": "application/json" },
  });
}
