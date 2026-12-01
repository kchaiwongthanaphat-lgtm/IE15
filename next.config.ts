import type { NextConfig } from "next";
import os from "os";

function getLocalIPv4Origins(): string[] {
  const ips: string[] = [];
  const nets = os.networkInterfaces();
  for (const list of Object.values(nets)) {
    if (!list) continue;
    for (const net of list) {
      if (net.family === "IPv4" && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  allowedDevOrigins: [
    ...getLocalIPv4Origins(),
    "**.lhr.life",
    "**.localhost.run",
    "**.trycloudflare.com",
    "**.loca.lt",
    "**.ngrok-free.app",
  ],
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
