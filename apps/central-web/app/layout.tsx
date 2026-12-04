// Raiz da tela (ADR 0031, N5): o conforto de quem entrou (Texto maior, Alto contraste) vira classe no <html>,
// já na primeira pintura, sem piscar.
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { lerEu } from "@/lib/api";
import "./globals.css";

export const metadata: Metadata = {
  title: "Minha AMtech",
  description: "Estudar, ensinar, cuidar de um negócio e organizar a vida, num lugar só.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function Raiz({ children }: { children: ReactNode }) {
  const eu = await lerEu().catch(() => null);
  const classes = [eu?.texto_maior ? "texto-maior" : "", eu?.alto_contraste ? "alto-contraste" : ""].filter(Boolean).join(" ");
  return (
    <html lang="pt-BR" className={classes || undefined}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
