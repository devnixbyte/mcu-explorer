"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Full-screen views (the map and the timeline) fill the window, so they carry no footer. */
const FULL_SCREEN = new Set(["/", "/timeline"]);

/** Credit and fan-project notice, shown at the foot of every scrolling page. */
export function SiteFooter() {
  if (FULL_SCREEN.has(usePathname())) return null;
  return (
    <footer className="border-line text-dim border-t px-4 py-5 text-center text-xs" data-testid="site-footer">
      <p>
        <span className="text-fg">MCU Explorer</span> is a fan project made by{" "}
        <span className="text-fg">devnix</span>. Not affiliated with Marvel, Disney or Sony.{" "}
        <Link className="link" href="/about">
          About
        </Link>
      </p>
    </footer>
  );
}
