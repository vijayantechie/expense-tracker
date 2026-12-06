import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // No ESLint setup yet, so don't let a missing linter block Vercel builds.
  eslint: { ignoreDuringBuilds: true },
  // CSV imports go through a server action; allow files up to ~2 MB.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
};

export default nextConfig;
