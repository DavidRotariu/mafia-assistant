import type { Metadata, Viewport } from "next";
import { Lato, Playfair_Display } from "next/font/google";
import { Toaster } from "@/components/ui/Toast";
import "./globals.css";

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin", "latin-ext"],
  weight: ["700", "900"],
});

const lato = Lato({
  variable: "--font-lato",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "700", "900"],
});

export const metadata: Metadata = {
  title: "Mafia Narator",
  description: "Asistentul Naratorului pentru Mafia",
};

export const viewport: Viewport = {
  themeColor: "#F4EFE4",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ro" className={`${playfair.variable} ${lato.variable}`}>
      <body className="min-h-dvh">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
