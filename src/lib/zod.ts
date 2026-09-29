import { z } from "zod";

/**
 * The project's one import of Zod. Import `z` from "@/lib/zod", never from
 * "zod" directly (an ESLint rule enforces it), so this setting always applies.
 *
 * jitless: Zod otherwise probes whether `new Function` is allowed, to compile
 * faster validators. The site's Content-Security-Policy rightly forbids it,
 * and although Zod catches the refusal, browsers still report it as a
 * security violation. Our forms are small; the plain validators are instant.
 */
z.config({ jitless: true });

export { z };
