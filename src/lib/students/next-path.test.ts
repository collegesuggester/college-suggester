import { describe, expect, it } from "vitest";

import { safeStudentNext } from "./next-path";

describe("safeStudentNext", () => {
  it.each([
    "/checkout/standard",
    "/checkout/complete-admission-support",
    "/checkout/standard?ref=PT-007",
    "/universities/kiit-bhubaneswar",
    "/student",
    "/student/profile",
    "/student/orders/ord-2026-000045",
    "/student/orders/ORD-2026-000045",
  ])("allows the student's own page %s", (path) => {
    expect(safeStudentNext(path)).toBe(path);
  });

  it.each([
    ["another site", "https://evil.example/student"],
    ["a protocol-relative address", "//evil.example/student"],
    ["the admin panel", "/admin"],
    ["the partner panel", "/partner"],
    ["a path with dots", "/student/../admin"],
    ["a query string", "/student?x=1"],
    ["a backslash trick", "/\\evil.example"],
    ["an empty checkout", "/checkout/"],
    ["a university list with filters", "/universities?city=x"],
    [
      "a checkout with anything else in the address",
      "/checkout/standard?ref=PT-007&x=1",
    ],
    ["a checkout with a made-up code", "/checkout/standard?ref=<script>"],
    ["a path through a university", "/universities/kiit/../admin"],
    ["nothing", ""],
    ["not text", 42],
  ])("refuses %s", (_label, input) => {
    expect(safeStudentNext(input)).toBeNull();
  });
});
