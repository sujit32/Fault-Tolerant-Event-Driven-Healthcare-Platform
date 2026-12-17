const {
  validateEmail,
  validateEnum,
  validateNotEmpty,
  validateRequiredFields,
  validateUUID,
} = require("../utils/validation");
const { AppointmentStatus } = require("../constants/enums");
const { ValidationError } = require("../constants/errors");

describe("validation", () => {
  it("accepts valid values", () => {
    expect(() => validateEmail("a@b.co")).not.toThrow();
    expect(() =>
      validateUUID("123e4567-e89b-12d3-a456-426614174000"),
    ).not.toThrow();
    expect(() =>
      validateEnum("SCHEDULED", AppointmentStatus, "status"),
    ).not.toThrow();
    expect(() => validateNotEmpty(0, "count")).not.toThrow();
  });

  it("rejects invalid values with a ValidationError", () => {
    expect(() => validateEmail("nope")).toThrow(ValidationError);
    expect(() => validateUUID("123")).toThrow(ValidationError);
    expect(() => validateEnum("DONE", AppointmentStatus, "status")).toThrow(
      ValidationError,
    );
    expect(() => validateNotEmpty("  ", "name")).toThrow(ValidationError);
  });

  it("reports the missing field", () => {
    expect(() => validateRequiredFields({ a: 1 }, ["a", "b"])).toThrow(
      expect.objectContaining({ field: "b" }),
    );
  });
});
