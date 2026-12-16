/* ───────────────────────────────────────────────────────────────────────────
   THE PUBLIC FACE OF THE SITE, FOR SEARCH ENGINES (the owner, 16 Dec: "if
   anybody writes VIZO, this web portal must be visible on top").

   One place for the production address and the words search results show, so
   the home page, the metadata, robots.txt, sitemap.xml and the structured
   data all say the same thing. NEXT_PUBLIC_SITE_URL overrides the address
   (a staging deploy, say); without it the production domain is used.

   Only the home page and the sign-in page are public. Everything behind the
   sign-in is private business data and is kept OUT of search (robots.ts and
   the noindex on the (app) layout).
   ─────────────────────────────────────────────────────────────────────────── */

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://vizosales.corewellsystems.com").replace(/\/+$/, "");

export const SITE_NAME = "Vizo Sales";

export const SITE_TITLE = "Vizo Sales — VIZO Sales, Inventory & Accounting Portal";

export const SITE_DESCRIPTION =
  "Vizo Sales is the official VIZO portal for sales orders, payment collection, " +
  "inventory across warehouse, order department and shops, and accounting — one " +
  "system for the whole VIZO team.";

export const SITE_KEYWORDS = [
  "VIZO", "Vizo Sales", "VIZO portal", "Vizo Sales login", "VIZO Pakistan",
  "VIZO mobile accessories", "VIZO sales portal", "VIZO inventory", "Corewell Systems",
];

/** The brand's own website, linked from the portal so search engines tie the two together. */
export const BRAND_SITE = "https://www.vizo.com.pk";

/**
 * Every path that sits behind the sign-in -- kept out of search in robots.txt.
 * (The proxy and the noindex on the (app) layout keep them out anyway; this is
 * the polite request to crawlers not to try.)
 */
export const PRIVATE_PATHS = [
  "/dashboard", "/sales", "/packing", "/dispatch", "/delivery", "/inventory",
  "/purchases", "/parties", "/accounting", "/ledgers", "/claims", "/reports",
  "/admin", "/profile", "/setup", "/locked", "/forbidden", "/reset-password",
  "/forgot-password", "/api",
];
