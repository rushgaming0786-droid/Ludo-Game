import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import {
  Dancing_Script,
  Playfair_Display,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-playfair",
  display: "swap",
});

const dancing = Dancing_Script({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-dancing",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Mr. ❤️ Mrs. – I Love You Mushkan",
  description:
    "A private real-time online couple Ludo game crafted exclusively for Mr. ❤️ and Mrs. ❤️ with live chat, romantic emoji reactions, and classic Ludo gameplay.",
  icons: {
    icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>❤️</text></svg>",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#FFF0F5",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${playfair.variable} ${dancing.variable} ${jakarta.variable}`}
    >
      <body className="font-sans text-[#3A1525] antialiased selection:bg-[#FF5C9E]/25 selection:text-[#881337] overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}
