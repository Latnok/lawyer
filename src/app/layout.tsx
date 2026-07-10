import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CRM юриста",
  description: "MVP CRM для ведения клиентов юриста"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
