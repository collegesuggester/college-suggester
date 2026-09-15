import { describe, expect, it } from "vitest";

import { slugify, universitySlug } from "./slug";

describe("slugify", () => {
  it.each([
    ["Odisha", "odisha"],
    ["Andaman and Nicobar Islands", "andaman-and-nicobar-islands"],
    ["C.V. Raman Global University", "c-v-raman-global-university"],
    ["Siksha 'O' Anusandhan", "siksha-o-anusandhan"],
    ["Chennai (Kattankulathur)", "chennai-kattankulathur"],
    ["B.Tech - AI & ML", "b-tech-ai-and-ml"],
    ["  Too   many   spaces  ", "too-many-spaces"],
    ["Café", "cafe"],
  ])("%s -> %s", (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it("returns an empty string when nothing usable is left", () => {
    expect(slugify("भुवनेश्वर")).toBe("");
    expect(slugify("---")).toBe("");
  });
});

describe("universitySlug", () => {
  it("adds the city", () => {
    expect(universitySlug("KIIT", "Bhubaneswar")).toBe("kiit-bhubaneswar");
    expect(universitySlug("SRMIST", "Chennai (Kattankulathur)")).toBe(
      "srmist-chennai-kattankulathur",
    );
  });

  it("does not repeat a city that is already in the name", () => {
    expect(universitySlug("Amity Noida", "Noida")).toBe("amity-noida");
  });
});
