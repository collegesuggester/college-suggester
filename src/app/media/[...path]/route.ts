import { readMediaFile } from "@/lib/media/storage";

/**
 * Serves uploaded images: /media/2026/09/<id>-card.webp.
 *
 * Only files we wrote can be read — the path must match our own pattern and
 * resolve inside the uploads folder. Every name is random and never reused,
 * so browsers and Cloudflare may keep a file for a year. On the server, Nginx
 * can serve the same folder directly; this route keeps it working anywhere.
 */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/media/[...path]">,
) {
  const { path } = await params;
  const data = await readMediaFile(path.join("/"));
  if (!data) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(data.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
