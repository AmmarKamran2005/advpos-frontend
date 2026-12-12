import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * "Designed & developed by Corewell Systems" -- Vizo Sales is a Corewell
 * Systems product. Kept quiet on purpose (the owner, 12 Dec): small grey
 * text in footers, never a banner.
 *
 * No "use client": usable from server and client components alike.
 */

export const COREWELL = {
  name: "Corewell Systems",
  url: "https://www.corewellsystems.com",
  email: "info@corewellsystems.com",
} as const;

export function CorewellCredit({
  variant = "full",
  className,
}: {
  /**
   * full    -- "Designed & developed by [logo] Corewell Systems · info@..."
   * short   -- "by [logo] Corewell Systems"
   * text    -- plain text, no logo or links (print)
   */
  variant?: "full" | "short" | "text";
  className?: string;
}) {
  if (variant === "text") {
    return (
      <span className={className}>
        Designed &amp; developed by {COREWELL.name} · {COREWELL.email}
      </span>
    );
  }

  const name = (
    <a
      href={COREWELL.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-[#0F766E] dark:text-slate-400 dark:hover:text-teal-400 transition-colors"
    >
      <Image src="/corewell-logo.png" alt="" width={12} height={12} className="size-3" />
      {COREWELL.name}
    </a>
  );

  if (variant === "short") {
    return (
      <span className={cn("inline-flex items-center gap-1 text-slate-400 dark:text-slate-500", className)}>
        by {name}
      </span>
    );
  }

  return (
    <span className={cn("inline-flex flex-wrap items-center gap-x-1 gap-y-0.5 text-slate-400 dark:text-slate-500", className)}>
      Designed &amp; developed by {name}
      <span aria-hidden>·</span>
      <a
        href={`mailto:${COREWELL.email}`}
        className="hover:text-[#0F766E] dark:hover:text-teal-400 transition-colors"
      >
        {COREWELL.email}
      </a>
    </span>
  );
}
