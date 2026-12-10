import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // @react-pdf/renderer ships its own font and layout engines; keep it out of the server bundle.
  serverExternalPackages: ["@react-pdf/renderer"],
  // The PDF and share-image routes read these fonts from disk at runtime.
  outputFileTracingIncludes: {
    "/api/invoices/[publicId]/pdf": ["./public/fonts/**"],
    "/i/[publicId]/opengraph-image": ["./public/fonts/**"],
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co" }],
  },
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
