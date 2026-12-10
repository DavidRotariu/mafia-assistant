import type { Metadata, Viewport } from "next";
import { Lato, Playfair_Display } from "next/font/google";
import { GameEnvironment } from "@/components/grimoire/GameEnvironment";
import { ServiceWorker } from "@/components/ServiceWorker";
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
  description: "The Narrator's assistant for Mafia.",
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Narator", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#F4EFE4",
  // Lets the app draw under the notch / home indicator; env(safe-area-inset-*) keeps controls clear of them.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${playfair.variable} ${lato.variable}`}>
      <body className="min-h-dvh">
        {children}
        <Toaster />
        <ServiceWorker />
        <GameEnvironment />
      </body>
    </html>
  );
}
