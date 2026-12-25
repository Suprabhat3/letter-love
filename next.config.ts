import type { NextConfig } from "next";

// Anyone with a letter's link can read it, so no search engine may list one.
// The header covers what the page's own robots tag can't: the preview image,
// the story image, and the API answers that carry names. These paths must stay
// crawlable (see app/robots.ts), or nobody would ever read this.
const NEVER_INDEX = {
  key: "X-Robots-Tag",
  value: "noindex, nofollow, noarchive, noimageindex",
};

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        // Other sites are told that a visitor came from letterlove.fun, never
        // from which letter. Current browsers already default to this. Older
        // in-app browsers send the full address, and here that is the key to
        // someone's letter, so it is said out loud.
        source: "/:path*",
        headers: [{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }],
      },
      { source: "/share/:path*", headers: [NEVER_INDEX] },
      { source: "/api/:path*", headers: [NEVER_INDEX] },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "media1.tenor.com",
      },
      {
        protocol: "https",
        hostname: "tenor.com",
      },
      {
        protocol: "https",
        hostname: "suprabhat.site",
      },
    ],
  },
};

export default nextConfig;
