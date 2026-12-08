/**
 * Builds the research audit report from the recorded data — history, review queue and
 * verification results — so the report can never drift from what was actually changed.
 * Run: pnpm audit-report   →   docs/research-audit-2026-11-14.md
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { CONFIDENCE_LABEL, CONTINUITY_LABEL, formatDate, STATUS_LABEL } from "../src/lib/derive";
import { rawData } from "../src/lib/raw";
import { buildDataset, isOut } from "../src/lib/schema";

const data = buildDataset(rawData);
const P = new Map(data.projects.map((p) => [p.id, p]));
const title = (id: string) => P.get(id)?.title ?? id;
const src = new Map(data.sources.map((s) => [s.id, s]));
const link = (s?: string) => {
  if (!s) return "";
  const known = src.get(s);
  if (known) return `[${known.label}](${known.url})`;
  return s.startsWith("http")
    ? `[${decodeURIComponent(new URL(s).pathname.split("/").pop()!.replace(/_/g, " "))}](${s})`
    : s;
};
const audit = data.history.filter((h) => h.origin === "research-audit");
const syncs = data.history.filter((h) => h.origin === "sync");
const added = audit.filter((h) => h.entity === "project" && h.kind === "added" && P.has(h.ref));
const addedIds = new Set(added.map((h) => h.ref));
const lines: string[] = [];
const out = (...l: string[]) => lines.push(...l);

const episodes = data.seasons.reduce((n, s) => n + s.episodes.length, 0);
const checks = Object.values(data.verification.projects).flatMap((p) => Object.values(p.checks));

out(
  "# MCU Explorer — research audit",
  "",
  `Research cut-off: **14 November 2026**. Generated from the data on ${formatDate(new Date().toISOString().slice(0, 10))} by \`pnpm audit-report\`.`,
  "",
  "## Summary",
  "",
  `- **${data.projects.length} projects** (${data.projects.length - added.length} retained, ${added.length} added), **${data.seasons.length} seasons**, **${episodes} episodes**, **${data.characters.length} characters**, **${data.connections.length} relationships**.`,
  `- Automated reference check: ${Object.keys(data.verification.projects).length} projects checked on ${data.verification.checked ? formatDate(data.verification.checked) : "—"}; ${checks.filter((c) => c.status === "match").length} facts matched, ${checks.filter((c) => c.status === "mismatch").length} differ.`,
  `- ${audit.length} changes recorded by the audit, ${syncs.length} by automated refreshes. Open review items: ${data.review.conflicts.length} conflicts, ${data.review.candidates.length} new-title candidates, ${data.review.unverified.length} unverified claims.`,
  "",
  "### Method",
  "",
  "1. Every existing project was matched to its English Wikipedia article and checked automatically (release date, runtime, director credit, episode count) through the MediaWiki API.",
  "2. The current slate was researched in trade and entertainment press (Variety, Deadline, GamesRadar+, TheWrap and others), cross-checked against the reference articles that cite official announcements.",
  "3. Marvel.com, the first-priority source, refuses automated clients (HTTP 403), so official pages are cited by hand rather than machine-checked. Claims that rest only on secondary sources are marked as such and listed below.",
  "4. Every change was written to `data/history.json` with its previous value, new value and source.",
  "",
);

out("## 1. Existing projects retained", "");
const retained = data.projects.filter((p) => !addedIds.has(p.id));
out(`All ${retained.length} projects in the previous database were kept; none were removed. Their current status:`, "");
const byStatus = new Map<string, string[]>();
for (const p of retained) byStatus.set(p.status, [...(byStatus.get(p.status) ?? []), p.title]);
for (const [s, list] of byStatus)
  out(`- **${STATUS_LABEL[s as keyof typeof STATUS_LABEL]}** (${list.length}): ${list.join(", ")}`);
out("");

out(
  "## 2. New projects added",
  "",
  "| Project | Type | Status | Release | Classification | Source |",
  "| --- | --- | --- | --- | --- | --- |",
);
for (const h of added) {
  const p = P.get(h.ref)!;
  const c = data.canon[p.id];
  const u = data.upcoming.find((x) => x.project === p.id);
  out(
    `| ${p.title} | ${p.type} | ${STATUS_LABEL[p.status]} | ${p.release ? formatDate(p.release) : (u?.window ?? "Release date not announced")} | ${CONTINUITY_LABEL[c.continuity]} · ${CONFIDENCE_LABEL[c.confidence]} | ${link(h.source)} |`,
  );
}
out("");

out("## 3. Incorrect information corrected", "");
const corrections = audit.filter((h) => h.entity !== "canon" && h.kind === "changed" && h.entity !== "connection");
for (const h of corrections)
  out(
    `- **${title(h.ref)}** — ${h.field}: \`${JSON.stringify(h.previous ?? null)}\` → \`${JSON.stringify(h.next)}\`${h.note ? `. ${h.note}` : ""} ${link(h.source)}`,
  );
const statusFixes = audit.filter((h) => h.kind === "status");
for (const h of statusFixes)
  out(`- **${title(h.ref)}** — status: ${h.previous} → ${h.next}${h.note ? `. ${h.note}` : ""}`);
const canonChanges = audit.filter((h) => h.entity === "canon");
out(
  "",
  `Canon model: all ${canonChanges.length} classifications moved from six canon categories to a continuity classification plus a confidence level. Notable reclassifications:`,
  "",
  "- Announced Marvel Studios films whose universe is not established (X-Men, Ghost Rider, Nova, Zodiac, Blade) are now *Canon Status Unclear*, not assumed MCU canon.",
  "- Sony's Madame Web and Kraven the Hunter: *Sony Spider-Man Universe · Unconfirmed* (no on-screen MCU link), while the Venom films and Morbius are *Officially connected*.",
  "- Legacy films whose characters appear in Deadpool & Wolverine's Void (Blade, Elektra, Fantastic Four 2005) are *Officially connected*; other legacy films are *Unconfirmed*.",
  "",
);

out("## 4. Series marked completed", "");
const completed = syncs.filter((h) => h.kind === "completed");
out(
  "Statuses were derived from imported episode lists: a series is completed only when every announced episode has aired.",
  "",
);
for (const h of completed) {
  const seasons = data.seasons.filter((s) => s.project === h.ref);
  const eps = seasons.reduce((n, s) => n + s.episodes.length, 0);
  const last = seasons
    .flatMap((s) => s.episodes.map((e) => e.date))
    .filter(Boolean)
    .sort()
    .at(-1);
  out(
    `- ${title(h.ref)} — ${seasons.length} season${seasons.length > 1 ? "s" : ""}, ${eps} episodes, last aired ${last ? formatDate(last) : "—"}`,
  );
}
const vq = data.seasons.find((s) => s.project === "visionquest")!;
out(
  "",
  `VisionQuest: ${vq.episodes.length} of ${vq.announcedEpisodes} episodes released; the finale, "${vq.episodes.at(-1)!.title}", aired ${formatDate(vq.episodes.at(-1)!.date)} at 6 p.m. Pacific (11 November in India). Status: completed. Part 3 of the WandaVision trilogy.`,
  "",
);

out(
  "## 5. Upcoming projects",
  "",
  "| Project | Status | Release | Production | Sources |",
  "| --- | --- | --- | --- | --- |",
);
for (const u of data.upcoming) {
  const p = P.get(u.project)!;
  if (isOut(p)) continue;
  out(
    `| ${p.title}${addedIds.has(p.id) ? " *(new)*" : ""} | ${STATUS_LABEL[p.status]} | ${p.release ? formatDate(p.release) : (u.window ?? "Release date not announced")} | ${u.production} | ${u.sources.map((s) => link(s)).join(", ")} |`,
  );
}
out("", "Also reported but without enough verified detail for an entry:", "");
for (const a of data.alsoListed) out(`- ${a.title} — ${a.note}`);
out("");

out("## 6. Relationships added or corrected", "");
const linksAdded = audit.filter((h) => h.entity === "connection");
for (const h of linksAdded) {
  const [from, to] = h.ref.split(">");
  out(`- ${title(from)} → ${title(to)} (${h.field}): ${String(h.next)} ${link(h.source)}`);
}
const byConf = new Map<string, number>();
for (const c of data.connections) byConf.set(c.confidence, (byConf.get(c.confidence) ?? 0) + 1);
out(
  "",
  `Every relationship now carries a confidence level and a supporting source. Distribution: ${[...byConf].map(([k, n]) => `${CONFIDENCE_LABEL[k as keyof typeof CONFIDENCE_LABEL]} ${n}`).join(", ")}.`,
  `Direct sequels were split out from story continuations (${data.connections.filter((c) => c.type === "sequel").length} links), and Civil War → Your Friendly Neighborhood Spider-Man is now an alternate-timeline link. Duplicate relationships: none (enforced by validation).`,
  "",
);

out("## 7. Unverified claims requiring manual review", "");
for (const u of data.review.unverified) out(`- **${title(u.ref)}** — ${u.claim}: ${u.reason}`);
out("", "Titles found in the reference's MCU categories that are not in the database:", "");
for (const c of data.review.candidates) out(`- ${c.title} — ${c.note}`);
if (data.review.conflicts.length) {
  out("", "Open conflicts with the reference:", "");
  for (const c of data.review.conflicts)
    out(
      `- ${c.ref} · ${c.field}: ours ${JSON.stringify(c.current)}, reference ${JSON.stringify(c.proposed)} — ${c.note}`,
    );
} else out("", "No open conflicts: every automatically checked fact matches the reference.");
out("");

mkdirSync("docs", { recursive: true });
writeFileSync("docs/research-audit-2026-11-14.md", lines.join("\n"));
console.log(`docs/research-audit-2026-11-14.md: ${lines.length} lines`);
