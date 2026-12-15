import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "xQc Prompt Translator — Promptimise",
  description:
    "Convert chaotic stream-of-consciousness prompts into structured, usable AI instructions with red/yellow underlines and hover-to-revert.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased selection:bg-amber-200 selection:text-slate-900">
        {children}
      </body>
    </html>
  );
}
