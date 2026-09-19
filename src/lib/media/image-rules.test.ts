import { describe, expect, it } from "vitest";

import {
  imageProblem,
  isSafeMediaPath,
  MAX_UPLOAD_BYTES,
  mediaFilePath,
  readVariants,
  srcSetFor,
} from "./image-rules";

const ID = "01936f7a-2b3c-7d4e-8f90-123456789abc";
const photo = { bytes: 1_000_000, format: "jpeg", width: 2000, height: 1500 };

describe("imageProblem", () => {
  it("accepts a normal phone photo", () => {
    expect(imageProblem(photo, "campus")).toBeNull();
  });

  it.each(["jpeg", "png", "webp"])("accepts %s", (format) => {
    expect(imageProblem({ ...photo, format }, "campus")).toBeNull();
  });

  it.each(["svg", "gif", "heif", "tiff", undefined])(
    "refuses %s — including SVG, which can carry script",
    (format) => {
      expect(imageProblem({ ...photo, format }, "campus")).toBe(
        "Upload a JPEG, PNG or WebP image.",
      );
    },
  );

  it("refuses an empty upload", () => {
    expect(imageProblem({ ...photo, bytes: 0 }, "campus")).toMatch(/Choose/);
  });

  it("refuses more than 5 MB", () => {
    expect(
      imageProblem({ ...photo, bytes: MAX_UPLOAD_BYTES + 1 }, "campus"),
    ).toMatch(/5 MB/);
  });

  it("refuses an image too large in pixels to decode safely", () => {
    expect(
      imageProblem({ ...photo, width: 10_000, height: 10_000 }, "campus"),
    ).toMatch(/too large in pixels/);
  });

  it("wants photos big enough to look sharp", () => {
    expect(imageProblem({ ...photo, width: 500 }, "campus")).toMatch(/600/);
  });

  it("allows smaller logos", () => {
    expect(
      imageProblem({ ...photo, width: 200, height: 200 }, "logo"),
    ).toBeNull();
    expect(imageProblem({ ...photo, width: 80, height: 80 }, "logo")).toMatch(
      /100/,
    );
  });
});

describe("mediaFilePath", () => {
  it("files by year and month, under a random id", () => {
    expect(mediaFilePath(ID, "card", new Date("2026-09-19T10:00:00Z"))).toBe(
      `2026/09/${ID}-card.webp`,
    );
  });

  it("only ever produces paths the file route will serve", () => {
    for (const variant of ["thumbnail", "card", "full"] as const) {
      expect(isSafeMediaPath(mediaFilePath(ID, variant))).toBe(true);
    }
  });
});

describe("isSafeMediaPath", () => {
  it.each([
    "../../.env",
    "2026/09/../../../.env",
    "/etc/passwd",
    "C:/Windows/win.ini",
    `2026/09/${ID}-card.png`,
    `2026/09/${ID}-original.webp`,
    `2026/9/${ID}-card.webp`,
    "2026/09/photo.webp",
    `2026/09/${ID}-card.webp?x`,
    "",
  ])("refuses %s", (path) => {
    expect(isSafeMediaPath(path)).toBe(false);
  });
});

describe("variants", () => {
  const stored = {
    thumbnail: { path: `2026/09/${ID}-thumbnail.webp`, width: 400 },
    card: { path: `2026/09/${ID}-card.webp`, width: 800 },
    full: { path: `2026/09/${ID}-full.webp`, width: 1600 },
  };

  it("builds a srcset, smallest first", () => {
    expect(srcSetFor(stored)).toBe(
      `/media/2026/09/${ID}-thumbnail.webp 400w, /media/2026/09/${ID}-card.webp 800w, /media/2026/09/${ID}-full.webp 1600w`,
    );
  });

  it("reads what the database holds", () => {
    expect(readVariants(stored)).toEqual(stored);
  });

  it("ignores anything malformed or unsafe", () => {
    expect(
      readVariants({
        card: { path: "../../.env", width: 800 },
        full: { path: `2026/09/${ID}-full.webp`, width: "big" },
      }),
    ).toEqual({});
    expect(readVariants(null)).toEqual({});
  });
});
