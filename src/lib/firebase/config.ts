/**
 * The client's Firebase project, used only for student sign-in by SMS code
 * (DASH-01): Google sends the code, under its own TRAI/DLT registration.
 *
 * Four values from Firebase console → Project settings → Your apps → Web app.
 * They identify the project and end up in every visitor's browser, so they
 * are not secrets; what protects the project is the reCAPTCHA Google runs on
 * every SMS request, the India-only SMS region and the authorised domains,
 * all set in the Firebase console.
 *
 * Read on the server when the page is made (server env file), then handed to
 * the sign-in form, so a deploy needs no build-time setting for them.
 */
export type FirebaseWebConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
};

export function firebaseWebConfig(
  env: Record<string, string | undefined> = process.env,
): FirebaseWebConfig | null {
  const apiKey = env.FIREBASE_API_KEY?.trim();
  const authDomain = env.FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = env.FIREBASE_PROJECT_ID?.trim();
  const appId = env.FIREBASE_APP_ID?.trim();
  return apiKey && authDomain && projectId && appId
    ? { apiKey, authDomain, projectId, appId }
    : null;
}
