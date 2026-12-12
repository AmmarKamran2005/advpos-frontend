import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/providers/theme-provider";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Vizo Sales — Sales · Inventory · Accounting",
    template: "%s · Vizo Sales",
  },
  description:
    "Multi-location POS & ERP for distribution businesses — sales, purchases, inventory, accounting, and AI-powered insights.",
  applicationName: "Vizo Sales",
  authors: [{ name: "Corewell Systems", url: "https://www.corewellsystems.com" }],
  creator: "Corewell Systems",
  publisher: "Corewell Systems",
  /* The battery mark: the full wordmark is unreadable at tab-icon size.
     src/app/favicon.ico carries the same mark for browsers that ask for it. */
  icons: { icon: "/vizo-icon.png", apple: "/vizo-icon.png" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full font-sans" suppressHydrationWarning>
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
