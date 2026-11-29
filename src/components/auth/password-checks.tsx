import { Check } from "lucide-react";

import { cn } from "@/lib/cn";

/** The password rules, ticked off as they are met (checked again on the server). */
export const MIN_PASSWORD_LENGTH = 12;

export function PasswordChecks({
  password,
  confirm,
}: {
  password: string;
  confirm: string;
}) {
  const checks = [
    {
      label: `At least ${MIN_PASSWORD_LENGTH} characters`,
      met: password.length >= MIN_PASSWORD_LENGTH,
    },
    {
      label: "Both passwords match",
      met: confirm.length > 0 && password === confirm,
    },
  ];
  return (
    <ul className="grid gap-1.5 rounded-lg bg-gray-50 p-3 text-sm">
      {checks.map((check) => (
        <li
          key={check.label}
          className={cn(
            "flex items-center gap-2 transition-colors",
            check.met ? "text-green-800" : "text-gray-500",
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "flex size-5 items-center justify-center rounded-full transition-colors",
              check.met
                ? "bg-green-600 text-white"
                : "bg-gray-200 text-transparent",
            )}
          >
            <Check className="size-3.5" strokeWidth={3} />
          </span>
          {check.label}
          <span className="sr-only">{check.met ? " (done)" : ""}</span>
        </li>
      ))}
    </ul>
  );
}
