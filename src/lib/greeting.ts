/**
 * Friendly words for the top of the panels, by the clock in India (where the
 * client, the partners and the students are). Pure, so it is unit-tested.
 */

const hourInIndia = new Intl.DateTimeFormat("en-GB", {
  hour: "numeric",
  hourCycle: "h23",
  timeZone: "Asia/Kolkata",
});

/** "Good morning" before noon, "Good afternoon" until 5 pm, then "Good evening". */
export function greetingInIndia(now: Date = new Date()): string {
  const hour = Number(hourInIndia.format(now));
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

const longDateInIndia = new Intl.DateTimeFormat("en-IN", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Asia/Kolkata",
});

/** Today in India in words, e.g. "Saturday, 29 November". */
export function todayInWordsInIndia(now: Date = new Date()): string {
  return longDateInIndia.format(now);
}

/** The first word of a name, for a greeting: "Test Super Admin" → "Test". */
export function firstNameOf(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}
