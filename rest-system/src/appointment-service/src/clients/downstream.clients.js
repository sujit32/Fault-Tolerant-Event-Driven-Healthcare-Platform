const HttpClient = require("@healthcare/shared/http-client");
const { ServiceName } = require("@healthcare/shared/enums");

const pharmacy = new HttpClient({
  serviceName: ServiceName.PHARMACY,
  baseURL: process.env.PHARMACY_SERVICE_URL,
});
const billing = new HttpClient({
  serviceName: ServiceName.BILLING,
  baseURL: process.env.BILLING_SERVICE_URL,
});
const notification = new HttpClient({
  serviceName: ServiceName.NOTIFICATION,
  baseURL: process.env.NOTIFICATION_SERVICE_URL,
});

exports.createPrescription = (data) => pharmacy.post("/prescriptions", data);
exports.createBilling = (data) => billing.post("/billing", data);
exports.sendNotification = (data) => notification.post("/notifications", data);
