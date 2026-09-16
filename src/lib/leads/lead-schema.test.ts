import { describe, expect, it } from "vitest";

import { leadFormObject, parseLeadForm } from "./lead-schema";

/** The least a visitor can send: who they are, and that they agreed. */
function submission(extra: Record<string, unknown> = {}) {
  return {
    name: "Riya Sharma",
    phone: "9876543210",
    consent: "on",
    locale: "en",
    formType: "inquiry",
    ...extra,
  };
}

function values(extra: Record<string, unknown> = {}) {
  const result = parseLeadForm(submission(extra));
  if (!result.ok)
    throw new Error(`expected success: ${JSON.stringify(result.errors)}`);
  return result.values;
}

function errors(extra: Record<string, unknown> = {}) {
  const result = parseLeadForm(submission(extra));
  if (result.ok) throw new Error("expected the submission to be rejected");
  return result.errors;
}

describe("parseLeadForm", () => {
  it("accepts the smallest valid enquiry", () => {
    expect(values()).toMatchObject({
      name: "Riya Sharma",
      phone: "919876543210",
      consent: true,
      locale: "en",
      formType: "inquiry",
    });
  });

  it("stores the number in one shape, however it was typed", () => {
    expect(values({ phone: "+91 98765-43210" }).phone).toBe("919876543210");
  });

  it("rejects a number nobody could call", () => {
    expect(errors({ phone: "12345" })).toEqual({ phone: "phoneInvalid" });
    expect(errors({ phone: "5876543210" })).toEqual({ phone: "phoneInvalid" });
  });

  it("copies the mobile to WhatsApp when the student ticks 'same as mobile'", () => {
    expect(values({ whatsappSameAsPhone: "on" }).whatsappPhone).toBe(
      "919876543210",
    );
  });

  it("defaults to 'same as mobile' when the box isn't on the form", () => {
    expect(values().whatsappPhone).toBe("919876543210");
  });

  it("keeps a different WhatsApp number when the student gives one", () => {
    expect(
      values({ whatsappSameAsPhone: "", whatsappPhone: "9123456780" })
        .whatsappPhone,
    ).toBe("919123456780");
  });

  it("leaves WhatsApp empty when it is unticked and left blank", () => {
    expect(
      values({ whatsappSameAsPhone: "", whatsappPhone: "" }).whatsappPhone,
    ).toBeNull();
  });

  it("will not accept an enquiry without consent (DPDP)", () => {
    expect(errors({ consent: "" })).toEqual({ consent: "consentRequired" });

    const missing = parseLeadForm({
      name: "Riya",
      phone: "9876543210",
      locale: "en",
      formType: "inquiry",
    });
    expect(missing.ok).toBe(false);
  });

  it("needs a usable name", () => {
    expect(errors({ name: " " })).toEqual({ name: "nameRequired" });
    expect(errors({ name: "R" })).toEqual({ name: "nameRequired" });
    expect(errors({ name: "R".repeat(81) })).toEqual({ name: "nameTooLong" });
  });

  it("trims stray spaces from the name", () => {
    expect(values({ name: "  Riya Sharma  " }).name).toBe("Riya Sharma");
  });

  it("checks an email only when one is given", () => {
    expect(values({ email: "" }).email).toBeNull();
    expect(values({ email: "riya@example.in" }).email).toBe("riya@example.in");
    expect(errors({ email: "riya@" })).toEqual({ email: "emailInvalid" });
  });

  it("accepts a percentage inside the possible range", () => {
    expect(values({ percentage: "82.5" }).percentage).toBe(82.5);
    expect(values({ percentage: "" }).percentage).toBeNull();
  });

  it.each(["101", "-5", "eighty"])("rejects a percentage of %s", (input) => {
    expect(errors({ percentage: input })).toEqual({
      percentage: "percentageInvalid",
    });
  });

  it("accepts a budget band the college list also understands", () => {
    expect(values({ budget: "1l-3l" }).budget).toBe("1l-3l");
    expect(errors({ budget: "cheap" })).toEqual({ budget: "invalidChoice" });
  });

  it("accepts a course chosen from the catalogue", () => {
    expect(values({ courseSlug: "btech-cse" }).courseSlug).toBe("btech-cse");
  });

  it("rejects a course slug that was not one of ours", () => {
    expect(errors({ courseSlug: "btech cse'; drop table leads;--" })).toEqual({
      courseSlug: "invalidChoice",
    });
  });

  it("keeps what the student typed when no course matched", () => {
    expect(values({ courseText: "B.Tech in Robotics" }).courseText).toBe(
      "B.Tech in Robotics",
    );
  });

  it("treats every unanswered optional question as 'not answered'", () => {
    expect(
      values({
        email: "",
        classQualification: "",
        entranceExam: "",
        courseSlug: "",
        courseText: "",
        cityText: "",
        percentage: "",
        budget: "",
      }),
    ).toMatchObject({
      email: null,
      classQualification: null,
      entranceExam: null,
      courseSlug: null,
      courseText: null,
      cityText: null,
      percentage: null,
      budget: null,
    });
  });

  it("only accepts a language the site actually has", () => {
    expect(values({ locale: "or" }).locale).toBe("or");
    expect(errors({ locale: "ta" })).toEqual({ locale: "invalidChoice" });
  });

  it("only accepts a form type the CRM knows", () => {
    expect(values({ formType: "plan_interest" }).formType).toBe(
      "plan_interest",
    );
    expect(errors({ formType: "spam" })).toEqual({ formType: "invalidChoice" });
  });

  it("reports every bad field at once, so the student fixes them in one go", () => {
    const all = errors({ name: "", phone: "abc", consent: "", email: "nope" });
    expect(all).toEqual({
      name: "nameRequired",
      phone: "phoneInvalid",
      consent: "consentRequired",
      email: "emailInvalid",
    });
  });

  it("rejects anything that isn't a form submission at all", () => {
    expect(parseLeadForm(null).ok).toBe(false);
    expect(parseLeadForm("hello").ok).toBe(false);
    expect(parseLeadForm([]).ok).toBe(false);
  });
});

describe("leadFormObject", () => {
  it("reads a submitted form into a plain object", () => {
    const form = new FormData();
    form.set("name", "Riya");
    form.set("phone", "9876543210");
    form.set("consent", "on");

    expect(leadFormObject(form)).toEqual({
      name: "Riya",
      phone: "9876543210",
      consent: "on",
    });
  });

  it("ignores uploaded files, which a lead form has no use for", () => {
    const form = new FormData();
    form.set("name", "Riya");
    form.set("attachment", new File(["x"], "x.txt"));

    expect(leadFormObject(form)).toEqual({ name: "Riya" });
  });
});
