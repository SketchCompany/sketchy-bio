import { BBH_Bartle, Roboto_Serif, Geist_Mono } from "next/font/google";

// Display / headings. To switch the display face, change only this definition
// (keep `variable: "--font-display"`) and, in globals.css, `--sk-display-style`
// (`italic` for a face that has an italic cut, `normal` otherwise) and, if the
// new face runs wider or narrower, `--sk-display-scale`.
// Previous face: Instrument_Serif({ weight: "400", style: ["normal", "italic"] }).
export const display = BBH_Bartle({
  variable: "--font-display",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

// Body / UI text.
export const body = Roboto_Serif({ variable: "--font-body", subsets: ["latin"], display: "swap" });

// Utility / metadata (kickers, track numbers).
export const mono = Geist_Mono({ variable: "--font-mono", subsets: ["latin"], display: "swap" });

export const fontVars = `${display.variable} ${body.variable} ${mono.variable}`;
