import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    localPatterns: [
      { pathname: "/diagrams/**" },
    ],
  },
};

export default nextConfig;
