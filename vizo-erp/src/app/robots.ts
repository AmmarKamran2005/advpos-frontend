import type { MetadataRoute } from "next";
import { PRIVATE_PATHS, SITE_URL } from "@/lib/site";

/* Search engines may read the home page and the sign-in page; everything
   behind the sign-in is private business data and is kept out. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/login"],
      disallow: PRIVATE_PATHS.map((p) => `${p}/`).concat(PRIVATE_PATHS),
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
