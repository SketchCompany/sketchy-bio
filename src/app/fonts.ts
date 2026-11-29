import { Instrument_Serif, Roboto_Serif, Geist_Mono } from "next/font/google";

// Display / headings — the high-contrast serif that plays against the graffiti logo.
export const display = Instrument_Serif({
  variable: "--font-display",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
});

// Body / UI text.
export const body = Roboto_Serif({ variable: "--font-body", subsets: ["latin"], display: "swap" });

// Utility / metadata (kickers, track numbers).
export const mono = Geist_Mono({ variable: "--font-mono", subsets: ["latin"], display: "swap" });

export const fontVars = `${display.variable} ${body.variable} ${mono.variable}`;
