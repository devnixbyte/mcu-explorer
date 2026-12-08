import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ancestorsOf,
  COLLECTIONS,
  connectionPath,
  descendantsOf,
  familyRelations,
  isDescent,
  layoutFamily,
  LINEAGE,
  NODE_W,
  relativesOf,
  resolvePeople,
  visibleMembers,
} from "../src/lib/legacy-lineage";
import { rawData } from "../src/lib/raw";
import { buildDataset } from "../src/lib/schema";

describe("Legacy & Lineage data", () => {
  const data = buildDataset(rawData);
  const projects = new Set(data.projects.map((p) => p.id));
  const universes = new Set(data.universes.map((u) => u.id));
  const people = new Map(LINEAGE.people.map((p) => [p.id, p]));

  it("people are unique, link to real characters and never duplicate one", () => {
    expect(people.size).toBe(LINEAGE.people.length);
    const linked = LINEAGE.people.filter((p) => p.character).map((p) => p.character);
    expect(new Set(linked).size).toBe(linked.length);
    const resolved = resolvePeople(data.characters);
    expect(resolved).toHaveLength(LINEAGE.people.length);
    // A lineage-only person must not be someone who already has a character record.
    const characterNames = new Set(data.characters.map((c) => `${c.name}|${c.universe}`));
    for (const p of LINEAGE.people.filter((p) => !p.character)) expect(characterNames.has(`${p.name}|${p.universe}`), p.id).toBe(false);
    for (const p of LINEAGE.people) expect(universes.has(p.universe), `${p.id}: ${p.universe}`).toBe(true);
  });

  it("every relationship is shown in a real project and stays inside one universe", () => {
    for (const r of LINEAGE.relations) {
      const a = people.get(r.from);
      const b = people.get(r.to);
      expect(a && b, `${r.from} → ${r.to}`).toBeTruthy();
      expect(a!.universe, `${r.from} → ${r.to} mixes continuities`).toBe(b!.universe);
      expect(projects.has(r.project), `${r.from} → ${r.to}: ${r.project}`).toBe(true);
      expect(r.from).not.toBe(r.to);
    }
    const keys = LINEAGE.relations.map((r) => [r.from, r.to, r.type].join("|"));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("each family has one universe, real members, a focus and is connected", () => {
    for (const f of LINEAGE.families) {
      expect(universes.has(f.universe), f.id).toBe(true);
      expect(f.members).toContain(f.focus);
      for (const m of f.members) expect(people.get(m)?.universe, `${f.id}: ${m}`).toBe(f.universe);
      // Connected: everyone reachable from the focus.
      const rels = familyRelations(f.members);
      for (const m of f.members) expect(connectionPath(f.focus, m, rels), `${f.id}: ${m} unconnected`).not.toBeNull();
    }
  });

  it("descent never loops and generations are consistent", () => {
    for (const f of LINEAGE.families) {
      const rels = familyRelations(f.members);
      for (const m of f.members) expect(descendantsOf(m, rels).has(m)).toBe(false);
      const { nodes } = layoutFamily(f.members, rels, f.focus);
      const gen = new Map(nodes.map((n) => [n.id, n.gen]));
      for (const r of rels) {
        const d = gen.get(r.to)! - gen.get(r.from)!;
        expect(d, `${f.id}: ${r.from} → ${r.to} (${r.type})`).toBe(isDescent(r) ? 1 : 0);
      }
    }
  });

  it("every person has a stored picture of the character, with its source", () => {
    for (const p of LINEAGE.people) {
      expect(p.image, p.id).toBeDefined();
      expect(p.image!.src).toBe(`/artwork/characters/${p.id}.webp`);
      expect(existsSync(`public${p.image!.src}`), p.id).toBe(true);
      expect(p.image!.page).toMatch(/^https:\/\/[a-z-]+\.fandom\.com\/wiki\//);
    }
  });

  it("identity links join versions of one person across different continuities only", () => {
    const byIdentity = new Map<string, string[]>();
    for (const p of LINEAGE.people) if (p.identity) byIdentity.set(p.identity, [...(byIdentity.get(p.identity) ?? []), p.universe]);
    for (const [identity, us] of byIdentity) {
      expect(us.length, identity).toBeGreaterThan(1);
      expect(new Set(us).size, `${identity} has two versions in one universe`).toBe(us.length);
    }
  });

  it("records the featured families the page promises", () => {
    const featured = LINEAGE.families.filter((f) => f.featured).map((f) => f.id);
    for (const id of ["maximoff", "stark", "asgard", "richards-storm", "summers-97", "parker-raimi", "magneto-fox"]) expect(featured).toContain(id);
  });

  it("collections group families without merging them", () => {
    for (const f of LINEAGE.families) if (f.collection) expect(COLLECTIONS[f.collection], f.id).toBeDefined();
    expect(LINEAGE.families.filter((f) => f.collection === "x-men-bloodlines").length).toBeGreaterThan(3);
  });

  it("known relationships come out right", () => {
    const rels = LINEAGE.relations;
    expect(ancestorsOf("morgan-stark", rels)).toEqual(new Set(["tony-stark", "pepper-potts", "howard-stark", "maria-stark"]));
    expect(descendantsOf("aisha", rels)).toEqual(new Set(["sana-ali", "muneeba-khan", "kamala-khan", "aamir-khan"]));
    const loki = relativesOf("loki", rels);
    expect(loki.parents.map((p) => p.id)).toEqual(["laufey"]);
    expect(loki.adoptiveParents.map((p) => p.id).sort()).toEqual(["frigga", "odin"]);
    expect(loki.siblings.map((s) => s.id).sort()).toEqual(["hela", "thor"]);
    expect(relativesOf("natasha-romanoff", rels).siblings.map((s) => s.id)).toEqual(["yelena-belova"]);
    expect(relativesOf("madelyne-pryor", rels).genetic.map((g) => g.id)).toEqual(["jean-grey-97"]);
    // Different continuities are never connected.
    expect(connectionPath("peter-parker", "peter-parker-raimi", rels)).toBeNull();
    expect(connectionPath("morgan-stark", "howard-stark", rels)?.length).toBe(2);
  });
});

describe("family tree layout", () => {
  const overlaps = (nodes: { x: number; y: number }[]) => {
    for (let i = 0; i < nodes.length; i++)
      for (let j = i + 1; j < nodes.length; j++)
        if (nodes[i].y === nodes[j].y && Math.abs(nodes[i].x - nodes[j].x) < NODE_W + 20) return true;
    return false;
  };

  it("never overlaps nodes, for every family and with any one branch collapsed", () => {
    for (const f of LINEAGE.families) {
      const rels = familyRelations(f.members);
      const states = [[], ...f.members.filter((m) => descendantsOf(m, rels).size).map((m) => [m])];
      for (const collapsed of states) {
        const visible = visibleMembers(f, rels, collapsed);
        const layout = layoutFamily(visible, rels, f.focus);
        expect(layout.nodes).toHaveLength(visible.length);
        expect(overlaps(layout.nodes), `${f.id} collapsed ${collapsed}`).toBe(false);
        for (const n of layout.nodes) expect(Number.isFinite(n.x) && Number.isFinite(n.y), `${f.id}: ${n.id}`).toBe(true);
        for (const e of layout.edges) expect(e.d, `${f.id}: ${e.id}`).not.toMatch(/NaN|undefined/);
      }
    }
  });

  it("puts children below parents and couples side by side", () => {
    const f = LINEAGE.families.find((x) => x.id === "stark")!;
    const { nodes, edges } = layoutFamily(f.members, familyRelations(f.members), f.focus);
    const at = Object.fromEntries(nodes.map((n) => [n.id, n]));
    expect(at["tony-stark"].y).toBeGreaterThan(at["howard-stark"].y);
    expect(at["morgan-stark"].y).toBeGreaterThan(at["tony-stark"].y);
    expect(at["pepper-potts"].y).toBe(at["tony-stark"].y);
    expect(Math.abs(at["pepper-potts"].x - at["tony-stark"].x)).toBeLessThan(NODE_W * 1.6);
    // Morgan sits under her parents.
    expect(Math.abs(at["morgan-stark"].x - (at["tony-stark"].x + at["pepper-potts"].x) / 2)).toBeLessThan(2);
    // One shared line from the couple to Morgan, and the marriage drawn as a double line.
    expect(edges.filter((e) => e.people.includes("morgan-stark"))).toHaveLength(1);
    expect(edges.find((e) => e.style === "marriage" && e.people.includes("pepper-potts"))?.d.match(/M/g)).toHaveLength(2);
  });

  it("collapsing a branch hides its descendants and anyone only linked to them", () => {
    const f = LINEAGE.families.find((x) => x.id === "asgard")!;
    const rels = familyRelations(f.members);
    const visible = visibleMembers(f, rels, ["odin"]);
    expect(visible).toContain("odin");
    expect(visible).toContain("frigga");
    expect(visible).not.toContain("loki");
    expect(visible).not.toContain("laufey");
    expect(visible).not.toContain("love");
  });
});
