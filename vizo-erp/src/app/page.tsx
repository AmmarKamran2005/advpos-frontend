import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ShoppingCart, PackageCheck, Wallet, BookCheck, Warehouse, BarChart3 } from "lucide-react";
import { VizoLogo } from "@/components/brand/vizo-logo";
import { CorewellCredit } from "@/components/brand/corewell-credit";
import { BRAND_SITE, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from "@/lib/site";

/* ───────────────────────────────────────────────────────────────────────────
   THE PUBLIC HOME PAGE (the owner, 16 Dec: SEO -- "if anybody writes VIZO,
   this web portal must be visible on top").

   This used to be a redirect to /login, which left a search engine one bare
   sign-in form to read. Now it is a real page that says what Vizo Sales is,
   in plain words with the brand name, and sends people on to sign in. A
   Server Component with no client JavaScript of its own: it is the first
   thing a visitor and a crawler see, so it must be fast (AGENTS.md).

   Signed-in people never see it -- proxy.ts sends them straight to their
   dashboard. The structured data below tells search engines who the
   organisation is and ties this portal to the brand's own site.
   ─────────────────────────────────────────────────────────────────────────── */

export const metadata: Metadata = {
  title: { absolute: SITE_TITLE },
  alternates: { canonical: "/" },
};

const FEATURES = [
  { icon: ShoppingCart, title: "Sales orders", text: "Salespeople take customer orders in the field; accounts confirm and invoice them." },
  { icon: PackageCheck, title: "Packing & dispatch", text: "The order department packs and dispatches from the place each order was confirmed for." },
  { icon: Wallet, title: "Payment collection", text: "Collections are recorded by customer and confirmed into Cash, Meezan or Faysal." },
  { icon: Warehouse, title: "Inventory", text: "Stock by location — warehouse, order department and shops — with transfers and history." },
  { icon: BookCheck, title: "Accounting", text: "Vouchers, expenses, customer and staff ledgers, and the financial statements." },
  { icon: BarChart3, title: "Reports", text: "Sales, receivables, stock and supplier reports for the whole VIZO team." },
];

const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "VIZO",
      alternateName: [SITE_NAME, "VIZO Pakistan"],
      url: BRAND_SITE,
      logo: `${SITE_URL}/vizo-logo.png`,
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      alternateName: ["VIZO Portal", "VIZO Sales Portal"],
      url: `${SITE_URL}/`,
      description: SITE_DESCRIPTION,
      publisher: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en-PK",
    },
    {
      "@type": "WebApplication",
      name: SITE_NAME,
      url: `${SITE_URL}/login`,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description: SITE_DESCRIPTION,
      publisher: { "@id": `${SITE_URL}/#organization` },
      creator: { "@type": "Organization", name: "Corewell Systems", url: "https://www.corewellsystems.com" },
    },
  ],
};

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-navy-950 text-navy-900 dark:text-white font-sans antialiased">
      <script
        type="application/ld+json"
        /* Static, built from constants above -- no user input reaches it. */
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
      />

      <header className="border-b border-slate-200 dark:border-navy-800">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" aria-label={`${SITE_NAME} home`}>
            <VizoLogo height={40} priority />
          </Link>
          <Link href="/login"
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-brand-yellow text-navy-900 text-sm font-semibold hover:opacity-90">
            Sign in <ArrowRight className="size-4" />
          </Link>
        </div>
      </header>

      <main className="flex-1">
        <section className="bg-navy-900 text-white">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-24">
            <p className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-yellow/10 border border-brand-yellow/20 text-brand-yellow text-xs font-semibold uppercase tracking-wider">
              Official VIZO portal
            </p>
            <h1 className="mt-6 text-4xl sm:text-5xl font-bold leading-tight tracking-tight max-w-3xl">
              Vizo Sales — the <span className="text-brand-yellow">VIZO</span>{" "}sales, inventory &amp; accounting portal
            </h1>
            <p className="mt-6 text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
              {SITE_DESCRIPTION}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/login"
                className="inline-flex items-center gap-2 h-11 px-6 rounded-lg bg-brand-yellow text-navy-900 font-semibold hover:opacity-90">
                Sign in to Vizo Sales <ArrowRight className="size-4" />
              </Link>
              <a href={BRAND_SITE} rel="noopener"
                className="inline-flex items-center h-11 px-6 rounded-lg border border-white/20 text-white font-medium hover:bg-white/5">
                Visit vizo.com.pk
              </a>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">One system for the whole VIZO team</h2>
          <p className="mt-3 text-slate-600 dark:text-slate-300 max-w-2xl">
            Super Admin, accounts, order department and sales each get their own panel in Vizo Sales,
            working on the same orders, stock and ledgers.
          </p>
          <ul className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((f) => (
              <li key={f.title} className="rounded-xl border border-slate-200 dark:border-navy-800 p-5">
                <f.icon className="size-5 text-brand-yellow" aria-hidden />
                <h3 className="mt-3 font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{f.text}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-navy-800">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>© {new Date().getFullYear()} VIZO · {SITE_NAME}</span>
          <CorewellCredit variant="short" />
        </div>
      </footer>
    </div>
  );
}
