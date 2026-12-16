import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";

/* Everything behind the sign-in is private business data: never in search
   results (the owner, 16 Dec: SEO). robots.ts asks crawlers to stay out too. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppShell>{children}</AppShell>;
}
