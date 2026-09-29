"use server";

import { revalidatePath } from "next/cache";

import { getSignedInUser } from "@/lib/auth/session";
import { telHref, whatsAppHref } from "@/lib/contact";
import { audit } from "@/lib/audit/audit";
import { db } from "@/lib/db";

/**
 * A partner tapping Call or WhatsApp on a lead (PRT-16).
 *
 * The real number is not in the Lead Sheet's page at all; it is fetched here,
 * at the moment of the tap, and the tap is recorded first. That is the
 * client's effort tracking at no running cost: every attempt to reach a
 * student is on file, though whether a call connected can't be known.
 */

export type RevealResult =
  { ok: true; href: string } | { ok: false; message: string };

export async function revealContact(
  code: string,
  channel: "call" | "whatsapp",
): Promise<RevealResult> {
  const user = await getSignedInUser();
  if (!user || user.role !== "partner") {
    return { ok: false, message: "Please sign in again." };
  }
  if (channel !== "call" && channel !== "whatsapp") {
    return { ok: false, message: "That isn't a way to contact someone." };
  }

  const lead = await db.lead.findUnique({
    where: { code },
    select: {
      id: true,
      phone: true,
      whatsappPhone: true,
      assignedPartnerId: true,
      partnerSeenAt: true,
    },
  });

  // Their own leads only — and the same answer for "not yours" as "not found".
  if (!lead || lead.assignedPartnerId !== user.id) {
    return { ok: false, message: "That student isn't in your sheet." };
  }

  const href =
    channel === "call"
      ? telHref(lead.phone)
      : whatsAppHref(lead.whatsappPhone ?? lead.phone);
  if (!href) {
    return { ok: false, message: "There's no usable number on file." };
  }

  await db.$transaction([
    db.leadContactEvent.create({
      data: { leadId: lead.id, partnerId: user.id, channel },
    }),
    ...(lead.partnerSeenAt
      ? []
      : [
          db.lead.update({
            where: { id: lead.id },
            data: { partnerSeenAt: new Date() },
          }),
        ]),
  ]);

  revalidatePath("/partner");
  // Opening a student's number is access to personal data: logged, without
  // the number itself.
  await audit({
    action: "lead.reveal_contact",
    entityType: "lead",
    entityId: lead.id,
    entityLabel: code,
    summary: `Opened the student's number on lead ${code} to ${channel === "call" ? "call" : "WhatsApp"} them.`,
  });
  return { ok: true, href };
}
