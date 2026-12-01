"use client";

import { ArrowLeft, Smartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  startTransition,
  useActionState,
  useId,
  useRef,
  useState,
} from "react";
import type {
  Auth,
  ConfirmationResult,
  RecaptchaVerifier,
} from "firebase/auth";

import { Button } from "@/components/ui/button";
import { maskPhone, normaliseIndianMobile } from "@/lib/contact";
import type { FirebaseWebConfig } from "@/lib/firebase/config";
import {
  type FirebaseSignInState,
  signInWithFirebase,
} from "@/lib/students/firebase-actions";

const inputClasses =
  "mt-1 block min-h-12 w-full rounded-md border border-gray-300 bg-white px-3 text-base focus:border-primary-500";

type ClientError =
  | "invalidPhone"
  | "invalidCode"
  | "botCheck"
  | "tooMany"
  | "sendFailed"
  | "codeNotAccepted"
  | "expired"
  | "unavailable";

/** What a Firebase error code means for the student. */
const ERRORS: Record<string, ClientError> = {
  "auth/invalid-phone-number": "invalidPhone",
  "auth/missing-phone-number": "invalidPhone",
  "auth/too-many-requests": "tooMany",
  "auth/quota-exceeded": "tooMany",
  "auth/captcha-check-failed": "botCheck",
  "auth/invalid-app-credential": "botCheck",
  "auth/missing-app-credential": "botCheck",
  "auth/invalid-verification-code": "codeNotAccepted",
  "auth/missing-verification-code": "invalidCode",
  "auth/code-expired": "expired",
  "auth/unauthorized-domain": "unavailable",
  "auth/operation-not-allowed": "unavailable",
  // The Firebase project has no billing account (Blaze plan): no code can be
  // sent until the owner adds one, so "try again" would never work.
  "auth/billing-not-enabled": "unavailable",
};

function errorFor(error: unknown, fallback: ClientError): ClientError {
  const code = (error as { code?: unknown } | null)?.code;
  const known = typeof code === "string" ? ERRORS[code] : undefined;
  // The full reason stays in the browser console for whoever is debugging.
  console.error("Firebase sign-in:", code ?? error);
  return known ?? fallback;
}

/**
 * Firebase's code, loaded on the first "Send code" (not with the page), and
 * kept in memory only: the student's session is ours (finish-sign-in.ts),
 * so nothing of Firebase's is stored in the browser.
 */
let loaded: Promise<{
  auth: Auth;
  lib: typeof import("firebase/auth");
}> | null = null;
function loadFirebase(config: FirebaseWebConfig) {
  loaded ??= (async () => {
    const [{ getApps, initializeApp }, lib] = await Promise.all([
      import("firebase/app"),
      import("firebase/auth"),
    ]);
    const app =
      getApps().find((existing) => existing.name === "students") ??
      initializeApp(config, "students");
    let auth: Auth;
    try {
      auth = lib.initializeAuth(app, { persistence: lib.inMemoryPersistence });
    } catch {
      auth = lib.getAuth(app);
    }
    // The SMS itself is in English (docs/01 I18N-10): one approved text.
    auth.languageCode = "en";
    return { auth, lib };
  })();
  loaded.catch(() => {
    loaded = null;
  });
  return loaded;
}

/**
 * Student sign-in through Firebase (DASH-01): the mobile number, then the
 * 6-digit code Google sends to it. Google's invisible reCAPTCHA runs on every
 * request for a code; the proof of the number goes to signInWithFirebase,
 * which signs the student in like our own codes do.
 */
export function FirebaseLoginForm({
  config,
  locale,
  next,
}: {
  config: FirebaseWebConfig;
  locale: string;
  /** Where to go after signing in (already checked by the page). */
  next?: string | null;
}) {
  const t = useTranslations("Student");
  const id = useId();
  const recaptchaHolder = useRef<HTMLDivElement>(null);
  const verifier = useRef<RecaptchaVerifier | null>(null);

  const [phoneInput, setPhoneInput] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<{
    phone: string;
    masked: string;
    confirmation: ConfirmationResult;
  } | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ClientError | null>(null);
  const [server, signInAction, signingIn] = useActionState<
    FirebaseSignInState,
    FormData
  >(signInWithFirebase, { status: "idle" });

  async function sendCode(phone: string) {
    setBusy(true);
    setError(null);
    try {
      const { auth, lib } = await loadFirebase(config);
      // A fresh reCAPTCHA for every request: a solved one can't be reused.
      verifier.current?.clear();
      const holder = recaptchaHolder.current;
      if (!holder) throw new Error("reCAPTCHA holder missing");
      const element = document.createElement("div");
      holder.replaceChildren(element);
      verifier.current = new lib.RecaptchaVerifier(auth, element, {
        size: "invisible",
      });
      const confirmation = await lib.signInWithPhoneNumber(
        auth,
        `+${phone}`,
        verifier.current,
      );
      setSent({ phone, masked: maskPhone(phone) ?? "", confirmation });
      setEditing(false);
      setCode("");
    } catch (failure) {
      verifier.current?.clear();
      verifier.current = null;
      setError(errorFor(failure, "sendFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    if (!sent) return;
    if (!/^[0-9]{6}$/.test(code)) {
      setError("invalidCode");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const credential = await sent.confirmation.confirm(code);
      const data = new FormData();
      data.set("idToken", await credential.user.getIdToken());
      data.set("locale", locale);
      if (next) data.set("next", next);
      // The server signs them in and moves on (or says why it can't).
      startTransition(() => signInAction(data));
    } catch (failure) {
      setError(errorFor(failure, "codeNotAccepted"));
    } finally {
      setBusy(false);
    }
  }

  const message =
    error !== null
      ? t(`error_${error}`)
      : server.status === "error"
        ? t(`error_${server.reason}`)
        : null;

  const recaptchaNote = (
    <p className="mt-4 text-xs text-gray-500">
      {t.rich("recaptchaNote", {
        privacy: (chunks) => (
          <a
            href="https://policies.google.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            {chunks}
          </a>
        ),
        terms: (chunks) => (
          <a
            href="https://policies.google.com/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            {chunks}
          </a>
        ),
      })}
    </p>
  );

  return (
    <div>
      {/* Google's invisible reCAPTCHA lives here (its badge is hidden; the
          note below says it's there, as Google asks). */}
      <div ref={recaptchaHolder} />

      {sent && !editing ? (
        <div>
          <p className="rounded-xl bg-green-50 px-4 py-3 text-sm text-green-800">
            {t("codeSentTo", { phone: sent.masked })}
          </p>
          <form
            className="mt-5"
            onSubmit={(event) => {
              event.preventDefault();
              void verify();
            }}
          >
            <label
              htmlFor={`${id}-code`}
              className="block text-sm font-medium text-gray-700"
            >
              {t("codeLabel")}
            </label>
            <input
              id={`${id}-code`}
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              autoFocus
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              className={`${inputClasses} text-center text-2xl font-semibold tracking-[0.5em]`}
            />
            {message && (
              <p role="alert" className="mt-3 text-sm text-red-700">
                {message}
              </p>
            )}
            <Button
              type="submit"
              size="lg"
              block
              loading={busy || signingIn}
              className="mt-5"
            >
              {t("verify")}
            </Button>
          </form>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
            <button
              type="button"
              onClick={() => {
                setEditing(true);
                setError(null);
              }}
              className="inline-flex min-h-11 items-center gap-1.5 font-medium text-primary-700 hover:underline"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              {t("changeNumber")}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void sendCode(sent.phone)}
              className="inline-flex min-h-11 items-center font-medium text-primary-700 hover:underline disabled:text-gray-400"
            >
              {t("resend")}
            </button>
          </div>
          {recaptchaNote}
        </div>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const phone = normaliseIndianMobile(phoneInput);
            if (!phone) {
              setError("invalidPhone");
              return;
            }
            void sendCode(phone);
          }}
        >
          <label
            htmlFor={`${id}-phone`}
            className="block text-sm font-medium text-gray-700"
          >
            {t("phoneLabel")}
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 start-0 mt-1 flex items-center gap-1.5 ps-3 font-medium text-gray-600">
              <Smartphone aria-hidden="true" className="size-4" />
              +91
            </span>
            <input
              id={`${id}-phone`}
              name="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder={t("phonePlaceholder")}
              required
              value={phoneInput}
              onChange={(event) => setPhoneInput(event.target.value)}
              className={`${inputClasses} ps-20`}
            />
          </div>

          {message && (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {message}
            </p>
          )}

          <Button type="submit" size="lg" block loading={busy} className="mt-5">
            {t("sendCode")}
          </Button>
          <p className="mt-4 text-xs text-gray-500">{t("privacyNote")}</p>
          {recaptchaNote}
        </form>
      )}
    </div>
  );
}
