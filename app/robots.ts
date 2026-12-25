import { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

// Nothing is disallowed, on purpose. Letters and account pages are kept out of
// search with noindex, and a crawler that isn't allowed to open a page never
// sees it: the bare link could still be listed. Blocking /share would also
// break link previews in the apps that respect this file.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
