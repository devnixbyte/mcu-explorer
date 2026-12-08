"use client";

import Image from "next/image";
import { Portrait } from "@/components/poster";
import type { LineagePerson } from "@/lib/legacy-lineage";
import { cn } from "@/lib/utils";

/** Round picture of the character; the actor's photo or initials only if no character picture exists. */
export function CharacterPicture({ person, color, size, className }: { person: LineagePerson; color: string; size: number; className?: string }) {
  if (person.image)
    return (
      <span className={cn("bg-surface-2 relative block overflow-hidden rounded-full", className)} style={{ width: size, height: size }}>
        <Image src={person.image.src} alt={person.alias ? `${person.name} (${person.alias})` : person.name} fill sizes={`${size * 2}px`} className="object-cover object-top" />
      </span>
    );
  if (person.actor) return <Portrait name={person.name} actor={person.actor} color={color} className={cn("text-[10px]", className)} />;
  return (
    <span className={cn("bg-surface-2 display grid place-items-center rounded-full text-white/85", className)} style={{ width: size, height: size }}>
      {person.name
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0])
        .join("")}
    </span>
  );
}
