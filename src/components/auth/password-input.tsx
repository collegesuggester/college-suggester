"use client";

import { CircleAlert, Eye, EyeOff, Lock } from "lucide-react";
import { type ComponentProps, type KeyboardEvent, useState } from "react";

import { cn } from "@/lib/cn";

import { authInputClasses, InputIcon } from "./auth-fields";

/**
 * A password field with the manners people expect: a button to show what was
 * typed (on a phone a typo is easy and invisible), and a warning while Caps
 * Lock is on. Everything else (name, autocomplete, required…) is passed
 * straight to the <input>, so password managers work as before.
 */
export function PasswordInput({
  className,
  onKeyDown,
  onKeyUp,
  onBlur,
  ...props
}: Omit<ComponentProps<"input">, "type">) {
  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  const readCapsLock = (event: KeyboardEvent<HTMLInputElement>) =>
    setCapsLock(event.getModifierState?.("CapsLock") ?? false);

  return (
    <div>
      <div className="relative">
        <input
          {...props}
          type={visible ? "text" : "password"}
          onKeyDown={(event) => {
            readCapsLock(event);
            onKeyDown?.(event);
          }}
          onKeyUp={(event) => {
            readCapsLock(event);
            onKeyUp?.(event);
          }}
          onBlur={(event) => {
            setCapsLock(false);
            onBlur?.(event);
          }}
          className={cn(authInputClasses, "pe-12", className)}
        />
        <InputIcon>
          <Lock />
        </InputIcon>
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          // Not "Show password": the field is found by the word "Password",
          // and two matches would make that ambiguous for people and tests.
          aria-label="Show what you typed"
          aria-pressed={visible}
          aria-controls={props.id}
          className="absolute inset-y-1 end-1 flex w-10 items-center justify-center rounded-md text-gray-500 transition-colors hover:bg-gray-100 hover:text-primary-700"
        >
          {visible ? (
            <EyeOff aria-hidden="true" className="size-[18px]" />
          ) : (
            <Eye aria-hidden="true" className="size-[18px]" />
          )}
        </button>
      </div>
      {capsLock && (
        <p
          role="status"
          className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-800"
        >
          <CircleAlert aria-hidden="true" className="size-3.5" />
          Caps Lock is on
        </p>
      )}
    </div>
  );
}
