import type { NextConfig } from "next";

// GitHub Pages project sites live under /<repo-name>.
// Set NEXT_PUBLIC_BASE_PATH=/TaskForge for the GitHub Pages build.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Static export: GitHub Pages serves the app as plain files.
  output: "export",
  trailingSlash: true,
  basePath,
  images: { unoptimized: true },
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
};

export default nextConfig;
