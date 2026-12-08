/**
 * Legacy & Lineage: family trees from the screen continuities.
 *
 * Data lives in data/lineage.json (written by dated migrations). A person either points at an
 * existing character record (`character`) or is a family member without one. Every relationship
 * joins two people of the same universe and names the project that shows it.
 *
 * Everything here is pure (no React, no server-only imports) so the layout can be unit-tested.
 */
import { z } from "zod";
import file from "../../data/lineage.json";

// ---------------------------------------------------------------- schema

export const FAMILY_RELATION_TYPES = ["parent", "adoptive", "spouse", "partner", "sibling", "clone"] as const;
export type FamilyRelationType = (typeof FAMILY_RELATION_TYPES)[number];
export const FAMILY_CONFIDENCES = ["confirmed", "reported", "disputed"] as const;

export const familyRelationSchema = z.object({
  from: z.string(),
  to: z.string(),
  type: z.enum(FAMILY_RELATION_TYPES),
  /** For clones: the clone belongs to the next generation (raised as a child) rather than the same one. */
  descent: z.boolean().optional(),
  label: z.string().optional(),
  confidence: z.enum(FAMILY_CONFIDENCES),
  /** The project that shows the relationship. */
  project: z.string(),
  note: z.string().optional(),
});
export type FamilyRelation = z.infer<typeof familyRelationSchema>;

export const lineagePersonSchema = z
  .object({
    id: z.string(),
    /** Existing character record; name, alias, actor and bio come from it. */
    character: z.string().optional(),
    /** Shared by the versions of one person in different continuities (linked, never merged). */
    identity: z.string().optional(),
    name: z.string().optional(),
    alias: z.string().optional(),
    actor: z.string().optional(),
    universe: z.string(),
    /** Project in which the person dies, when shown. */
    died: z.string().optional(),
    note: z.string().optional(),
    /** Picture of the character (not the actor), stored locally; see the 2026-12-09 migration. */
    image: z
      .object({
        src: z.string(),
        page: z.string().url(),
        credit: z.string(),
        file: z.string(),
        license: z.string(),
        verified: z.string(),
        note: z.string().optional(),
      })
      .optional(),
  })
  .refine((p) => p.character || p.name, { message: "a person needs a character record or a name" });

export const familySchema = z.object({
  id: z.string(),
  name: z.string(),
  universe: z.string(),
  featured: z.boolean(),
  /** Families grouped for browsing (e.g. X-Men Bloodlines); each stays its own tree. */
  collection: z.string().optional(),
  /** Who the tree is centred on and generations are counted from. */
  focus: z.string(),
  tagline: z.string(),
  members: z.array(z.string()).min(2),
});
export type Family = z.infer<typeof familySchema>;

export const lineageFileSchema = z.object({
  note: z.string(),
  checked: z.string(),
  people: z.array(lineagePersonSchema),
  families: z.array(familySchema),
  relations: z.array(familyRelationSchema),
});
export type LineageFile = z.infer<typeof lineageFileSchema>;

export const COLLECTIONS: Record<string, { name: string; tagline: string }> = {
  "x-men-bloodlines": {
    name: "X-Men Bloodlines",
    tagline: "Magneto's family, the Summers brothers, Xavier and Raven, Logan and Laura, and the Summers family of X-Men '97. Separate families, never joined.",
  },
};

export const LINEAGE: LineageFile = lineageFileSchema.parse(file);

// ---------------------------------------------------------------- people

/** A family member with everything the page needs, merged from the character record when there is one. */
export type LineagePerson = {
  id: string;
  name: string;
  alias: string | null;
  actor: string | null;
  universe: string;
  character: string | null;
  identity: string | null;
  died: string | null;
  note: string | null;
  bio: string | null;
  appearances: string[];
  image: { src: string; page: string; credit: string } | null;
};

type CharacterLike = { id: string; name: string; alias: string | null; actors: string[]; bio: string; appearances: string[] };

/** Character names carry a universe suffix ("Peter Parker (Raimi universe)"); the tree already shows the universe. */
const bareName = (n: string) => n.replace(/\s*\((?:[^)]*universe|Spider-Noir)\)$/i, "");

export function resolvePeople(characters: CharacterLike[], file: LineageFile = LINEAGE): LineagePerson[] {
  const byId = new Map(characters.map((c) => [c.id, c]));
  return file.people.map((p) => {
    const c = p.character ? byId.get(p.character) : undefined;
    if (p.character && !c) throw new Error(`lineage: ${p.id} points at missing character ${p.character}`);
    const projects = file.relations.filter((r) => r.from === p.id || r.to === p.id).map((r) => r.project);
    return {
      id: p.id,
      name: p.name ?? bareName(c!.name),
      alias: p.alias ?? c?.alias ?? null,
      actor: p.actor ?? c?.actors[0] ?? null,
      universe: p.universe,
      character: c?.id ?? null,
      identity: p.identity ?? null,
      died: p.died ?? null,
      note: p.note ?? null,
      bio: c?.bio ?? null,
      appearances: c ? c.appearances : [...new Set(projects)],
      image: p.image ? { src: p.image.src, page: p.image.page, credit: p.image.credit } : null,
    };
  });
}

// ---------------------------------------------------------------- relationship styles

/** How a relationship is drawn. "disputed" overrides the type when the relationship is not confirmed. */
export const EDGE_STYLES = ["biological", "adoptive", "marriage", "partner", "sibling", "clone", "disputed"] as const;
export type EdgeStyle = (typeof EDGE_STYLES)[number];

export const EDGE_STYLE_LABEL: Record<EdgeStyle, string> = {
  biological: "Biological parent and child",
  adoptive: "Adoptive or raised by",
  marriage: "Marriage",
  partner: "Partners",
  sibling: "Siblings",
  clone: "Clone or genetic source",
  disputed: "Unconfirmed or disputed",
};

export const edgeStyleOf = (r: Pick<FamilyRelation, "type" | "confidence">): EdgeStyle =>
  r.confidence !== "confirmed"
    ? "disputed"
    : ({ parent: "biological", adoptive: "adoptive", spouse: "marriage", partner: "partner", sibling: "sibling", clone: "clone" } as const)[r.type];

/** Relationships that place `to` one generation below `from`. */
export const isDescent = (r: Pick<FamilyRelation, "type" | "descent">) => r.type === "parent" || r.type === "adoptive" || (r.type === "clone" && !!r.descent);

const DEFAULT_LABEL: Record<FamilyRelationType, string> = {
  parent: "Parent",
  adoptive: "Raised by",
  spouse: "Married",
  partner: "Partners",
  sibling: "Siblings",
  clone: "Clone",
};
export const relationLabel = (r: FamilyRelation) => r.label ?? DEFAULT_LABEL[r.type];

/** How `a` relates to `b` along relationship `r`, in words ("child of", "married to"…). */
export function relationPhrase(r: FamilyRelation, a: string): string {
  const forward = r.from === a;
  switch (r.type) {
    case "parent":
      return forward ? "parent of" : "child of";
    case "adoptive":
      return forward ? "adoptive parent of" : "raised by";
    case "spouse":
      return "married to";
    case "partner":
      return "partner of";
    case "sibling":
      return "sibling of";
    case "clone":
      return forward ? "genetic source of" : "clone of";
  }
}

// ---------------------------------------------------------------- family queries

export const familyRelations = (members: Iterable<string>, relations: FamilyRelation[] = LINEAGE.relations) => {
  const set = new Set(members);
  return relations.filter((r) => set.has(r.from) && set.has(r.to));
};

/** Everyone below `id` through parent, adoptive and descent-clone relationships. */
export function descendantsOf(id: string, relations: FamilyRelation[]): Set<string> {
  const out = new Set<string>();
  const stack = [id];
  while (stack.length) {
    const a = stack.pop()!;
    for (const r of relations) if (isDescent(r) && r.from === a && !out.has(r.to)) {
        out.add(r.to);
        stack.push(r.to);
      }
  }
  out.delete(id);
  return out;
}

export function ancestorsOf(id: string, relations: FamilyRelation[]): Set<string> {
  const out = new Set<string>();
  const stack = [id];
  while (stack.length) {
    const a = stack.pop()!;
    for (const r of relations) if (isDescent(r) && r.to === a && !out.has(r.from)) {
        out.add(r.from);
        stack.push(r.from);
      }
  }
  out.delete(id);
  return out;
}

/** Ancestors (negative) or descendants (positive) of `id`, grouped by how many generations away they are. */
export function generationsAway(id: string, relations: FamilyRelation[], direction: "up" | "down"): string[][] {
  const levels: string[][] = [];
  const seen = new Set([id]);
  let frontier = [id];
  while (frontier.length) {
    const next: string[] = [];
    for (const a of frontier)
      for (const r of relations) {
        if (!isDescent(r)) continue;
        const b = direction === "up" ? (r.to === a ? r.from : null) : r.from === a ? r.to : null;
        if (b && !seen.has(b)) {
          seen.add(b);
          next.push(b);
        }
      }
    if (next.length) levels.push(next);
    frontier = next;
  }
  return levels;
}

/**
 * Members still shown when some branches are collapsed: a collapsed person's descendants are hidden,
 * then anyone whose only relatives are hidden (a hidden child's other parent, say) goes with them.
 */
export function visibleMembers(family: Pick<Family, "members" | "focus">, relations: FamilyRelation[], collapsed: Iterable<string>): string[] {
  const rels = familyRelations(family.members, relations);
  const hidden = new Set<string>();
  for (const c of collapsed) for (const d of descendantsOf(c, rels)) hidden.add(d);
  for (const c of collapsed) hidden.delete(c);
  let changed = true;
  while (changed) {
    changed = false;
    for (const m of family.members) {
      if (hidden.has(m) || m === family.focus) continue;
      const linked = rels.filter((r) => r.from === m || r.to === m).map((r) => (r.from === m ? r.to : r.from));
      if (linked.length && linked.every((x) => hidden.has(x))) {
        hidden.add(m);
        changed = true;
      }
    }
  }
  return family.members.filter((m) => !hidden.has(m));
}

export type PersonRelatives = {
  parents: { id: string; rel: FamilyRelation }[];
  children: { id: string; rel: FamilyRelation }[];
  adoptiveParents: { id: string; rel: FamilyRelation }[];
  adoptedChildren: { id: string; rel: FamilyRelation }[];
  partners: { id: string; rel: FamilyRelation }[];
  siblings: { id: string; label: string; rel: FamilyRelation | null }[];
  genetic: { id: string; rel: FamilyRelation }[];
};

/** Every recorded relative of `id`; siblings also include people who share a parent. */
export function relativesOf(id: string, relations: FamilyRelation[]): PersonRelatives {
  const mine = relations.filter((r) => r.from === id || r.to === id);
  const other = (r: FamilyRelation) => (r.from === id ? r.to : r.from);
  const pick = (f: (r: FamilyRelation) => boolean) => mine.filter(f).map((r) => ({ id: other(r), rel: r }));
  const parentsOf = (x: string, type: FamilyRelationType) => new Set(relations.filter((r) => r.type === type && r.to === x).map((r) => r.from));

  const siblings = new Map<string, { id: string; label: string; rel: FamilyRelation | null }>();
  for (const r of mine.filter((r) => r.type === "sibling")) siblings.set(other(r), { id: other(r), label: r.label ?? "Sibling", rel: r });
  const bio = parentsOf(id, "parent");
  const raised = parentsOf(id, "adoptive");
  for (const r of relations) {
    if (r.to === id || !(r.type === "parent" || r.type === "adoptive")) continue;
    if (!(bio.has(r.from) || raised.has(r.from)) || siblings.has(r.to)) continue;
    const theirBio = parentsOf(r.to, "parent");
    const shared = [...bio].filter((p) => theirBio.has(p)).length;
    // "Half-sibling" only when both parents of each are known and exactly one is shared.
    const label = shared === 0 ? "Sibling (raised together)" : shared === 1 && bio.size === 2 && theirBio.size === 2 ? "Half-sibling" : "Sibling";
    siblings.set(r.to, { id: r.to, label, rel: null });
  }

  return {
    parents: pick((r) => r.type === "parent" && r.to === id),
    children: pick((r) => r.type === "parent" && r.from === id),
    adoptiveParents: pick((r) => r.type === "adoptive" && r.to === id),
    adoptedChildren: pick((r) => r.type === "adoptive" && r.from === id),
    partners: pick((r) => r.type === "spouse" || r.type === "partner"),
    siblings: [...siblings.values()],
    genetic: pick((r) => r.type === "clone"),
  };
}

/**
 * Shortest chain of recorded relationships between two people. Only relationships within one
 * universe exist, so people from different continuities are never connected.
 */
export function connectionPath(a: string, b: string, relations: FamilyRelation[]): { from: string; to: string; rel: FamilyRelation }[] | null {
  if (a === b) return [];
  const prev = new Map<string, { from: string; rel: FamilyRelation }>();
  const seen = new Set([a]);
  const queue = [a];
  while (queue.length) {
    const x = queue.shift()!;
    for (const r of relations) {
      const y = r.from === x ? r.to : r.to === x ? r.from : null;
      if (!y || seen.has(y)) continue;
      seen.add(y);
      prev.set(y, { from: x, rel: r });
      if (y === b) {
        const path: { from: string; to: string; rel: FamilyRelation }[] = [];
        for (let cur = b; cur !== a; ) {
          const p = prev.get(cur)!;
          path.unshift({ from: p.from, to: cur, rel: p.rel });
          cur = p.from;
        }
        return path;
      }
      queue.push(y);
    }
  }
  return null;
}

// ---------------------------------------------------------------- layout

/** Node box and spacing, in tree coordinates (pixels at zoom 1). */
export const NODE_W = 150;
export const NODE_H = 164;
/** Centre of the portrait inside a node; marriage lines are drawn at this height. */
export const PORTRAIT_Y = 46;
export const PORTRAIT_R = 38;
/** Gap between neighbouring nodes, and the wider gap inside a couple (room for the marriage line). */
export const GAP = 30;
export const COUPLE_GAP = 54;
/** Vertical gap between generations, where parent-to-child lines run. */
export const ROW_GAP = 116;
export const ROW = NODE_H + ROW_GAP;

export type LaidNode = { id: string; x: number; y: number; gen: number };
export type LaidEdge = {
  id: string;
  d: string;
  style: EdgeStyle;
  /** People this line connects (both parents and the child for a shared line). */
  people: string[];
  rels: FamilyRelation[];
  /** Whether it runs parent-to-child (used for ancestry highlighting). */
  descent: boolean;
  label: string;
  labelAt: { x: number; y: number };
};
export type FamilyLayout = {
  nodes: LaidNode[];
  edges: LaidEdge[];
  width: number;
  height: number;
  /** Generation rows, top to bottom; `relative` counts from the family's focus (0 = focus's generation). */
  rows: { gen: number; y: number; relative: number | null }[];
};

/** Isotonic regression (pool adjacent violators): the non-decreasing sequence closest to `v`. */
function isotonic(v: number[]): number[] {
  const blocks: { sum: number; n: number }[] = [];
  for (const x of v) {
    blocks.push({ sum: x, n: 1 });
    while (blocks.length > 1 && blocks.at(-2)!.sum / blocks.at(-2)!.n > blocks.at(-1)!.sum / blocks.at(-1)!.n) {
      const b = blocks.pop()!;
      blocks.at(-1)!.sum += b.sum;
      blocks.at(-1)!.n += b.n;
    }
  }
  return blocks.flatMap((b) => Array<number>(b.n).fill(b.sum / b.n));
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/**
 * Lays a family out in generation rows.
 *  - Generations come from parent/adoptive/descent-clone relationships; spouses, partners and siblings share a row.
 *  - Couples (spouses and partners) are kept side by side as one unit.
 *  - Units are ordered and positioned by alternating passes that pull children under their parents and
 *    parents over their children; positions in a row are solved with isotonic regression, so nodes never
 *    overlap and keep their order while staying as close as possible to where they want to be.
 */
export function layoutFamily(memberIds: string[], allRelations: FamilyRelation[], focus: string): FamilyLayout {
  const ids = [...new Set(memberIds)];
  const set = new Set(ids);
  const rels = allRelations.filter((r) => set.has(r.from) && set.has(r.to));

  // Generations: breadth-first from the focus (then any unconnected member).
  const gen = new Map<string, number>();
  const discovery = new Map<string, number>();
  const adj = new Map<string, { to: string; d: number }[]>(ids.map((i) => [i, []]));
  for (const r of rels) {
    const d = isDescent(r) ? 1 : 0;
    adj.get(r.from)!.push({ to: r.to, d });
    adj.get(r.to)!.push({ to: r.from, d: -d });
  }
  for (const start of [focus, ...ids].filter((i) => set.has(i))) {
    if (gen.has(start)) continue;
    gen.set(start, 0);
    discovery.set(start, discovery.size);
    const queue = [start];
    while (queue.length) {
      const a = queue.shift()!;
      for (const { to, d } of adj.get(a)!)
        if (!gen.has(to)) {
          gen.set(to, gen.get(a)! + d);
          discovery.set(to, discovery.size);
          queue.push(to);
        }
    }
  }
  const minGen = Math.min(...gen.values());
  for (const [k, v] of gen) gen.set(k, v - minGen);
  const gens = [...new Set(gen.values())].sort((a, b) => a - b);

  // Couples: spouses and partners in the same row form a unit, ordered along the chain of partners.
  const parentOf = new Map<string, string>(ids.map((i) => [i, i]));
  const find = (x: string): string => (parentOf.get(x) === x ? x : find(parentOf.get(x)!));
  const couple = (r: FamilyRelation) => (r.type === "spouse" || r.type === "partner") && gen.get(r.from) === gen.get(r.to);
  for (const r of rels.filter(couple)) parentOf.set(find(r.from), find(r.to));
  const groups = new Map<string, string[]>();
  for (const i of ids.sort((a, b) => discovery.get(a)! - discovery.get(b)!)) groups.set(find(i), [...(groups.get(find(i)) ?? []), i]);
  const units: string[][] = [...groups.values()].map((members) => {
    if (members.length < 3) return members;
    const links = rels.filter((r) => couple(r) && members.includes(r.from) && members.includes(r.to));
    const degree = (m: string) => links.filter((r) => r.from === m || r.to === m).length;
    const order = [members.find((m) => degree(m) === 1) ?? members[0]];
    while (order.length < members.length) {
      const last = order.at(-1)!;
      const next = links.map((r) => (r.from === last ? r.to : r.to === last ? r.from : null)).find((m) => m && !order.includes(m));
      order.push(next ?? members.find((m) => !order.includes(m))!);
    }
    return order;
  });

  const unitsByGen = new Map<number, string[][]>(gens.map((g) => [g, []]));
  for (const u of units) unitsByGen.get(gen.get(u[0])!)!.push(u);
  const parents = new Map<string, string[]>(ids.map((i) => [i, rels.filter((r) => isDescent(r) && r.to === i).map((r) => r.from)]));
  const children = new Map<string, string[]>(ids.map((i) => [i, rels.filter((r) => isDescent(r) && r.from === i).map((r) => r.to)]));
  const sameRow = new Map<string, string[]>(
    ids.map((i) => [i, rels.filter((r) => (r.type === "sibling" || r.type === "clone") && !isDescent(r) && (r.from === i || r.to === i)).map((r) => (r.from === i ? r.to : r.from))]),
  );

  const unitWidth = (u: string[]) => u.length * NODE_W + (u.length - 1) * COUPLE_GAP;
  const slot = (k: number) => k * (NODE_W + COUPLE_GAP) + NODE_W / 2;
  const x = new Map<string, number>();

  // Initial positions: discovery order.
  for (const g of gens) {
    let left = 0;
    for (const u of unitsByGen.get(g)!) {
      u.forEach((m, k) => x.set(m, left + slot(k)));
      left += unitWidth(u) + GAP;
    }
  }

  const place = (g: number, want: (m: string) => number | null) => {
    const row = unitsByGen.get(g)!;
    const desired = row.map((u) => {
      // Orient a couple so the member pulled left sits on the left.
      const ends = [want(u[0]), want(u.at(-1)!)];
      if (u.length > 1 && ends[0] !== null && ends[1] !== null && ends[0] > ends[1]) u.reverse();
      const lefts = u.map((m, k) => {
        const w = want(m);
        return w === null ? null : w - slot(k);
      });
      const known = lefts.filter((l): l is number => l !== null);
      return mean(known) ?? x.get(u[0])! - NODE_W / 2;
    });
    // Sort units by where they want to be (ties keep the current order).
    const order = row.map((u, i) => ({ u, d: desired[i], cur: x.get(u[0])! })).sort((a, b) => a.d - b.d || a.cur - b.cur);
    row.splice(0, row.length, ...order.map((o) => o.u));
    // Solve left edges: keep the order, never overlap, stay closest to the desired positions.
    const offsets: number[] = [];
    let acc = 0;
    for (const o of order) {
      offsets.push(acc);
      acc += unitWidth(o.u) + GAP;
    }
    const solved = isotonic(order.map((o, i) => o.d - offsets[i])).map((v, i) => v + offsets[i]);
    order.forEach((o, i) => o.u.forEach((m, k) => x.set(m, solved[i] + slot(k))));
  };

  const pull = (from: Map<string, string[]>, fallback: Map<string, string[]>) => (m: string) =>
    mean(from.get(m)!.map((p) => x.get(p)!)) ?? mean(sameRow.get(m)!.map((s) => x.get(s)!)) ?? mean(fallback.get(m)!.map((p) => x.get(p)!));

  for (let pass = 0; pass < 6; pass++) {
    const down = pass % 2 === 0;
    for (const g of down ? gens : [...gens].reverse()) place(g, down ? pull(parents, children) : pull(children, parents));
  }
  // Finish with a downward pass so children sit under their parents.
  for (const g of gens) place(g, pull(parents, children));

  const minX = Math.min(...[...x.values()].map((v) => v - NODE_W / 2));
  const nodes: LaidNode[] = ids.map((id) => ({ id, x: x.get(id)! - minX, y: gen.get(id)! * ROW, gen: gen.get(id)! }));
  const at = new Map(nodes.map((n) => [n.id, n]));
  const width = Math.max(...nodes.map((n) => n.x + NODE_W / 2));
  const height = (gens.at(-1)! + 1) * ROW - ROW_GAP;
  const unitOf = new Map<string, string[]>();
  for (const u of units) for (const m of u) unitOf.set(m, u);
  const adjacent = (a: string, b: string) => {
    const u = unitOf.get(a)!;
    return u.includes(b) && Math.abs(u.indexOf(a) - u.indexOf(b)) === 1;
  };

  // ---- edges
  const edges: LaidEdge[] = [];
  const r10 = 10;
  const elbow = (ox: number, oy: number, ly: number, cx: number, cy: number) => {
    if (Math.abs(cx - ox) < 1) return `M ${ox} ${oy} V ${cy}`;
    const s = Math.sign(cx - ox);
    const r = Math.min(r10, Math.abs(cx - ox) / 2);
    return `M ${ox} ${oy} V ${ly - r} Q ${ox} ${ly} ${ox + s * r} ${ly} H ${cx - s * r} Q ${cx} ${ly} ${cx} ${ly + r} V ${cy}`;
  };

  // Parent-to-child lines, one per child and line style; a couple shares one line from the middle of their marriage line.
  type Drop = { child: string; style: EdgeStyle; rels: FamilyRelation[]; ox: number; oy: number; from: string[] };
  const drops: Drop[] = [];
  const descent = rels.filter(isDescent);
  for (const child of ids) {
    const byStyle = new Map<EdgeStyle, FamilyRelation[]>();
    for (const r of descent.filter((r) => r.to === child)) byStyle.set(edgeStyleOf(r), [...(byStyle.get(edgeStyleOf(r)) ?? []), r]);
    for (const [style, rs] of byStyle) {
      const [a, b] = rs.map((r) => r.from);
      if (rs.length === 2 && adjacent(a, b)) {
        const na = at.get(a)!;
        const nb = at.get(b)!;
        drops.push({ child, style, rels: rs, ox: (na.x + nb.x) / 2, oy: na.y + PORTRAIT_Y, from: [a, b] });
      } else
        for (const r of rs) {
          const p = at.get(r.from)!;
          drops.push({ child, style, rels: [r], ox: p.x, oy: p.y + NODE_H, from: [r.from] });
        }
    }
  }
  // Lanes: lines from different parents that would share a horizontal run get their own height.
  for (const g of gens) {
    const inGap = drops.filter((d) => at.get(d.child)!.gen === g + 1);
    const origins = new Map<string, { min: number; max: number; items: Drop[] }>();
    for (const d of inGap) {
      const key = `${d.from.join("+")}`;
      const cx = at.get(d.child)!.x;
      const o = origins.get(key) ?? { min: d.ox, max: d.ox, items: [] };
      o.min = Math.min(o.min, cx);
      o.max = Math.max(o.max, cx);
      o.items.push(d);
      origins.set(key, o);
    }
    const lanes: number[] = []; // right end of the last run in each lane
    const assigned = [...origins.values()].sort((a, b) => a.min - b.min).map((o) => {
      let lane = lanes.findIndex((end) => end < o.min - 14);
      if (lane === -1) lane = lanes.push(-Infinity) - 1;
      lanes[lane] = o.max;
      return { o, lane };
    });
    const top = g * ROW + NODE_H;
    for (const { o, lane } of assigned)
      for (const d of o.items) {
        const c = at.get(d.child)!;
        const ly = top + (ROW_GAP * (lane + 1)) / (lanes.length + 1);
        edges.push({
          id: `${d.from.join("+")}>${d.child}:${d.style}`,
          d: elbow(d.ox, d.oy, ly, c.x, c.y + PORTRAIT_Y - PORTRAIT_R),
          style: d.style,
          people: [...d.from, d.child],
          rels: d.rels,
          descent: true,
          label: d.rels.map(relationLabel).find((l) => l !== "Parent") ?? "Parent and child",
          labelAt: { x: c.x, y: c.y - 12 },
        });
      }
  }

  // Same-row relationships: straight (double for marriage) between neighbours, an arc above otherwise.
  const sharesParent = (a: string, b: string) => parents.get(a)!.some((p) => parents.get(b)!.includes(p));
  for (const r of rels.filter((r) => !isDescent(r))) {
    if (r.type === "sibling" && sharesParent(r.from, r.to)) continue; // already shown by the shared parent line
    const [a, b] = [at.get(r.from)!, at.get(r.to)!].sort((p, q) => p.x - q.x);
    const y = a.y + PORTRAIT_Y;
    const style = edgeStyleOf(r);
    let d: string;
    let labelAt: { x: number; y: number };
    if ((r.type === "spouse" || r.type === "partner") && adjacent(a.id, b.id)) {
      const x1 = a.x + PORTRAIT_R + 6;
      const x2 = b.x - PORTRAIT_R - 6;
      d = style === "marriage" ? `M ${x1} ${y - 3} H ${x2} M ${x1} ${y + 3} H ${x2}` : `M ${x1} ${y} H ${x2}`;
      labelAt = { x: (a.x + b.x) / 2, y: y - 14 };
    } else {
      const top = a.y + PORTRAIT_Y - PORTRAIT_R - 2;
      const lift = Math.min(46, 22 + (b.x - a.x) / 30);
      d = `M ${a.x} ${top} C ${a.x} ${top - lift} ${b.x} ${top - lift} ${b.x} ${top}`;
      labelAt = { x: (a.x + b.x) / 2, y: top - lift * 0.75 - 6 };
    }
    edges.push({ id: `${r.from}~${r.to}:${r.type}`, d, style, people: [r.from, r.to], rels: [r], descent: false, label: relationLabel(r), labelAt });
  }

  const focusGen = gen.get(focus);
  return {
    nodes,
    edges,
    width,
    height,
    rows: gens.map((g) => ({ gen: g, y: g * ROW, relative: focusGen === undefined ? null : g - focusGen })),
  };
}

/** Name for a generation row, counted from the family's focus. */
export function generationName(relative: number | null): string {
  if (relative === null) return "Generation";
  return (
    {
      [-2]: "Grandparents",
      [-1]: "Parents",
      0: "Focus generation",
      1: "Children",
      2: "Grandchildren",
    } as Record<number, string>
  )[relative] ?? (relative < 0 ? "Ancestors" : "Descendants");
}
