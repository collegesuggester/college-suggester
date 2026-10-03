import path from "node:path";

import sharp from "sharp";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

/**
 * Students' documents against a real database (DASH-02): who may open one,
 * and what an upload is turned into before it is kept. Files go to a test
 * folder inside the project's ignored .work directory.
 */
const { db } = await vi.hoisted(async () => {
  const { createPrismaClient } = await import("@/lib/db/client");
  const { testDatabaseUrl } = await import("./test-database");
  process.env.UPLOADS_DIR = (await import("node:path")).resolve(
    ".work/test-uploads",
  );
  return { db: createPrismaClient(testDatabaseUrl()) };
});
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db }));

const { findDocumentFor, prepareDocument, readDocumentFile, storeDocument } =
  await import("@/lib/documents/documents");

afterAll(() => db.$disconnect());

const PHONE_PREFIX = "919005";
let serial = 0;

afterEach(async () => {
  await db.lead.deleteMany({ where: { phone: { startsWith: PHONE_PREFIX } } });
  await db.user.deleteMany({ where: { phone: { startsWith: PHONE_PREFIX } } });
  await db.user.deleteMany({
    where: { email: { startsWith: "doc-partner-" } },
  });
});

function signedIn(
  id: string,
  role: "student" | "partner" | "admin" | "content_editor",
) {
  return { id, role, name: "Test", email: null, mustChangePassword: false };
}

async function student(assignedPartnerId: string | null = null) {
  serial += 1;
  const phone = `${PHONE_PREFIX}${String(Date.now()).slice(-5)}${serial % 10}`;
  const consent = await db.consentText.findFirstOrThrow({
    where: { purpose: "lead_form", locale: "en", isCurrent: true },
    select: { id: true },
  });
  const user = await db.user.create({
    data: { role: "student", name: "Document Test", phone },
    select: { id: true },
  });
  await db.lead.create({
    data: {
      name: "Document Test",
      phone,
      origin: "website_form",
      locale: "en",
      consentTextId: consent.id,
      consentAt: new Date(),
      studentUserId: user.id,
      assignedPartnerId,
      assignedAt: assignedPartnerId ? new Date() : null,
    },
  });
  return user.id;
}

async function partner() {
  serial += 1;
  return (
    await db.user.create({
      data: {
        role: "partner",
        name: "Doc Partner",
        email: `doc-partner-${Date.now()}-${serial}@example.test`,
        // Never used to sign in here; the database requires one for partners.
        passwordHash: "not-a-real-hash",
      },
      select: { id: true },
    })
  ).id;
}

const PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n",
);

describe("who may open a document", () => {
  it("the student, their own partner and the admin; nobody else", async () => {
    const mentor = await partner();
    const otherPartner = await partner();
    const owner = await student(mentor);
    const otherStudent = await student();
    const prepared = await prepareDocument(PDF);
    if (!prepared.ok) throw new Error("not prepared");
    const id = await storeDocument({
      studentUserId: owner,
      type: "marksheet_12",
      originalName: "12th.pdf",
      prepared,
    });

    const open = (user: ReturnType<typeof signedIn>) =>
      findDocumentFor(user, id);
    expect((await open(signedIn(owner, "student")))?.isOwner).toBe(true);
    expect(await open(signedIn(mentor, "partner"))).not.toBeNull();
    expect(await open(signedIn(owner, "admin"))).not.toBeNull();

    expect(await open(signedIn(otherStudent, "student"))).toBeNull();
    expect(await open(signedIn(otherPartner, "partner"))).toBeNull();
    expect(await open(signedIn(owner, "content_editor"))).toBeNull();
    expect(
      await findDocumentFor(signedIn(owner, "student"), "../../etc/passwd"),
    ).toBeNull();

    // The file is where the row says, and nowhere public.
    const doc = await db.studentDocument.findUniqueOrThrow({
      where: { id },
      select: { filePath: true, fileName: true, mime: true },
    });
    expect(doc.filePath).toMatch(/^documents\/\d{4}\/\d{2}\//);
    expect(doc).toMatchObject({
      fileName: "12th.pdf",
      mime: "application/pdf",
    });
    expect(await readDocumentFile(doc.filePath)).toEqual(PDF);
  });
});

describe("what an upload becomes", () => {
  it("keeps a PDF as it is and refuses anything that isn't a document", async () => {
    expect(await prepareDocument(PDF)).toMatchObject({
      ok: true,
      format: "pdf",
    });
    expect(await prepareDocument(Buffer.from("<html><script>"))).toEqual({
      ok: false,
      reason: "notAllowed",
    });
    expect(await prepareDocument(Buffer.alloc(0))).toEqual({
      ok: false,
      reason: "tooBig",
    });
    expect(await prepareDocument(Buffer.alloc(5 * 1024 * 1024 + 1, 1))).toEqual(
      {
        ok: false,
        reason: "tooBig",
      },
    );
  });

  it("re-saves a photo as a plain JPEG, with no hidden details", async () => {
    const photo = await sharp({
      create: { width: 64, height: 48, channels: 3, background: "#3366cc" },
    })
      .withMetadata({
        exif: { IFD0: { Artist: "Somebody", Copyright: "GPS" } },
      })
      .png()
      .toBuffer();

    const prepared = await prepareDocument(photo);
    expect(prepared).toMatchObject({ ok: true, format: "png" });
    if (!prepared.ok) return;
    const meta = await sharp(prepared.data).metadata();
    expect(meta.format).toBe("jpeg");
    expect(meta.width).toBe(64);
    expect(meta.exif).toBeUndefined();
  });

  it("refuses a picture that is broken inside", async () => {
    const broken = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.from("not really a png"),
    ]);
    expect(await prepareDocument(broken)).toEqual({
      ok: false,
      reason: "unreadable",
    });
  });
});

describe("the database's own rules", () => {
  it("refuses a path that isn't one of ours", async () => {
    const owner = await student();
    await expect(
      db.studentDocument.create({
        data: {
          studentUserId: owner,
          type: "other",
          fileName: "x.pdf",
          filePath: path.posix.join("..", "secret.pdf"),
          mime: "application/pdf",
          sizeBytes: 10,
        },
      }),
    ).rejects.toThrow(/student_documents_path_shape/);
  });
});
