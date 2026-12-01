"use client";

import { Check, Copy, MessageCircle } from "lucide-react";
import { useState } from "react";

/**
 * A partner's payment links, one per plan (Phase 2: "Send payment link").
 * A student who buys through one is the partner's sale. The link can be
 * copied, or shared on WhatsApp to a contact the partner picks.
 */
export function PaymentLinks({
  links,
}: {
  links: { plan: string; price: string; url: string }[];
}) {
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      window.prompt("Copy this link:", url);
    }
  }

  return (
    <ul aria-label="Payment links" className="grid gap-2 sm:grid-cols-2">
      {links.map((link) => {
        const message = `College Suggester ${link.plan} plan (${link.price}): ${link.url}`;
        return (
          <li
            key={link.url}
            className="flex min-w-0 flex-wrap items-center gap-2 rounded-md border border-gray-200 bg-white p-3"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-ink">
                {link.plan} · {link.price}
              </span>
              <span className="block truncate text-xs text-gray-500">
                {link.url}
              </span>
            </span>
            <button
              type="button"
              onClick={() => copy(link.url)}
              className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-sm font-medium text-primary-700 hover:bg-primary-50"
            >
              {copied === link.url ? (
                <Check aria-hidden="true" className="size-4" />
              ) : (
                <Copy aria-hidden="true" className="size-4" />
              )}
              {copied === link.url ? (
                "Copied"
              ) : (
                <>
                  Copy <span className="sr-only">{link.plan}</span> link
                </>
              )}
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-sm font-medium text-green-700 hover:bg-green-50"
            >
              <MessageCircle aria-hidden="true" className="size-4" />
              WhatsApp
            </a>
          </li>
        );
      })}
    </ul>
  );
}
