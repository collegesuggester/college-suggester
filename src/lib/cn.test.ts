import { describe, expect, it } from "vitest";

import { cn } from "./cn";

describe("cn", () => {
  it("joins class names and skips falsy values", () => {
    const isHidden = false;
    expect(
      cn("text-gray-600", isHidden && "hidden", undefined, "font-semibold"),
    ).toBe("text-gray-600 font-semibold");
  });

  it("lets the last conflicting Tailwind class win", () => {
    expect(cn("px-2 py-1", "px-6")).toBe("py-1 px-6");
  });

  it("resolves conflicts between our brand colour classes", () => {
    expect(cn("bg-primary-700", "bg-green-700")).toBe("bg-green-700");
  });
});
