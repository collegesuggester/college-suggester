import {
  Inter,
  Noto_Sans_Bengali,
  Noto_Sans_Devanagari,
  Noto_Sans_Oriya,
  Poppins,
} from "next/font/google";

// Fonts are self-hosted by next/font: downloaded at build time and served from
// our own server, so visitors' browsers never contact Google.

/** English body and UI text (variable font). Preloaded: every page uses it. */
export const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

/** English headings. Not a variable font, so only the weights we use. */
export const poppins = Poppins({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-poppins",
  display: "swap",
});

// Hindi, Bengali and Odia are not preloaded: the browser downloads a script's
// font only when text in that script is on screen, so English visitors never pay for them.

export const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  variable: "--font-noto-devanagari",
  display: "swap",
  preload: false,
});

export const notoBengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  variable: "--font-noto-bengali",
  display: "swap",
  preload: false,
});

export const notoOriya = Noto_Sans_Oriya({
  subsets: ["oriya"],
  variable: "--font-noto-oriya",
  display: "swap",
  preload: false,
});

/** CSS-variable classes for <html>; globals.css picks the right font per language. */
export const fontVariables = [
  inter,
  poppins,
  notoDevanagari,
  notoBengali,
  notoOriya,
]
  .map((font) => font.variable)
  .join(" ");
