"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Lenis from "lenis";
import { MotionConfig } from "motion/react";
import { createContext, useContext, useEffect, useState } from "react";

const TmdbContext = createContext(false);
/** True when the server has a TMDB key, so poster lookups are worth making. */
export const useTmdbEnabled = () => useContext(TmdbContext);

export function Providers({ tmdb, children }: { tmdb: boolean; children: React.ReactNode }) {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 5 * 60_000, retry: 1 } } }),
  );

  // Smooth page scrolling. Scrollable panels and the graph opt out with data-lenis-prevent.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ autoRaf: true, duration: 0.9 });
    return () => lenis.destroy();
  }, []);

  return (
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user">
        <TmdbContext value={tmdb}>{children}</TmdbContext>
      </MotionConfig>
    </QueryClientProvider>
  );
}
