import { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";
import { templates } from "@/lib/templates";

const PAGES = ["", "/templates", "/about", "/contact", "/privacy", "/terms"];

// Addresses only. A `lastModified` of "now" on every request is false, and
// search engines stop trusting the field once they notice. They ignore priority
// and change frequency altogether.
export default function sitemap(): MetadataRoute.Sitemap {
  return [...PAGES, ...templates.map(({ id }) => `/templates/${id}`)].map((path) => ({
    url: SITE_URL + path,
  }));
}
