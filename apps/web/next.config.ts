import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // @reset/core ships as TypeScript source, so Next must compile it.
  transpilePackages: ["@reset/core"],
};

export default nextConfig;
