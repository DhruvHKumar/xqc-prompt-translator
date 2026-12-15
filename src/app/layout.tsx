import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Promptimise — xQc Prompt Translator",
  description:
    "Studious prompt translator inspired by xQc's AI streams: live red/yellow underlines, one-key Promptimise optimization, and per-word hover-to-revert.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased selection:bg-[#FF5500]/20 selection:text-neutral-950">
        {children}
      </body>
    </html>
  );
}
