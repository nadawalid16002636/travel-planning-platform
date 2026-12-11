import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    const backend = (
      process.env.BACKEND_API_URL || "http://localhost:3000/api"
    ).replace(/\/$/, "");
    return [
      "auth/login",
      "flight-bookings/:path*",
      "payments",
      "payments/:id/retry",
    ]
      .map((path) => ({
        source: "/travel-api/" + path,
        destination: backend + "/" + path,
      }))
      // every other browser API call: same origin, forwarded to the NestJS backend
      .concat({ source: "/api/:path*", destination: backend + "/:path*" });
  },
};

export default nextConfig;
