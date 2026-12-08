"use client";

import { EyeOff } from "lucide-react";
import { useState } from "react";

/** Hides plot revelations until the reader asks for them. */
export function Spoiler({ label, children }: { label: string; children: React.ReactNode }) {
  const [shown, setShown] = useState(false);
  if (shown) return <div className="animate-rise">{children}</div>;
  return (
    <button
      onClick={() => setShown(true)}
      className="border-line-strong text-muted hover:border-accent hover:text-fg flex w-full items-center gap-3 rounded-[10px] border border-dashed bg-black/30 px-4 py-3 text-left text-sm transition-colors"
    >
      <EyeOff className="text-gold size-4 shrink-0" aria-hidden />
      <span>
        <span className="text-fg block font-semibold">Spoiler warning</span>
        {label} — click to reveal.
      </span>
    </button>
  );
}
