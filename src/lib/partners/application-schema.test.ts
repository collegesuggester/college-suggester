import { describe, expect, it } from "vitest";

import {
  parsePartnerApplication,
  partnerFormObject,
} from "./application-schema";

function application(extra: Record<string, unknown> = {}) {
  return {
    name: "Anita Rao",
    phone: "9876543210",
    email: "anita@example.in",
    city: "Bhubaneswar",
    consent: "on",
    locale: "en",
    ...extra,
  };
}

function values(extra: Record<string, unknown> = {}) {
  const result = parsePartnerApplication(application(extra));
  if (!result.ok)
    throw new Error(`expected success: ${JSON.stringify(result.errors)}`);
  return result.values;
}

function errors(extra: Record<string, unknown> = {}) {
  const result = parsePartnerApplication(application(extra));
  if (result.ok) throw new Error("expected the application to be rejected");
  return result.errors;
}

describe("parsePartnerApplication", () => {
  it("accepts the least an applicant can send", () => {
    expect(values()).toMatchObject({
      name: "Anita Rao",
      phone: "919876543210",
      email: "anita@example.in",
      city: "Bhubaneswar",
      consent: true,
    });
  });

  it("needs a name, a city and a number we can ring", () => {
    expect(errors({ name: "A" })).toEqual({ name: "nameRequired" });
    expect(errors({ city: "" })).toEqual({ city: "cityRequired" });
    expect(errors({ phone: "12345" })).toEqual({ phone: "phoneInvalid" });
  });

  it("needs an email, because that is how credentials are sent", () => {
    expect(errors({ email: "" })).toEqual({ email: "emailInvalid" });
    expect(errors({ email: "anita@" })).toEqual({ email: "emailInvalid" });
  });

  it("will not accept an application without consent", () => {
    expect(errors({ consent: "" })).toEqual({ consent: "consentRequired" });
  });

  it("keeps the streams they chose, without duplicates", () => {
    expect(
      values({ streams: ["engineering", "medical", "engineering"] }).streams,
    ).toEqual(["engineering", "medical"]);
  });

  it("ignores a stream that isn't one of ours", () => {
    expect(values({ streams: ["engineering", "astrology"] }).streams).toEqual([
      "engineering",
    ]);
  });

  it("accepts a single stream sent as one value", () => {
    expect(values({ streams: "management" }).streams).toEqual(["management"]);
  });

  it("only accepts languages the site actually has", () => {
    expect(values({ languages: ["en", "or", "ta"] }).languages).toEqual([
      "en",
      "or",
    ]);
  });

  it("treats every unanswered optional question as not answered", () => {
    expect(
      values({
        qualification: "",
        organisation: "",
        experienceYears: "",
        studentsPerYear: "",
        linkedinUrl: "",
        availability: "",
      }),
    ).toMatchObject({
      qualification: null,
      organisation: null,
      experienceYears: null,
      studentsPerYear: null,
      linkedinUrl: null,
      availability: null,
    });
  });

  it("accepts a sensible amount of experience", () => {
    expect(values({ experienceYears: "8" }).experienceYears).toBe(8);
  });

  it.each(["-1", "61", "eight", "4.5"])(
    "rejects %s years of experience",
    (input) => {
      expect(errors({ experienceYears: input })).toEqual({
        experienceYears: "experienceInvalid",
      });
    },
  );

  it("checks a LinkedIn address only when one is given", () => {
    expect(values({ linkedinUrl: "" }).linkedinUrl).toBeNull();
    expect(
      values({ linkedinUrl: "https://linkedin.com/in/anita" }).linkedinUrl,
    ).toBe("https://linkedin.com/in/anita");
    expect(errors({ linkedinUrl: "linkedin" })).toEqual({
      linkedinUrl: "linkInvalid",
    });
  });

  it("reports every problem at once", () => {
    expect(
      errors({ name: "", phone: "abc", email: "no", consent: "" }),
    ).toEqual({
      name: "nameRequired",
      phone: "phoneInvalid",
      email: "emailInvalid",
      consent: "consentRequired",
    });
  });

  it("rejects anything that isn't a form submission", () => {
    expect(parsePartnerApplication(null).ok).toBe(false);
    expect(parsePartnerApplication("hello").ok).toBe(false);
  });
});

describe("partnerFormObject", () => {
  it("keeps every value of a repeated field, like the stream checkboxes", () => {
    const form = new FormData();
    form.set("name", "Anita");
    form.append("streams", "engineering");
    form.append("streams", "medical");

    expect(partnerFormObject(form)).toEqual({
      name: "Anita",
      streams: ["engineering", "medical"],
    });
  });

  it("keeps a single value as a single value", () => {
    const form = new FormData();
    form.append("streams", "engineering");

    expect(partnerFormObject(form)).toEqual({ streams: "engineering" });
  });
});
