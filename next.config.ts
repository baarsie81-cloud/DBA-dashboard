import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // The dashboard only serves the bundled DBA logo.
    unoptimized: true,
  },
};

export default nextConfig;
