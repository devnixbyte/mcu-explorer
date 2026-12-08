"use client";

import { Menu, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { CommandSearch } from "./command-search";

const NAV = [
  { href: "/", label: "Universe" },
  { href: "/timeline", label: "Timeline" },
  { href: "/projects", label: "Projects" },
  { href: "/characters", label: "Characters" },
  { href: "/universes", label: "Earths" },
  { href: "/legacy", label: "Legacy & Lineage" },
  { href: "/watch-guide", label: "Watch Guide" },
  { href: "/upcoming", label: "Upcoming" },
  { href: "/updates", label: "Updates" },
  { href: "/sources", label: "Sources" },
  { href: "/about", label: "About" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(false);
  // Close the mobile menu whenever the route changes.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch(true);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="border-line bg-bg/80 sticky top-0 z-40 border-b backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1500px] items-center gap-4 px-4">
        <Link href="/" className="hit-44 flex items-center gap-2" aria-label="MCU Explorer home">
          <span className="display bg-accent rounded-[5px] px-1.5 pt-0.5 text-lg text-white">MCU</span>
          <span className="display hidden text-lg tracking-wide sm:block">Explorer</span>
        </Link>
        <nav aria-label="Main" className="ml-2 hidden items-center gap-0.5 xl:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={active(n.href) ? "page" : undefined}
              className={cn(
                "text-muted hover:text-fg rounded-md px-2.5 py-1.5 text-sm transition-colors",
                active(n.href) && "bg-surface-2 text-fg",
              )}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <button
          onClick={() => setSearch(true)}
          aria-label="Search the universe"
          className="border-line bg-raised text-dim hover:border-line-strong hover:text-fg ml-auto flex items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition-colors pointer-coarse:min-h-11 pointer-coarse:min-w-11"
        >
          <Search className="size-4" aria-hidden />
          <span className="hidden sm:inline 2xl:hidden">Search</span>
          <span className="hidden 2xl:inline">Search the universe</span>
          <kbd className="border-line ml-2 hidden rounded border px-1.5 font-mono text-[10px] sm:inline">⌘K</kbd>
        </button>
        <button
          className="text-muted hover:text-fg grid place-items-center rounded-md p-2 xl:hidden pointer-coarse:size-11"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-nav"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open && (
        <nav id="mobile-nav" aria-label="Mobile" className="border-line grid max-h-[calc(100dvh-3.5rem)] grid-cols-2 gap-1 overflow-y-auto border-t p-3 sm:grid-cols-5 xl:hidden">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={active(n.href) ? "page" : undefined}
              className={cn("text-muted flex min-h-11 items-center rounded-md px-3 py-2.5 text-sm", active(n.href) && "bg-surface-2 text-fg")}
            >
              {n.label}
            </Link>
          ))}
        </nav>
      )}
      <CommandSearch open={search} onOpenChange={setSearch} />
    </header>
  );
}
