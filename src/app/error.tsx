"use client";

import { useEffect } from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto grid w-full max-w-xl flex-1 place-items-center px-4 py-20 text-center">
      <div>
        <p className="eyebrow text-accent">Something broke</p>
        <h1 className="display mt-2 text-5xl">An incursion occurred</h1>
        <p className="text-muted mt-3 text-sm">
          This page couldn&apos;t be loaded. Your watchlist and filters are safe.
          {error.digest && <span className="text-dim mt-1 block font-mono text-xs">Reference: {error.digest}</span>}
        </p>
        <button onClick={reset} className="bg-accent mt-6 rounded-lg px-4 py-2 text-sm font-semibold text-white">
          Try again
        </button>
      </div>
    </div>
  );
}
