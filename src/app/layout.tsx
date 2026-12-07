import type { Metadata } from "next";
import { Cormorant_Garamond, Geist } from "next/font/google";
import { GlobalNav } from "@/components/global-nav";
import { Providers } from "@/components/providers";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const displaySerif = Cormorant_Garamond({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Trimmer — Personal Grooming & Self-Care Assistant",
  description:
    "Premium AI beauty-tech assistant for facial analysis, grooming, and daily self-care.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${displaySerif.variable} h-full scroll-smooth antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
        <Providers>
          {children}
          <GlobalNav />
        </Providers>
      </body>
    </html>
  );
}
