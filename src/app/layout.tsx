import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "X-Ray Real (Determinístico)",
  description: "Realce de trama/tecido e limpeza de artefatos (print/frames) — 100% client-side.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className="h-full">
      <body className="h-full bg-zinc-950 text-zinc-50 antialiased">
        {children}
      </body>
    </html>
  );
}
