import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, JetBrains_Mono, Manrope } from "next/font/google";
import "./globals.css";
import { AppLoader, INTRO_SCRIPT } from "@/components/app-loader";
import { Providers } from "@/components/providers";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getDataset, tmdbEnabled } from "@/lib/data";

const display = Barlow_Condensed({ variable: "--ff-display", subsets: ["latin"], weight: ["600", "700"] });
const body = Manrope({ variable: "--ff-body", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--ff-mono", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: { default: "MCU Explorer", template: "%s · MCU Explorer" },
  description:
    "An unofficial, fan-made map of how every Marvel film and series connects — with canon status, watch orders and sources. Made by devnix.",
  authors: [{ name: "devnix" }],
  creator: "devnix",
};
export const viewport: Viewport = { themeColor: "#090a0f" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Universe colours are design tokens too (--u-<id>), generated from the data so they stay in one place.
  const { universes } = await getDataset();
  const universeTokens = `:root{${universes.map((u) => `--u-${u.id}:${u.color}`).join(";")}}`;
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <style>{universeTokens}</style>
      </head>
      <body className="flex min-h-dvh flex-col">
        {/* Chooses the intro for this visit before first paint (full, short, or none on a reload). */}
        <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
        <noscript>
          <style>{".app-loader{display:none}"}</style>
        </noscript>
        <AppLoader />
        <a
          href="#main"
          className="focus:bg-accent sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-md focus:px-3 focus:py-2"
        >
          Skip to content
        </a>
        <Providers tmdb={tmdbEnabled()}>
          <SiteHeader />
          <main id="main" className="flex flex-1 flex-col">
            {children}
          </main>
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}
