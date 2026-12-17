const {
  collectFields,
  parsePagination,
  sourcesFor,
  updateStatement,
} = require("../domain/db-helpers");
const { AppointmentStatus } = require("../constants/enums");
const { AppointmentTransitions } = require("../domain/transitions");

describe("parsePagination", () => {
  it("applies defaults", () => {
    expect(parsePagination({})).toEqual({ page: 1, limit: 10, offset: 0 });
    expect(parsePagination({}, 20)).toEqual({ page: 1, limit: 20, offset: 0 });
  });

  it("parses query strings and computes the offset", () => {
    expect(parsePagination({ page: "3", limit: "25" })).toEqual({
      page: 3,
      limit: 25,
      offset: 50,
    });
  });

  it("rejects invalid values", () => {
    expect(() => parsePagination({ page: "0" })).toThrow(
      expect.objectContaining({ field: "page" }),
    );
    expect(() => parsePagination({ limit: "0" })).toThrow(
      expect.objectContaining({ field: "limit" }),
    );
    expect(() => parsePagination({ limit: "101" })).toThrow(
      expect.objectContaining({ field: "limit" }),
    );
    expect(() => parsePagination({ limit: "abc" })).toThrow(
      expect.objectContaining({ field: "limit" }),
    );
  });
});

describe("statement building", () => {
  const columnMap = { status: "status", results: "results" };

  it("only includes supplied fields", () => {
    expect(collectFields(columnMap, { status: "X" })).toEqual({
      columns: ["status"],
      values: ["X"],
    });
  });

  it("builds a parameterised update", () => {
    expect(
      updateStatement({
        table: "t",
        columnMap,
        fields: { status: "X", results: "Y" },
        id: "1",
      }),
    ).toEqual({
      text: "UPDATE t SET status = $1, results = $2 WHERE id = $3 RETURNING *",
      values: ["X", "Y", "1"],
    });
  });

  it("adds the allowed source statuses for a transition", () => {
    const sources = sourcesFor(
      AppointmentTransitions,
      AppointmentStatus.CANCELLED,
    );
    expect(sources.sort()).toEqual([
      "CANCELLED",
      "CONFIRMED",
      "IN_PROGRESS",
      "SCHEDULED",
    ]);
    const { text, values } = updateStatement({
      table: "t",
      columnMap,
      fields: { status: "CANCELLED" },
      id: "1",
      sources,
    });
    expect(text).toBe(
      "UPDATE t SET status = $1 WHERE id = $2 AND status = ANY($3) RETURNING *",
    );
    expect(values[2]).toEqual(sources);
  });

  it("rejects an update with no fields", () => {
    expect(() =>
      updateStatement({ table: "t", columnMap, fields: {}, id: "1" }),
    ).toThrow("No updatable fields supplied");
  });
});
