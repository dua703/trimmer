import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Trimmer — Personal Grooming & Self-Care",
  description: "Sign in securely to your Trimmer account."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
