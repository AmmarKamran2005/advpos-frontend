import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * The Vizo brand, in the two forms the owner gave (12 Dec):
 *
 *   - "full": the wide wordmark (368 x 182). Black-on-white for light
 *     backgrounds, yellow-on-navy for dark ones. Both are rendered and CSS
 *     picks one with the `dark:` variant, so there is no flash of the wrong
 *     logo while next-themes works out the theme on the client.
 *   - "mark": the battery alone, for small places (collapsed sidebar, icons).
 *
 * No "use client": usable from server and client components alike.
 */

export const PRODUCT_NAME = "Vizo Sales";

const WORDMARK_RATIO = 368 / 182;

export function VizoLogo({
  variant = "full",
  height = 40,
  className,
  priority,
}: {
  variant?: "full" | "mark";
  /** Rendered height in px; the width follows the artwork's own ratio. */
  height?: number;
  className?: string;
  priority?: boolean;
}) {
  if (variant === "mark") {
    const width = Math.round((height * 92) / 151);
    return (
      <Image
        src="/vizo-mark.png"
        alt={PRODUCT_NAME}
        width={width}
        height={height}
        priority={priority}
        className={cn("rounded-[4px] flex-shrink-0", className)}
      />
    );
  }

  const width = Math.round(height * WORDMARK_RATIO);
  return (
    <span
      className={cn("relative inline-block flex-shrink-0", className)}
      style={{ width, height }}
    >
      <Image
        src="/vizo-logo.png"
        alt={PRODUCT_NAME}
        fill
        sizes={`${width}px`}
        priority={priority}
        className="object-contain dark:hidden"
      />
      <Image
        src="/vizo-logo-dark.jpg"
        alt={PRODUCT_NAME}
        fill
        sizes={`${width}px`}
        priority={priority}
        className="object-contain rounded-md hidden dark:block"
      />
    </span>
  );
}
