import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Veridis Signage",
  description: "Plataforma profesional de digital signage — VERIDIS",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
