import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mafia Narator",
    short_name: "Narator",
    description: "The Narrator's assistant for Mafia.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    // Tokens from app/globals.css: paper.
    background_color: "#F4EFE4",
    theme_color: "#F4EFE4",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
