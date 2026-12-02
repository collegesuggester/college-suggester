import "server-only";

import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { isSafeMediaPath } from "./image-rules";

/**
 * Where uploaded images live: a folder on the server's own disk (docs/02 §7,
 * KVM 1), backed up nightly with the database. UPLOADS_DIR sets it; locally
 * it defaults to ./uploads, and the e2e run uses its own folder.
 *
 * Kept behind these three functions so moving to object storage later (R2,
 * S3) changes this file only.
 */
export function uploadsDir(): string {
  // turbopackIgnore: a folder chosen at run time, not part of the build. Without
  // it the build copies the whole project into the server package.
  return path.resolve(
    /* turbopackIgnore: true */ process.env.UPLOADS_DIR || "uploads",
  );
}

/** The absolute path of a stored file, or null if the path isn't ours. */
function absolute(filePath: string): string | null {
  if (!isSafeMediaPath(filePath)) return null;
  const root = uploadsDir();
  const full = path.resolve(root, filePath);
  // Belt and braces: the pattern already rules out "..", but never serve
  // anything that resolves outside the uploads folder.
  return full.startsWith(root + path.sep) ? full : null;
}

/**
 * Writes a file so it appears whole or not at all: to a temporary name
 * first, then renamed into place. A half-written image is never served.
 */
export async function saveMediaFile(filePath: string, data: Buffer) {
  const target = absolute(filePath);
  if (!target) throw new Error(`Refusing to write media path: ${filePath}`);
  await mkdir(path.dirname(target), { recursive: true });
  const temporary = `${target}.${randomUUID()}.tmp`;
  await writeFile(temporary, data);
  await rename(temporary, target);
}

/** Removes stored files. A file already gone is not an error. */
export async function removeMediaFiles(filePaths: string[]) {
  await Promise.all(
    filePaths.map(async (filePath) => {
      const target = absolute(filePath);
      if (target) await rm(target, { force: true });
    }),
  );
}

/** A stored file's bytes, or null for anything we didn't write. */
export async function readMediaFile(filePath: string): Promise<Buffer | null> {
  const target = absolute(filePath);
  if (!target) return null;
  try {
    return await readFile(/* turbopackIgnore: true */ target);
  } catch {
    return null;
  }
}
