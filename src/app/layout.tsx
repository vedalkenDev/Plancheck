import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { Providers } from "@/components/providers";
import { cn } from "@/lib/utils";
import "./globals.css";

export const metadata: Metadata = {
  applicationName: "PlanCheck",
  icons: {
    icon: [
      { url: "/brand/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: "/brand/favicon.svg", type: "image/svg+xml", sizes: "any" },
    ],
    apple: "/brand/apple-touch-icon.png",
  },
  metadataBase: new URL("https://plancheck-eight.vercel.app"),
  title: "PlanCheck",
  description:
    "Check PDF drawings against selected SANS 10400 requirements before council submission.",
  openGraph: {
    type: "website",
    url: "/",
    siteName: "PlanCheck",
    title: "PlanCheck",
    description:
      "Check PDF drawings against selected SANS 10400 requirements before council submission.",
    images: [
      {
        url: "/brand/social.png",
        width: 1200,
        height: 630,
        alt: "PlanCheck. Check plans against SANS 10400.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/brand/social.png"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("font-sans antialiased", GeistSans.variable, GeistMono.variable)}
    >
      <body>
        <a className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2" href="#main">
          Skip to content
        </a>
        <Providers>
          <div id="main">{children}</div>
        </Providers>
      </body>
    </html>
  );
}
