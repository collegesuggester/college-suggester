/**
 * The words of the instant emails (NOTIF-02/03). Pure, so the wording is
 * unit-tested; assignment-alert.ts and enquiry-ack.ts send them.
 *
 * Nothing here ever carries a student's mobile number: a partner sees it in
 * the panel (masked for the client's leads, PRT-16), and an email can be
 * forwarded anywhere.
 */

export type AssignedStudent = {
  code: string;
  name: string;
  course: string | null;
  city: string | null;
};

/** To a partner: students were just given to them. English, like the panel. */
export function assignmentEmail(
  partnerName: string,
  students: AssignedStudent[],
  sheetUrl: string,
): { subject: string; text: string } {
  const count = students.length;
  const shown = students.slice(0, 20);
  const lines = shown.map((student) => {
    const about = [student.course, student.city].filter(Boolean).join(", ");
    return `- ${student.code}: ${student.name}${about ? ` (${about})` : ""}`;
  });
  if (count > shown.length) lines.push(`- and ${count - shown.length} more`);
  return {
    subject:
      count === 1
        ? `New student for you: ${students[0]?.name ?? ""} (${students[0]?.code ?? ""})`
        : `${count} new students for you`,
    text: [
      `Hello ${partnerName},`,
      "",
      count === 1
        ? "A new student has been given to you:"
        : `${count} new students have been given to you:`,
      ...lines,
      "",
      "Please call them today. Their numbers are in your Lead Sheet:",
      sheetUrl,
      "",
      "Team College Suggester",
    ].join("\n"),
  };
}

/** A student's "we received your enquiry", in their language. */
export type EnquiryWords = {
  subject: (values: { code: string }) => string;
  greeting: (values: { name: string }) => string;
  received: (values: { code: string }) => string;
  callBack: string;
  meanwhile: (values: { url: string }) => string;
  track: (values: { url: string }) => string;
  signOff: string;
};

export function enquiryEmail(
  input: {
    name: string;
    code: string;
    universitiesUrl: string;
    loginUrl: string | null;
  },
  words: EnquiryWords,
): { subject: string; text: string } {
  return {
    subject: words.subject({ code: input.code }),
    text: [
      words.greeting({ name: input.name }),
      "",
      words.received({ code: input.code }),
      words.callBack,
      "",
      words.meanwhile({ url: input.universitiesUrl }),
      ...(input.loginUrl ? [words.track({ url: input.loginUrl })] : []),
      "",
      words.signOff,
    ].join("\n"),
  };
}
