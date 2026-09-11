import { notFound } from "next/navigation";

// Any unknown address inside a language (e.g. /hi/xyz) shows that language's 404 page.
export default function CatchAllPage() {
  notFound();
}
