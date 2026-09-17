/**
 * Creates a staff account.
 *   npm run admin:create -- --email owner@example.in --name "Owner"
 *   npm run admin:create -- --email editor@example.in --name "Editor" --role content_editor
 *
 * This is how the very first account is made, on a server with no way in yet.
 * The password is generated here and printed once — there is no default
 * password anywhere in this codebase, because a default password on a live
 * site is an open door.
 *
 * The account is created with "must change password" set, so the person picks
 * their own on first sign-in.
 */
import "dotenv/config";

import { randomBytes } from "node:crypto";

import type { UserRole } from "../src/generated/prisma/enums";
import { hashPassword } from "../src/lib/auth/password";
import { createPrismaClient } from "../src/lib/db/client";

const STAFF_ROLES: UserRole[] = ["super_admin", "admin", "content_editor"];

function argument(name: string): string | undefined {
  const flag = `--${name}`;
  const index = process.argv.indexOf(flag);
  return index === -1 ? undefined : process.argv[index + 1];
}

/** Long and random beats short and clever; the person changes it anyway. */
function generatePassword(): string {
  return randomBytes(18).toString("base64url");
}

async function main() {
  const email = argument("email")?.trim().toLowerCase();
  const name = argument("name")?.trim();
  const role = (argument("role") ?? "admin") as UserRole;

  if (!email || !name) {
    throw new Error(
      'Usage: npm run admin:create -- --email someone@example.in --name "Their Name" [--role admin]',
    );
  }
  if (!STAFF_ROLES.includes(role)) {
    throw new Error(`--role must be one of: ${STAFF_ROLES.join(", ")}`);
  }

  const db = createPrismaClient();
  try {
    const existing = await db.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      select: { id: true },
    });
    if (existing) {
      throw new Error(`${email} already has an account.`);
    }

    const password = generatePassword();
    await db.user.create({
      data: {
        email,
        name,
        role,
        passwordHash: await hashPassword(password),
        mustChangePassword: true,
      },
    });

    console.log(`\nCreated ${role} account for ${name} <${email}>.`);
    console.log(`Temporary password: ${password}`);
    console.log(
      "\nGive this to them over a channel they already trust, and ask them to\n" +
        "sign in and change it. It is not stored anywhere in readable form.\n",
    );
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
