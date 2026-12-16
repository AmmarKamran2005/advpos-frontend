import type { Metadata } from "next";

/* The sign-in page is a client component, so its search title and canonical
   live here (the owner, 16 Dec: SEO). */
export const metadata: Metadata = {
  title: "Sign in — VIZO Sales Portal",
  description: "Sign in to Vizo Sales, the VIZO portal for sales orders, payment collection, inventory and accounting.",
  alternates: { canonical: "/login" },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
