import { describe, expect, it } from "vitest";

import { rememberedLocalePath } from "./remembered-locale";

describe("rememberedLocalePath", () => {
  it("does nothing without a remembered choice", () => {
    expect(rememberedLocalePath("/", undefined)).toBeNull();
  });

  it("does nothing when English was chosen", () => {
    expect(rememberedLocalePath("/universities", "en")).toBeNull();
  });

  it("sends a Hindi visitor from an English address to the Hindi one", () => {
    expect(rememberedLocalePath("/", "hi")).toBe("/hi");
    expect(rememberedLocalePath("/universities/kiit-bhubaneswar", "hi")).toBe(
      "/hi/universities/kiit-bhubaneswar",
    );
  });

  it("never overrides a language that is in the address", () => {
    expect(rememberedLocalePath("/hi/compare", "hi")).toBeNull();
    expect(rememberedLocalePath("/bn/compare", "hi")).toBeNull();
    expect(rememberedLocalePath("/en", "hi")).toBeNull();
  });

  it("ignores unsupported or tampered cookie values", () => {
    expect(rememberedLocalePath("/", "xx")).toBeNull();
    expect(rememberedLocalePath("/", "../admin")).toBeNull();
  });
});
