import { describe, expect, it } from "vitest";

import bn from "../../messages/bn.json";
import en from "../../messages/en.json";
import hi from "../../messages/hi.json";
import or from "../../messages/or.json";

import { languageNames } from "./languages";
import { routing } from "./routing";

const messagesByLocale: Record<string, unknown> = { en, hi, bn, or };

/** All leaf keys as dotted paths, e.g. "NotFound.title". */
function leafKeys(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    leafKeys(child, prefix ? `${prefix}.${key}` : key),
  );
}

function leafValues(value: unknown): unknown[] {
  if (typeof value !== "object" || value === null) return [value];
  return Object.values(value).flatMap(leafValues);
}

describe("translation messages", () => {
  it("has a message file for every configured language, and no others", () => {
    expect(Object.keys(messagesByLocale).sort()).toEqual(
      [...routing.locales].sort(),
    );
  });

  const englishKeys = leafKeys(en).sort();

  for (const locale of routing.locales) {
    it(`${locale}: has exactly the same keys as English`, () => {
      expect(leafKeys(messagesByLocale[locale]).sort()).toEqual(englishKeys);
    });

    it(`${locale}: every message is a non-empty string`, () => {
      for (const text of leafValues(messagesByLocale[locale])) {
        expect(typeof text).toBe("string");
        expect((text as string).trim()).not.toBe("");
      }
    });
  }
});

describe("language names", () => {
  it("has a native name for every language", () => {
    for (const locale of routing.locales) {
      expect(languageNames[locale]).toBeTruthy();
    }
  });
});
