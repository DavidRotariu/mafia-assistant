import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  // Dev only: let a phone on the home Wi-Fi load the dev server by LAN IP.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
