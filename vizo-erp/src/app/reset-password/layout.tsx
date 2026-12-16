import type { Metadata } from "next";

/* Not for search results (the owner, 16 Dec: SEO) -- only the home page and
   the sign-in page are public. See lib/site.ts. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function NoIndexLayout({ children }: { children: React.ReactNode }) {
  return children;
}
