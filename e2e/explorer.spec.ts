import { expect, test, type Page } from "@playwright/test";

// Most tests run as a returning visitor (short loading screen); the "loading screen" tests below use
// fresh browser contexts to see the first-visit intro.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("mcu-explorer:intro-seen", "e2e");
    } catch {}
  });
});

const graphReady = (page: Page) =>
  expect(page.getByTestId("graph-canvas")).toHaveAttribute("data-ready", "true", { timeout: 20_000 });

test.describe("universe graph", () => {
  test("renders the graph and opens a project from the jump box", async ({ page, isMobile }) => {
    await page.goto("/");
    await graphReady(page);
    expect(await page.getByTestId("graph-canvas").locator("canvas").count()).toBeGreaterThan(0);

    if (isMobile) await page.getByRole("button", { name: /Search & filters/ }).click();
    await page.getByLabel("Jump to a project on the graph").fill("endgame");
    // Exact match: "Avengers: Endgame Encore" (2026) is also in the list.
    await page.getByRole("button", { name: /^Avengers: Endgame\s*2019$/ }).click();

    const panel = page.getByTestId("detail-panel");
    await expect(panel.getByRole("heading", { name: "Avengers: Endgame" })).toBeVisible();
    await expect(panel.getByText("MCU Sacred Timeline")).toBeVisible();
    await expect(panel.getByText("Officially confirmed").first()).toBeVisible();
    await expect(panel.getByText("Watch before")).toBeVisible();
    await expect(panel.getByRole("button", { name: /Avengers: Infinity War/ })).toBeVisible();
    await expect(page).toHaveURL(/focus=endgame/);

    // Walking the graph from the panel moves the selection.
    await panel.getByRole("button", { name: /Avengers: Infinity War/ }).click();
    await expect(
      page.getByTestId("detail-panel").getByRole("heading", { name: "Avengers: Infinity War" }),
    ).toBeVisible();
  });

  test("draws the server overview first, then hands over to the live graph with thumbnails", async ({ page, request }) => {
    // The overview is in the first HTML response, before any JavaScript runs.
    const html = await (await request.get("/")).text();
    expect(html).toContain('data-testid="graph-preview"');
    // The page no longer carries the change history or per-episode credits.
    expect(html.length).toBeLessThan(600_000);

    const images: string[] = [];
    page.on("request", (r) => r.resourceType() === "image" && images.push(r.url()));
    await page.goto("/");
    await graphReady(page);
    await expect(page.getByTestId("graph-preview")).toHaveCount(0);
    // The map loads graph-sized thumbnails, not full posters.
    expect(images.some((u) => u.includes("/artwork/thumbs/posters/"))).toBe(true);
    expect(images.filter((u) => u.includes("/artwork/posters/") && !u.includes("/thumbs/"))).toHaveLength(0);
  });

  test("a focused link skips the overview", async ({ request }) => {
    const html = await (await request.get("/?focus=endgame")).text();
    expect(html).not.toContain('data-testid="graph-preview"');
  });

  test("Escape closes the detail panel", async ({ page }) => {
    await page.goto("/?focus=endgame");
    await graphReady(page);
    await expect(page.getByTestId("detail-panel")).toBeVisible();
    await expect(page.getByTestId("detail-panel").getByText("Timeline position")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("detail-panel")).toBeHidden();
  });

  test("universes can be folded, reopened and isolated", async ({ page, isMobile }) => {
    test.skip(isMobile, "name tags and rail are exercised on desktop");
    await page.goto("/");
    await graphReady(page);
    // The first match is the universe toggle; the filter panel has a same-named chip further down.
    const fox = page.getByRole("button", { name: /^Earth-10005\s*Revised X-Men timeline$/ }).first();
    await expect(fox).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Fold Revised X-Men timeline into one node" }).click();
    await expect(fox).toHaveAttribute("aria-pressed", "false");
    await fox.click();
    await expect(fox).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("combobox").first().selectOption("earth-10005");
    await expect(page.getByText(/6 of 141 projects/)).toBeVisible();
    await page.getByRole("button", { name: "Show all universes" }).click();
    await expect(page.getByText(/141 of 141 projects/)).toBeVisible();
  });

  test("the map switches between galaxy and relationship layouts and keeps every universe", async ({ page, isMobile }) => {
    test.skip(isMobile, "rail is a drawer on mobile");
    await page.goto("/");
    await graphReady(page);
    await expect(page.getByRole("radio", { name: "Galaxy" })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByRole("button", { name: /Zoom to Earth-616/ })).toBeVisible();
    await page.getByRole("radio", { name: "Relationships" }).click();
    await expect(page.getByRole("radio", { name: "Relationships" })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByText(/141 of 141 projects · 18 universes/)).toBeVisible();
    await page.getByRole("radio", { name: "Galaxy" }).click();
    await expect(page.getByRole("button", { name: /Zoom to Earth-616/ })).toBeVisible();
  });

  test("node style switches between posters, icons and compact", async ({ page, isMobile }) => {
    test.skip(isMobile, "rail is a drawer on mobile");
    await page.goto("/");
    await graphReady(page);
    for (const name of ["Icons", "Compact", "Posters"]) {
      await page.getByRole("radio", { name }).click();
      await expect(page.getByRole("radio", { name })).toHaveAttribute("aria-checked", "true");
    }
  });

  test("a connection opens an explanation of why projects are linked", async ({ page }) => {
    await page.goto("/");
    await graphReady(page);
    // Canvas elements have no DOM handles, so tap the bridge through the graph instance.
    await page.evaluate(() => {
      const el = document.querySelector("[data-testid=graph-canvas]") as HTMLElement & {
        _cyreg: { cy: { getElementById: (id: string) => { emit: (e: string) => void } } };
      };
      el._cyreg.cy.getElementById("bridge:earth-616|raimi").emit("tap");
    });
    const panel = page.getByTestId("edge-panel");
    await expect(panel.getByText("Cross-universe bridge")).toBeVisible();
    await expect(panel.getByText("Tobey Maguire's Peter Parker", { exact: false })).toBeVisible();
    await expect(panel.getByText(/Officially confirmed/).first()).toBeVisible();
  });

  test("filters reduce the visible project count", async ({ page, isMobile }) => {
    test.skip(isMobile, "rail is a drawer on mobile; covered by the first test");
    await page.goto("/");
    await graphReady(page);
    await expect(page.getByText(/141 of 141 projects/)).toBeVisible();
    await page.getByRole("button", { name: "Canon Status Unclear", exact: true }).click();
    await expect(page.getByText(/5 of 141 projects/)).toBeVisible();
    await page.getByRole("button", { name: /Clear 1/ }).click();
    await expect(page.getByText(/141 of 141 projects/)).toBeVisible();
  });

  test("a character link highlights their appearances", async ({ page }) => {
    await page.goto("/characters/yelena-belova");
    await page.getByRole("link", { name: /Highlight on the graph/ }).click();
    await expect(page).toHaveURL(/character=yelena-belova/);
    await graphReady(page);
    await expect(page.getByText(/Yelena Belova — 4 appearances, 1 upcoming/)).toBeVisible();
  });
});

test.describe("pages", () => {
  test("project page shows canon status, connections and guards spoilers", async ({ page }) => {
    await page.goto("/projects/endgame");
    await expect(page.getByRole("heading", { level: 1, name: "Avengers: Endgame" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "What connects to this project?" })).toBeVisible();
    await expect(page.getByText("Tony Stark and Natasha Romanoff die")).toHaveCount(0);
    await page.getByRole("button", { name: /Major plot revelations/ }).click();
    await expect(page.getByText(/Tony Stark and Natasha Romanoff die/)).toBeVisible();
    await page.getByRole("link", { name: /Avengers: Infinity War: Direct continuation/ }).click();
    await expect(page).toHaveURL(/projects\/infinity-war/);
  });

  test("unknown project returns the not-found page", async ({ page }) => {
    const res = await page.goto("/projects/not-a-real-film");
    expect(res?.status()).toBe(404);
    await expect(page.getByText("This branch doesn't exist")).toBeVisible();
  });

  test("global search finds a character and navigates", async ({ page }) => {
    await page.goto("/about");
    await page
      .getByRole("button", { name: /Search/ })
      .first()
      .click();
    await page.getByRole("combobox", { name: "Search" }).fill("yelena");
    await page.getByRole("option", { name: /Yelena Belova/ }).click();
    await expect(page).toHaveURL(/characters\/yelena-belova/);
  });

  test("the timeline draws every universe lane and opens a record", async ({ page, isMobile }) => {
    // Phones open on the list view; these tests exercise the lane map.
    await page.goto("/timeline?view=map");
    await expect(page.getByTestId("timeline-canvas")).toBeVisible();
    await expect(page.getByText(/141 of 141 projects · 18 universes/)).toBeVisible();
    await expect(page.locator("[data-strand]")).toHaveCount(18);
    if (isMobile) await page.getByRole("button", { name: /Search & filters/ }).click();
    await page.getByLabel("Jump to a project on the timeline").fill("endgame");
    await page.getByRole("button", { name: /^Avengers: Endgame\s*2019$/ }).click();
    const panel = page.getByTestId("timeline-detail");
    await expect(panel.getByRole("heading", { name: "Avengers: Endgame" })).toBeVisible();
    await expect(panel.getByText("Officially confirmed").first()).toBeVisible();
    await expect(page).toHaveURL(/focus=endgame/);
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
  });

  test("timeline display settings change the drawing and reset", async ({ page, isMobile }) => {
    // Phones open on the list view; these tests exercise the lane map.
    await page.goto("/timeline?view=map");
    await expect(page.locator("image.tl-art").first()).toBeAttached();
    await expect(page.locator("[data-junction]").first()).toBeAttached();
    if (isMobile) await page.getByRole("button", { name: /Search & filters/ }).click();
    await page.getByRole("button", { name: "Posters", exact: true }).click();
    await expect(page.locator("image.tl-art")).toHaveCount(0);
    await page.getByRole("radiogroup", { name: "Connections" }).getByRole("radio", { name: "None" }).click();
    await expect(page.locator("[data-junction]")).toHaveCount(0);
    await page.getByRole("button", { name: "Movies", exact: true }).click();
    await expect(page.getByText(/of 141 projects/)).not.toContainText("141 of 141");
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await expect(page.locator("image.tl-art").first()).toBeAttached();
    await expect(page.getByText(/141 of 141 projects/)).toBeVisible();
  });

  test("the timeline reorders by chronology and isolates a universe", async ({ page, isMobile }) => {
    // Phones open on the list view; these tests exercise the lane map.
    await page.goto("/timeline?view=map");
    const x = async (id: string) =>
      Number((await page.locator(`[data-record="${id}"]`).first().getAttribute("transform"))!.match(/translate\(([-\d.]+)/)![1]);
    expect(await x("iron-man")).toBeLessThan(await x("captain-america-first-avenger"));
    if (isMobile) await page.getByRole("button", { name: /Search & filters/ }).click();
    await page.getByRole("radiogroup", { name: "Order" }).getByRole("radio", { name: "In-universe" }).click();
    await expect(page).toHaveURL(/order=chronological/);
    await expect.poll(async () => (await x("captain-america-first-avenger")) < (await x("iron-man"))).toBe(true);
    await page.getByRole("radiogroup", { name: "Order" }).getByRole("radio", { name: "Release" }).click();
    await page.getByRole("group", { name: "Universes" }).getByRole("button", { name: /Revised X-Men timeline/ }).click();
    if (isMobile) await page.getByRole("button", { name: /Show \d+ projects/ }).click();
    await expect(page.getByTestId("timeline-focus")).toContainText("Revised X-Men timeline");
    await expect(page).toHaveURL(/universe=earth-10005/);
    await page.getByTestId("timeline-focus").getByRole("button", { name: "Show all universes" }).click();
    await expect(page.getByTestId("timeline-focus")).toHaveCount(0);
  });

  test("the sidebar hides and shows, keeps the view and is remembered", async ({ page, isMobile }) => {
    test.skip(isMobile, "narrow screens use the drawer instead");
    for (const path of ["/timeline", "/"]) {
      await page.goto(path);
      const toggle = page.getByTestId("sidebar-toggle");
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      await expect(toggle).toHaveAttribute("aria-label", "Show sidebar");
      await expect(page.locator(`#${await toggle.getAttribute("aria-controls")}`)).toHaveAttribute("inert", "");
      await page.reload();
      await expect(page.getByTestId("sidebar-toggle")).toHaveAttribute("aria-expanded", "false");
      await page.getByTestId("sidebar-toggle").click();
      await expect(page.getByTestId("sidebar-toggle")).toHaveAttribute("aria-expanded", "true");
    }
    // Hiding the sidebar does not move the timeline camera.
    await page.goto("/timeline");
    const g = page.locator("svg.tl-svg > g");
    await expect(g).toHaveAttribute("transform", /scale/);
    await page.waitForTimeout(1200);
    const before = await g.getAttribute("transform");
    await page.keyboard.press("Control+b");
    await expect(page.getByTestId("sidebar-toggle")).toHaveAttribute("aria-expanded", "false");
    expect(await g.getAttribute("transform")).toBe(before);
    await page.keyboard.press("Control+b");
  });

  test("timeline switches between viewing modes", async ({ page }) => {
    await page.goto("/timeline?view=list");
    await page.getByRole("tab", { name: "Chronological" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: "Eyes of Wakanda" }).first()).toContainText("01");
    await page.getByRole("tab", { name: "By character" }).click();
    await page.getByRole("combobox").selectOption("frank-castle");
    await expect(page.getByText("5 titles")).toBeVisible();
  });

  test("projects page filters by status and canon classification", async ({ page, isMobile }) => {
    await page.goto("/projects");
    if (isMobile) await page.getByRole("button", { name: /Filters/ }).click();
    await page.getByRole("button", { name: "Cancelled", exact: true }).click();
    await expect(page.getByText("1 of 141 projects")).toBeVisible();
    await expect(page.getByRole("link", { name: /Blade \(Marvel Studios\)/ })).toBeVisible();
    await page.getByRole("button", { name: "Cancelled", exact: true }).click();
    await page.getByRole("button", { name: "Raimi Spider-Man Continuity", exact: true }).click();
    await expect(page.getByText("3 of 141 projects")).toBeVisible();
  });

  test("a series page tracks seasons and episodes", async ({ page }) => {
    await page.goto("/projects/visionquest");
    await expect(page.getByText("8 of 8 episodes released across 1 season.")).toBeVisible();
    await expect(page.getByText("Part 3 of 3").first()).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: "Forever" })).toContainText("Released");
    await expect(page.getByRole("heading", { name: /Sources & verification/ })).toBeVisible();
  });

  test("the episode timeline lists every episode with its status", async ({ page }) => {
    await page.goto("/timeline?mode=episodes");
    await expect(page.getByText(/\d+ episodes · \d+ released · \d+ still to come/)).toBeVisible();
    // Interact only once the page is interactive (a change made before hydration is discarded): the
    // loading screen finishes only after the page has hydrated.
    await expect(page.locator("[data-app-loader]")).toHaveCount(0, { timeout: 20_000 });
    await page.getByLabel("Series", { exact: true }).selectOption("visionquest");
    await expect(page.getByText("8 episodes · 8 released · 0 still to come")).toBeVisible();
  });

  test("updates page shows when it was last updated, the review queue and history", async ({ page }) => {
    await page.goto("/updates");
    await expect(page.getByTestId("last-updated")).toContainText(/Last updated \w+ \d+, \d{4}/);
    await expect(page.getByText("Last refresh")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Refresh now" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Review queue" })).toBeVisible();
    await expect(page.getByText(/\d+ entries/)).toBeVisible();
    await page.getByLabel("Origin").selectOption("research-audit");
    await expect(page.getByRole("link", { name: "visionquest" }).first()).toBeVisible();
  });

  test("sources page filters evidence by confidence", async ({ page }) => {
    await page.goto("/sources");
    const projects = page.locator("section").filter({ has: page.getByRole("heading", { name: "Projects" }) });
    await projects.getByLabel("Confidence").selectOption("unconfirmed");
    await expect(projects.getByRole("status")).not.toHaveText("141 projects");
    await expect(projects.getByRole("link", { name: "Agents of S.H.I.E.L.D." })).toBeVisible();
  });

  test("the refresh endpoint reports state without credentials", async ({ request }) => {
    const res = await request.get("/api/refresh");
    expect(res.ok()).toBe(true);
    expect(await res.json()).toHaveProperty("state.lastRun");
    // Production builds refuse to run a refresh without a token.
    expect((await request.post("/api/refresh")).status()).toBe(401);
  });

  test("the designation archive lists every universe and filters by designation type", async ({ page }) => {
    await page.goto("/universes");
    await expect(page.getByRole("heading", { name: "Universe designation archive" })).toBeVisible();
    const rows = page.locator("[data-designation-row]");
    const total = await rows.count();
    expect(total).toBeGreaterThan(15);
    await expect(page.locator('[data-designation-row="none"]').first()).toContainText("Earth designation not officially confirmed");
    await page.getByRole("group", { name: "Designation types" }).getByRole("button", { name: /^Unverified/ }).click();
    await expect(page.locator('[data-designation-row="unconfirmed"]')).toHaveCount(0);
    await page.getByLabel("Find a designation or universe").fill("Earth-10005");
    await expect(rows).toHaveCount(1);
    await page.getByRole("link", { name: /Open Earth-10005/ }).click();
    await expect(page).toHaveURL(/\/universes\/earth-10005/);
    await expect(page.getByTestId("universe-earth")).toHaveText("Earth-10005");
    await expect(page.getByText("Shown on screen").first()).toBeVisible();
  });

  test("the Fox X-Men continuities are separate universes linked by the 1973 divergence", async ({ page }) => {
    await page.goto("/universes/fox-x-men");
    await expect(page.getByTestId("universe-earth")).toHaveText("Earth designation not officially confirmed");
    const rel = page.getByTestId("universe-lineage");
    for (const name of ["Shared X-Men history (before 1973)", "Original X-Men timeline", "Earth-10005 · Revised X-Men timeline", "Logan's future (2029)"])
      await expect(rel.getByRole("link", { name })).toBeVisible();
    await page.goto("/universes/fox-original-timeline");
    await expect(page.getByTestId("universe-lineage")).toContainText("Timeline divergence · 1973");
    await expect(page.getByTestId("universe-lineage")).toContainText("X-Men: Days of Future Past");
    await page.goto("/?universe=fox-original-timeline");
    await expect(page.getByTestId("graph-canvas")).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
    await expect(page.getByText(/5 of 141 projects/)).toBeVisible();
  });

  test("searching an Earth number opens that universe", async ({ page }) => {
    await page.goto("/about");
    await page.keyboard.press("Control+k");
    await page.getByRole("combobox", { name: "Search" }).fill("Earth-616");
    await page.getByRole("option", { name: /Earth-616 · Sacred Timeline/ }).click();
    await expect(page).toHaveURL(/\/universes\/earth-616/);
    await expect(page.getByTestId("universe-earth")).toHaveText("Earth-616");
    // A universe without an official number says so instead of showing one.
    await page.goto("/universes/what-if");
    await expect(page.getByTestId("universe-earth")).toHaveText("Earth designation not officially confirmed");
  });

  test("the Raimi and Webb Spider-Man universes are separate, numbered and meet in No Way Home", async ({ page }) => {
    await page.goto("/universes/raimi");
    await expect(page.getByTestId("universe-earth")).toHaveText("Earth-96283");
    await expect(page.getByText("Reported as an official designation; publication not identified").first()).toBeVisible();
    await expect(page.getByTestId("universe-lineage")).toContainText("Spider-Man: No Way Home");
    await page.goto("/universes/webb");
    await expect(page.getByTestId("universe-earth")).toHaveText("Earth-120703");
    await page.goto("/characters/peter-parker");
    const versions = page.getByTestId("character-variants");
    await expect(versions).toContainText("Tobey Maguire");
    await expect(versions).toContainText("Andrew Garfield");
    await expect(versions).toContainText("Earth-96283");
    await expect(versions).toContainText("Earth-120703");
    await versions.getByRole("link", { name: "Peter Parker (Webb universe)" }).click();
    await expect(page).toHaveURL(/characters\/peter-parker-webb/);
    await expect(page.getByText(/Crossover into Sacred Timeline/)).toBeVisible();
  });

  test("upcoming page separates confirmed facts from rumour and counts down", async ({ page }) => {
    await page.goto("/upcoming");
    await expect(page.getByRole("heading", { name: "Avengers: Doomsday" })).toBeVisible();
    await expect(page.getByText("Rumour and speculation").first()).toBeVisible();
    await expect(page.getByText("Confirmed cast").first()).toBeVisible();
    await expect(page.getByRole("timer").first()).toBeVisible();
  });
});

test.describe("watch guide", () => {
  /** Path, goal and order are always on the page; filters and list editing open in a dialog. */
  const builder = (page: Page) => page.locator("#wg-setup");
  const filters = async (page: Page) => {
    await page.getByRole("button", { name: /^Filters/ }).click();
    return page.getByRole("dialog", { name: "Filters and options" });
  };
  const doneFilters = (page: Page) => page.getByRole("dialog", { name: "Filters and options" }).getByRole("button", { name: "Done" }).click();
  const count = (page: Page) => page.getByTestId("watchlist-count");
  const titles = (page: Page) => page.getByTestId("watch-card").locator("a.font-semibold").allTextContents();

  test("keeps progress saved by the earlier Watch Guide and remembers new ticks", async ({ page }) => {
    // Progress stored under the original key must survive the redesign.
    await page.addInitScript(() => {
      if (!sessionStorage.getItem("seeded")) {
        localStorage.setItem("mcu-explorer:watched", JSON.stringify(["iron-man"]));
        sessionStorage.setItem("seeded", "1");
      }
    });
    await page.goto("/watch-guide");
    await page.waitForLoadState("networkidle");
    await expect(count(page)).toContainText("1 watched");
    await page.getByRole("checkbox", { name: "Mark Thor as watched" }).click();
    await expect(count(page)).toContainText("2 watched");
    await expect(page.getByTestId("progress-percent").first()).toHaveText(/\d+%/);
    await page.reload();
    await expect(count(page)).toContainText("2 watched");
  });

  test("paths, goals and viewing modes rebuild the list", async ({ page }) => {
    await page.goto("/watch-guide");
    await page.waitForLoadState("networkidle");
    await expect(page.getByTestId("plan-summary")).toContainText("Avengers: Doomsday");
    const essential = Number((await count(page).textContent())!.match(/(\d+) titles/)![1]);

    let b = builder(page);
    await b.getByRole("radio", { name: "The Complete MCU" }).click();
    await expect(count(page)).not.toContainText(`${essential} titles`);

    b = builder(page);
    await b.getByRole("radio", { name: "Infinity Saga" }).click();
    await expect(page.getByTestId("plan-summary")).toContainText("Avengers: Endgame");
    // Searchable goal picker.
    await b.getByRole("button", { name: /Remove goal Avengers: Endgame/ }).click();
    await b.getByRole("combobox", { name: "Add a goal" }).fill("ragnarok");
    await b.getByRole("option", { name: /Thor: Ragnarok/ }).click();
    await expect(page.getByTestId("plan-summary")).toContainText("Thor: Ragnarok");
    await b.getByRole("radio", { name: "Chronological" }).click();
    const chrono = await titles(page);
    expect(chrono[0]).toBe("Captain America: The First Avenger");
    b = builder(page);
    await b.getByRole("radio", { name: "Release order" }).click();
    expect((await titles(page))[0]).toBe("Iron Man");
  });

  test("tracks series episode by episode", async ({ page }) => {
    await page.goto("/watch-guide");
    await page.waitForLoadState("networkidle");
    const b = builder(page);
    await b.getByRole("radio", { name: "Multiverse Saga" }).click();
    const card = page.getByTestId("watch-card").filter({ hasText: "The Falcon and the Winter Soldier" });
    await card.getByRole("button", { name: /Episodes 0\/6/ }).click();
    await card.getByRole("checkbox", { name: /season 1 episode 1:/ }).check();
    // One episode never completes the series.
    await expect(card.getByRole("checkbox", { name: "Mark The Falcon and the Winter Soldier as watched" })).toHaveAttribute("aria-checked", "mixed");
    await expect(card.getByText("17% watched")).toBeVisible();
    await card.getByRole("button", { name: "Mark season watched" }).click();
    await expect(card.getByRole("checkbox", { name: "Mark The Falcon and the Winter Soldier as watched" })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("continue-panel").first()).toContainText("The Falcon and the Winter Soldier");
  });

  test("filters, search and sorting update instantly", async ({ page }) => {
    await page.goto("/watch-guide");
    await page.waitForLoadState("networkidle");
    const f = await filters(page);
    await f.getByRole("button", { name: "Series", exact: true }).click();
    await doneFilters(page);
    await expect(count(page)).toContainText("showing");
    for (const t of await titles(page)) expect(["The Falcon and the Winter Soldier", "Loki"]).toContain(t);
    await page.getByRole("button", { name: "Clear filters" }).click();
    await page.getByRole("searchbox", { name: "Search this watchlist" }).fill("captain");
    await expect.poll(async () => (await titles(page)).every((t) => t.includes("Captain"))).toBe(true);
    await page.getByRole("searchbox", { name: "Search this watchlist" }).fill("");
    await page.getByRole("combobox", { name: "Sort watchlist" }).selectOption("runtime");
    expect((await titles(page))[0]).not.toBe("Iron Man");
  });

  test("continue watching jumps to the next title, and reset asks first", async ({ page }) => {
    await page.goto("/watch-guide");
    await page.waitForLoadState("networkidle");
    // The Doomsday essentials open with X-Men and X2, which are confirmed to lead into it.
    await page.getByRole("checkbox", { name: "Mark X-Men as watched" }).click();
    await page.getByRole("button", { name: "Continue watching" }).click();
    await expect(page.locator("#watch-x2")).toBeInViewport();
    await page.getByRole("button", { name: "Reset progress" }).click();
    const confirm = page.getByRole("alertdialog");
    await expect(confirm).toContainText("Clear watched status");
    await confirm.getByRole("button", { name: "Cancel" }).click();
    await expect(count(page)).toContainText("1 watched");
    await page.getByRole("button", { name: "Reset progress" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Confirm" }).click();
    await expect(count(page)).toContainText("0 watched");
  });

  test("custom watchlists: save, add, reorder, remove, rename, duplicate, share and delete", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
    await page.goto("/watch-guide");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Save as custom list" }).click();
    await expect(page.getByTestId("plan-summary")).toContainText("Ready for Avengers: Doomsday");
    const before = await titles(page);
    await page.getByRole("button", { name: `Move ${before[1]} up` }).click();
    expect((await titles(page)).slice(0, 2)).toEqual([before[1], before[0]]);
    await page.getByRole("button", { name: `Remove ${before[1]} from this list` }).click();
    await expect(count(page)).toContainText(`${before.length - 1} titles`);

    await page.getByRole("button", { name: "Edit lists" }).click();
    const b = page.getByRole("dialog", { name: "Your watchlists" });
    await b.getByRole("combobox", { name: "Add a title to this list" }).fill("hawkeye");
    await b.getByRole("option", { name: /Hawkeye/ }).first().click();
    await expect(count(page)).toContainText(`${before.length} titles`);
    await b.getByRole("button", { name: /^Rename/ }).click();
    await b.getByRole("textbox", { name: "Watchlist name" }).fill("Weekend marathon");
    await b.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByTestId("plan-summary")).toContainText("Weekend marathon");
    await b.getByRole("button", { name: "Duplicate" }).click();
    await expect(b.getByRole("button", { name: /^Weekend marathon \(copy\)/ })).toBeVisible();
    await b.getByRole("button", { name: /Copy share link|Link copied/ }).click();
    await b.getByRole("button", { name: "Delete" }).click();
    await b.getByRole("alertdialog").getByRole("button", { name: "Confirm" }).click();
    await expect(b.getByRole("button", { name: /^Weekend marathon \(copy\)/ })).toHaveCount(0);
  });

  test("a shared watchlist link offers to import it", async ({ page }) => {
    await page.goto("/watch-guide?name=Shared%20test&list=loki,iron-man,not-a-real-id");
    await page.waitForLoadState("networkidle");
    const banner = page.getByRole("region", { name: "Shared watchlist" });
    await expect(banner).toContainText("Shared test (2 titles)");
    await banner.getByRole("button", { name: "Add to my watchlists" }).click();
    await expect(page.getByTestId("plan-summary")).toContainText("Shared test");
    expect(await titles(page)).toEqual(["Loki", "Iron Man"]);
  });

  test("where to watch never claims availability it cannot verify", async ({ page }) => {
    await page.goto("/watch-guide");
    await page.waitForLoadState("networkidle");
    const card = page.getByTestId("watch-card").filter({ hasText: "Iron Man" }).first();
    await card.getByRole("button", { name: /Where to watch/ }).click();
    const panel = card.getByTestId("where-to-watch");
    // Without regional catalogue data (no TMDB key in tests), services are only "listed", and say so.
    await expect(panel).toHaveAttribute("data-state", "unknown");
    await expect(panel).toContainText("not verified");
    await expect(panel).not.toContainText("Included with subscription");
    const res = await page.request.get("/api/providers?project=iron-man");
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.records.every((r: { verification: string; country: string | null }) => r.verification !== "verified" || r.country)).toBe(true);
    expect((await page.request.get("/api/providers?project=not-a-project")).status()).toBe(404);
  });

  test("the setup is on the page and filters open in a dialog that closes again", async ({ page, isMobile }) => {
    await page.goto("/watch-guide");
    await page.waitForLoadState("networkidle");
    const setup = page.locator("#wg-setup");
    await expect(setup.getByRole("radiogroup", { name: "Viewing path" })).toBeVisible();
    await expect(setup.getByRole("radiogroup", { name: "Viewing mode" })).toBeVisible();
    const f = await filters(page);
    await expect(f).toBeVisible();
    await f.getByRole("button", { name: "Unwatched" }).click();
    await doneFilters(page);
    await expect(f).toBeHidden();
    await expect(page.getByRole("button", { name: /^Filters · 1/ })).toBeVisible();
    if (isMobile) expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  });

  test("cards open the project dossier", async ({ page }) => {
    await page.goto("/watch-guide");
    await page.waitForLoadState("networkidle");
    await page.getByTestId("watch-card").getByRole("link", { name: "Iron Man", exact: true }).click();
    await expect(page).toHaveURL(/\/projects\/iron-man$/);
  });
});

test("scrolling pages credit devnix as a fan project; the full-screen map does not scroll for a footer", async ({ page }) => {
  await page.goto("/about");
  await expect(page.getByTestId("site-footer")).toContainText("fan project made by devnix");
  await page.goto("/");
  await expect(page.getByTestId("site-footer")).toHaveCount(0);
});

test("the Earths page lists the Earths of the Spider-Verse films with their sources", async ({ page }) => {
  await page.goto("/universes");
  const list = page.getByTestId("spider-verse-earths");
  await expect(list).toContainText("Earths in the Spider-Verse films");
  await expect(list.locator('[data-earth="Earth-928"]')).toContainText("Nueva York");
  await expect(list.locator('[data-earth="Earth-50101"]')).toContainText("Mumbattan");
  await expect(list.locator('[data-earth="Earth-42"]')).toContainText("Prowler");
  // Every Earth has its own banner art.
  await expect(list.locator("[data-earth-art]")).toHaveCount(await list.locator("[data-earth]").count());
  // Earths with a film image show it; it loads.
  const img = list.locator('[data-earth="Earth-138"] [data-earth-image]');
  await img.scrollIntoViewIfNeeded();
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBeGreaterThan(0);
  await expect(list.locator('[data-earth="Earth-928"] [data-earth-image]')).toHaveCount(0);
});

test.describe("artwork", () => {
  test("a failing poster retries, then tries its original source, then shows an honest placeholder", async ({ page }) => {
    const tried: string[] = [];
    await page.route("**/artwork/posters/iron-man.webp*", (r) => (tried.push(r.request().url()), r.abort()));
    await page.route("https://cdn.marvel.com/**", (r) => (tried.push(r.request().url()), r.abort()));
    await page.goto("/projects/iron-man");
    const poster = page.locator('[data-artwork]').first();
    await expect(poster).toHaveAttribute("data-artwork", "placeholder");
    await expect(poster).toContainText("Artwork unavailable");
    expect(tried.some((u) => u.endsWith("/iron-man.webp"))).toBe(true);
    expect(tried.some((u) => u.includes("retry=1"))).toBe(true);
    expect(tried.some((u) => u.includes("cdn.marvel.com"))).toBe(true);
    // No broken-image icon: nothing visible failed to load.
    expect(await page.evaluate(() => [...document.images].filter((i) => i.complete && !i.naturalWidth && i.getBoundingClientRect().width > 0).length)).toBe(0);
  });

  test("the same project shows the same artwork on every page", async ({ page }) => {
    const src = async (sel: string) => new URL((await page.locator(sel).locator("img").last().getAttribute("src"))!, "http://x").pathname;
    await page.goto("/projects/loki");
    const detail = await src('[data-artwork]');
    await expect(page.getByTestId("artwork-credit")).toContainText("Poster via Marvel.com");
    await page.goto("/projects");
    await page.getByPlaceholder(/Filter by title/).fill("Loki");
    const card = await src('a[href="/projects/loki"] [data-artwork]');
    expect(card).toBe(detail);
    expect(detail).toContain("/artwork/posters/loki.webp");
  });

  test("series without a poster show their title card whole; unreleased projects say no poster yet", async ({ page }) => {
    await page.goto("/projects/helstrom");
    const tc = page.locator('[data-artwork="title-card"]').first();
    await expect(tc).toBeVisible();
    await expect(tc.locator("img.object-contain")).toHaveCount(1);
    await page.goto("/projects/x-men-mcu");
    await expect(page.locator('[data-artwork="placeholder"]').first()).toContainText("No official poster yet");
    // A series with only a Wikipedia title card shows Marvel.com's official vertical poster.
    await page.goto("/projects/wandavision");
    await expect(page.getByTestId("artwork-credit")).toContainText("Poster via Marvel.com");
  });
});

test.describe("verification", () => {
  test("the Sources page shows the verification scale and project pages show their status", async ({ page }) => {
    await page.goto("/sources");
    const scale = page.getByTestId("verification-scale");
    for (const label of ["Verified official", "Verified secondary", "Community reference", "Inferred", "Unconfirmed", "Contradicted"])
      await expect(scale.getByRole("columnheader", { name: label })).toBeVisible();
    await page.goto("/projects/visionquest");
    await expect(page.getByTestId("verification-status")).toContainText("Verified official");
  });

  test("the Watch Guide starts with India as the streaming region", async ({ page }) => {
    await page.goto("/watch-guide");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: /^Filters/ }).click();
    await expect(page.getByRole("combobox", { name: "Streaming country" })).toHaveValue("IN");
  });
});

test.describe("mobile layout", () => {
  const PAGES = ["/", "/timeline", "/projects", "/projects/endgame", "/characters", "/universes", "/universes/earth-616", "/watch-guide", "/upcoming", "/updates", "/sources", "/about"];

  test("no page scrolls sideways at 320 and 375 px", async ({ page, isMobile }) => {
    test.skip(!isMobile, "phone widths");
    test.setTimeout(120_000);
    for (const width of [320, 375]) {
      await page.setViewportSize({ width, height: 740 });
      for (const path of PAGES) {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(0);
      }
    }
  });

  test("universe tags never overlap each other or the map controls, and a tag zooms to its universe", async ({ page, isMobile }) => {
    test.skip(!isMobile, "phone layout");
    await page.goto("/");
    await graphReady(page);
    await page.waitForTimeout(600);
    const clash = await page.evaluate(() => {
      const tags = [...document.querySelectorAll('[data-testid="universe-tag"]')].map((e) => e.getBoundingClientRect());
      const chrome = [...document.querySelectorAll("[data-graph-chrome]")].map((e) => e.getBoundingClientRect());
      const hit = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      let n = 0;
      tags.forEach((a, i) => tags.slice(i + 1).forEach((b) => hit(a, b) && n++));
      tags.forEach((a) => chrome.forEach((b) => hit(a, b) && n++));
      return { n, tags: tags.length };
    });
    expect(clash.tags).toBeGreaterThan(3);
    expect(clash.n).toBe(0);
    const zoom = () => page.evaluate(() => (document.querySelector('[data-testid="graph-canvas"]') as unknown as { _cyreg: { cy: { zoom(): number } } })._cyreg.cy.zoom());
    const before = await zoom();
    await page.getByRole("button", { name: /Zoom to Earth-616/ }).tap();
    await expect.poll(zoom).toBeGreaterThan(before * 1.5);
    // Back to the whole multiverse.
    await page.getByRole("button", { name: "Fit everything" }).tap();
    await expect.poll(zoom).toBeLessThan(before * 1.2);
  });

  test("project details open as a bottom sheet that closes from its button", async ({ page, isMobile }) => {
    test.skip(!isMobile, "phone layout");
    await page.goto("/?focus=endgame");
    await graphReady(page);
    const sheet = page.getByTestId("detail-panel");
    await expect(sheet).toBeVisible();
    const box = (await sheet.boundingBox())!;
    const vh = page.viewportSize()!.height;
    expect(box.y + box.height).toBeGreaterThan(vh - 20);
    expect(box.height).toBeLessThan(vh * 0.66);
    const close = page.getByRole("button", { name: "Close details" });
    const cb = (await close.boundingBox())!;
    expect(Math.min(cb.width, cb.height)).toBeGreaterThanOrEqual(44);
    await close.tap();
    await expect(sheet).toBeHidden();
  });

  test("the timeline opens as a single-column list on phones, with the lane map one tap away", async ({ page, isMobile }) => {
    test.skip(!isMobile, "phone layout");
    await page.goto("/timeline");
    await page.waitForLoadState("networkidle");
    await expect(page.getByText(/\d+ titles/i).first()).toBeVisible();
    await page.goto("/timeline?view=map");
    await page.waitForLoadState("networkidle");
    await expect(page.getByText(/\d+ titles/i)).toHaveCount(0);
  });

  test("the menu opens, closes with Escape, and its links are full-size touch targets", async ({ page, isMobile }) => {
    test.skip(!isMobile, "phone layout");
    await page.goto("/about");
    await page.waitForLoadState("networkidle");
    // Measure after the loading screen and the header's entrance animation have finished.
    await expect(page.locator("[data-app-loader]")).toHaveCount(0, { timeout: 20_000 });
    await page.waitForTimeout(700);
    const button = page.getByRole("button", { name: "Open menu" });
    expect(Math.round(Math.min(...Object.values((await button.boundingBox())!).slice(2)))).toBeGreaterThanOrEqual(44);
    await button.tap();
    const nav = page.getByRole("navigation", { name: "Mobile" });
    await expect(nav).toBeVisible();
    for (const link of await nav.getByRole("link").all()) expect(Math.round((await link.boundingBox())!.height)).toBeGreaterThanOrEqual(44);
    await expect(nav.getByRole("link", { name: "About" })).toHaveAttribute("aria-current", "page");
    await page.keyboard.press("Escape");
    await expect(nav).toBeHidden();
  });

  test("map controls are at least 44 px on touch screens", async ({ page, isMobile }) => {
    test.skip(!isMobile, "touch layout");
    await page.goto("/");
    await graphReady(page);
    for (const name of ["Zoom in", "Zoom out", "Fit everything", "Reset layout"]) {
      const b = (await page.getByRole("button", { name }).boundingBox())!;
      expect(Math.min(b.width, b.height), name).toBeGreaterThanOrEqual(44);
    }
    const filters = (await page.getByRole("button", { name: /Search & filters/ }).boundingBox())!;
    expect(filters.height).toBeGreaterThanOrEqual(44);
  });
});

test.describe("loading screen", () => {
  const loaderGone = (page: Page) => expect(page.locator("[data-app-loader]")).toHaveCount(0, { timeout: 20_000 });
  const cyZoom = (page: Page) =>
    page.evaluate(() => (document.querySelector('[data-testid="graph-canvas"]') as unknown as { _cyreg: { cy: { zoom(): number } } })._cyreg.cy.zoom());
  /** Holds back (or blocks) only the chunk that contains the graph engine. */
  const engine = (page: Page, how: "delay" | "block") =>
    page.route("**/_next/static/chunks/*.js", async (route) => {
      const res = await route.fetch();
      const body = await res.text();
      if (body.includes("cytoscape")) {
        if (how === "block") return route.abort();
        await new Promise((r) => setTimeout(r, 3500));
      }
      return route.fulfill({ response: res, body });
    });

  test("a first visit plays the intro, reports real work, and Skip intro never enters before the work is done", async ({ browser, isMobile }) => {
    const context = await browser.newContext(isMobile ? { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true } : {});
    const page = await context.newPage();
    await engine(page, "delay");
    await page.goto("/", { waitUntil: "commit" });
    const screen = page.locator("[data-app-loader]");
    await expect(screen.getByRole("heading", { name: /MCU Explorer/i })).toBeVisible();
    await expect(screen.getByText(/Monitoring the multiverse/i)).toBeVisible();
    // Real counts from the dataset, not placeholder text.
    await expect(screen.getByText("141 projects")).toBeVisible();
    await expect(screen.getByText("18 universes")).toBeVisible();
    // While the map engine is still downloading, progress is below 100%.
    const bar = screen.getByRole("progressbar");
    expect(Number(await bar.getAttribute("aria-valuenow"))).toBeLessThan(Number(await bar.getAttribute("aria-valuemax")));
    // Skip shortens the intro but does not hide unfinished work: the screen stays until the map is ready.
    await screen.getByRole("button", { name: "Skip intro" }).click();
    await expect(screen).toHaveAttribute("data-state", "loading");
    await loaderGone(page);
    await expect(page.getByTestId("graph-canvas")).toHaveAttribute("data-ready", "true");
    await context.close();
  });

  test("returning visits are short, and a reload in the same session shows no loading screen", async ({ browser }) => {
    const context = await browser.newContext();
    await context.addInitScript(() => localStorage.setItem("mcu-explorer:intro-seen", "earlier"));
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-intro", "short");
    await loaderGone(page);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-intro", "none");
    await expect(page.locator(".app-loader")).toBeHidden();
    await context.close();
  });

  test("if the map engine fails to download, it says so and offers a retry and a way in", async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await engine(page, "block");
    await page.goto("/");
    const screen = page.locator("[data-app-loader]");
    await expect(screen.getByRole("alert")).toContainText("could not be downloaded", { timeout: 20_000 });
    await expect(screen.getByRole("button", { name: "Retry" })).toBeVisible();
    await screen.getByRole("button", { name: "Enter anyway" }).click();
    await loaderGone(page);
    // The page still works: the title and the server-drawn overview are there, with a retry for the map.
    await expect(page.getByRole("heading", { name: /The Marvel Multiverse, mapped/i })).toBeVisible();
    await expect(page.getByTestId("graph-preview").first()).toBeAttached();
    await expect(page.getByRole("alert").getByRole("button", { name: "Retry" })).toBeVisible();
    await context.close();
  });

  test("respects reduced motion", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto("/", { waitUntil: "commit" });
    const anim = await page.locator(".app-loader__rings").evaluate((el) => getComputedStyle(el).animationName);
    expect(anim).toBe("none");
    await loaderGone(page);
    await context.close();
  });

  test("pages without the map open as soon as the interface is ready", async ({ browser }) => {
    const context = await browser.newContext();
    await context.addInitScript(() => localStorage.setItem("mcu-explorer:intro-seen", "earlier"));
    const page = await context.newPage();
    await page.goto("/about");
    await loaderGone(page);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await context.close();
  });

  test("the previous viewing position is restored on the next visit", async ({ browser, isMobile }) => {
    test.skip(isMobile, "desktop viewport");
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await context.addInitScript(() => localStorage.setItem("mcu-explorer:intro-seen", "earlier"));
    const page = await context.newPage();
    await page.goto("/");
    await loaderGone(page);
    await page.getByRole("button", { name: "Zoom in" }).click();
    await page.getByRole("button", { name: "Zoom in" }).click();
    await page.waitForTimeout(1000);
    const saved = JSON.parse((await page.evaluate(() => localStorage.getItem("mcu-explorer:map-view")))!);
    expect(Math.abs(saved.zoom - (await cyZoom(page))) / saved.zoom).toBeLessThan(0.02);
    // A new session (not a same-session reload) with the same storage.
    const next = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: await context.storageState() })).newPage();
    // Record the restore task's final state from inside the page (the screen may close right after).
    await next.addInitScript(() => {
      new MutationObserver(() => {
        const li = [...document.querySelectorAll("[data-app-loader] li")].find((el) => el.textContent?.includes("Restoring previous viewing position"));
        if (li && li.getAttribute("data-state") !== "pending") (window as unknown as { __restore: string }).__restore = `${li.getAttribute("data-state")} ${li.textContent}`;
      }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
    });
    await next.goto("/", { waitUntil: "commit" });
    await expect(next.getByTestId("graph-canvas")).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
    await expect.poll(() => next.evaluate(() => (window as unknown as { __restore?: string }).__restore ?? "")).toMatch(/^done .*restored/);
    expect(Math.abs((await cyZoom(next)) - saved.zoom) / saved.zoom).toBeLessThan(0.02);
    await context.close();
  });
});

test.describe("upcoming release countdown", () => {
  const widget = (page: Page) => page.getByTestId("upcoming-widget");
  const pill = (page: Page) => page.getByTestId("upcoming-pill");
  const reopen = (page: Page) => page.getByTestId("upcoming-reopen");

  test("counts down live, browses projects, and minimizes, closes and reopens — remembering the choice", async ({ page, isMobile }) => {
    await page.goto("/");
    await graphReady(page);
    if (isMobile) {
      // Phones start minimized so the map is not covered.
      await expect(pill(page)).toBeVisible();
      await expect(widget(page)).toHaveCount(0);
      await pill(page).getByRole("button", { name: /Expand/ }).click();
    }
    await expect(widget(page)).toBeVisible();
    await expect(widget(page).getByRole("heading", { name: "Avengers: Doomsday" })).toBeVisible();
    const timer = widget(page).getByRole("timer");
    const first = await timer.textContent();
    await expect.poll(() => timer.textContent(), { timeout: 3000 }).not.toBe(first);

    await widget(page).getByRole("button", { name: "Next upcoming release" }).click();
    await expect(widget(page).getByText(/^2 \/ \d+$/)).toBeVisible();
    await widget(page).getByRole("button", { name: "Series", exact: true }).click();
    await expect(widget(page).getByText(/^1 \/ \d+$/)).toBeVisible();
    await expect(widget(page).getByText(/Series ·|Animated ·/).first()).toBeVisible();
    await widget(page).getByRole("button", { name: "All", exact: true }).click();

    await widget(page).getByRole("button", { name: "Minimize upcoming releases" }).click();
    await expect(pill(page)).toContainText(/Upcoming\s*\d+[DH]/i);
    await page.reload();
    await graphReady(page);
    await expect(pill(page)).toBeVisible();

    await pill(page).getByRole("button", { name: "Close upcoming releases" }).click();
    await expect(pill(page)).toHaveCount(0);
    await expect(reopen(page)).toBeVisible();
    await page.reload();
    await graphReady(page);
    await expect(widget(page)).toHaveCount(0); // a closed widget stays closed
    await reopen(page).click();
    await expect(isMobile ? pill(page) : widget(page)).toBeVisible();
  });

  test("can be turned off entirely and back on from the Upcoming page", async ({ page, isMobile }) => {
    await page.goto("/");
    await graphReady(page);
    if (isMobile) await pill(page).getByRole("button", { name: /Expand/ }).click();
    await widget(page).getByRole("button", { name: "Turn off" }).click();
    await expect(widget(page)).toHaveCount(0);
    await expect(reopen(page)).toHaveCount(0);
    await page.goto("/upcoming");
    const box = page.getByRole("checkbox", { name: "Show the release countdown on the Universe map" });
    await expect(box).not.toBeChecked();
    await box.check();
    await page.goto("/");
    await graphReady(page);
    await expect(isMobile ? pill(page) : widget(page)).toBeVisible();
  });

  test("steps aside while a project panel is open", async ({ page, isMobile }) => {
    test.skip(isMobile, "the jump box sits in the phone filter sheet; covered on desktop");
    await page.goto("/");
    await graphReady(page);
    await expect(widget(page)).toBeVisible();
    await page.getByLabel("Jump to a project on the graph").fill("endgame");
    await page.getByRole("button", { name: /^Avengers: Endgame\s*2019$/ }).click();
    await expect(page.getByTestId("detail-panel")).toBeVisible();
    await expect(widget(page)).toHaveCount(0);
  });
});

test.describe("where to watch", () => {
  test("shows direct title links for the chosen region, India first, and remembers the region", async ({ page }) => {
    await page.goto("/projects/iron-man");
    const section = page.getByTestId("where-to-watch");
    await expect(section).toHaveAttribute("data-region", "IN");
    const providers = () => section.getByTestId("provider-card").evaluateAll((els) => els.map((e) => e.getAttribute("data-provider")));
    expect(await providers()).toContain("jiohotstar");
    expect(await providers()).not.toContain("disney-plus"); // Disney+ does not operate in India
    await expect(section.getByText(/not verified/).first()).toBeVisible();
    const link = section.getByTestId("provider-card").first().getByRole("link");
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);

    await section.getByLabel("Streaming region").selectOption("US");
    await expect(section).toHaveAttribute("data-region", "US");
    expect(await providers()).toContain("disney-plus");
    expect(await providers()).not.toContain("jiohotstar");

    await page.goto("/projects/thor");
    await expect(page.getByTestId("where-to-watch")).toHaveAttribute("data-region", "US");
  });

  test("an unreleased project has no availability", async ({ page }) => {
    await page.goto("/projects/avengers-doomsday");
    await expect(page.getByTestId("where-to-watch")).toHaveAttribute("data-state", "unreleased");
    await expect(page.getByTestId("where-to-watch").getByRole("link")).toHaveCount(0);
  });

  test("the Watch Guide shows the same records as the project page", async ({ page }) => {
    await page.goto("/watch-guide");
    const card = page.getByTestId("watch-card").filter({ hasText: "Iron Man" }).first();
    await card.getByRole("button", { name: /Where to watch/ }).click();
    const panel = card.getByTestId("where-to-watch");
    await expect(panel).toHaveAttribute("data-region", "IN");
    expect(await panel.getByTestId("provider-card").evaluateAll((els) => els.map((e) => e.getAttribute("data-provider")))).toContain("jiohotstar");
  });
});

test.describe("Legacy & Lineage", () => {
  const overlaps = (boxes: { x: number; y: number; width: number; height: number }[]) =>
    boxes.some((a, i) => boxes.slice(i + 1).some((b) => a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1));

  test("has its own nav item and page", async ({ page, isMobile }) => {
    await page.goto("/");
    if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("navigation", { name: isMobile ? "Mobile" : "Main" }).getByRole("link", { name: "Legacy & Lineage" }).click();
    await expect(page).toHaveURL(/\/legacy$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Marvel\s*Legacies/i);
    await expect(page.getByTestId("featured-families").locator("[data-family-card]")).not.toHaveCount(0);
  });

  test("every family tree draws without overlapping people", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto("/legacy");
    const ids = await page.locator("[data-family-link]").evaluateAll((els) => els.map((e) => e.getAttribute("data-family-link")!));
    // The A–Z list holds every family.
    await page.getByRole("tab", { name: "A–Z" }).click();
    const all = await page.locator("[data-family-link]").evaluateAll((els) => els.map((e) => e.getAttribute("data-family-link")!));
    expect(all.length).toBeGreaterThanOrEqual(ids.length);
    for (const id of all) {
      await page.goto(`/legacy?family=${id}`);
      const tree = page.getByTestId("lineage-tree");
      await expect(tree).toHaveAttribute("data-family", id);
      const nodes = tree.locator("[data-person]");
      expect(await nodes.count(), id).toBeGreaterThan(1);
      // Let the entrance animations finish before measuring.
      await expect
        .poll(() =>
          page.evaluate(
            () =>
              document.getAnimations().filter((a) => {
                const t = (a.effect as KeyframeEffect | null)?.target;
                return a.playState === "running" && t instanceof Element && !!t.closest("[data-testid=lineage-tree]");
              }).length,
          ),
        )
        .toBe(0);
      const boxes = await nodes.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
      expect(overlaps(boxes), `${id} has overlapping people`).toBe(false);
    }
  });

  test("selecting a person opens their details and the bloodline trace", async ({ page }) => {
    await page.goto("/legacy?family=stark");
    const tree = page.getByTestId("lineage-tree");
    await tree.locator('[data-person="tony-stark"] button[aria-pressed]').click();
    const panel = page.getByTestId("lineage-panel");
    await expect(panel).toHaveAttribute("data-person", "tony-stark");
    await expect(panel).toContainText("Howard Stark");
    await expect(panel).toContainText("Morgan Stark");
    await expect(panel.getByRole("link", { name: /Open character page/ })).toHaveAttribute("href", "/characters/tony-stark");
    // Character pictures, not actor photos, and they load.
    const pic = tree.locator('[data-person="morgan-stark"] img');
    await expect(pic).toHaveAttribute("src", /characters%2Fmorgan-stark|characters\/morgan-stark/);
    await expect.poll(() => pic.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBeGreaterThan(0);
    await expect(page).toHaveURL(/person=tony-stark/);
    // Tracing descendants leaves Howard dimmed and Morgan lit.
    await panel.getByTestId("trace-bloodline").getByRole("button", { name: "Descendants" }).click();
    await expect(tree.locator('[data-person="howard-stark"]')).toHaveClass(/opacity-35/);
    await expect(tree.locator('[data-person="morgan-stark"]')).not.toHaveClass(/opacity-35/);
  });

  test("branches collapse and expand, and line types can be hidden", async ({ page, isMobile }) => {
    await page.goto("/legacy?family=asgard");
    const tree = page.getByTestId("lineage-tree");
    await expect(tree.locator('[data-person="loki"]')).toHaveCount(1);
    if (isMobile) {
      // Phones: fold from the details panel (the tree's own toggles are small at full-tree zoom).
      await page.getByTestId("lineage-overview").getByRole("button", { name: "Odin" }).click();
      await page.getByTestId("lineage-panel").getByRole("button", { name: "Collapse this branch" }).click();
    } else await tree.getByRole("button", { name: "Collapse Odin's descendants" }).click();
    await expect(tree.locator('[data-person="loki"]')).toHaveCount(0);
    await expect(tree.locator('[data-person="laufey"]')).toHaveCount(0);
    await expect(tree.locator('[data-person="frigga"]')).toHaveCount(1);
    if (isMobile) await page.getByTestId("lineage-panel").getByRole("button", { name: "Expand this branch" }).click();
    else await tree.getByRole("button", { name: "Expand Odin's descendants" }).click();
    await expect(tree.locator('[data-person="loki"]')).toHaveCount(1);

    await expect(tree.locator('.lineage-edge[data-style="adoptive"]')).not.toHaveCount(0);
    await page.getByTestId("lineage-legend").locator('[data-style="adoptive"]').click();
    await expect(tree.locator('.lineage-edge[data-style="adoptive"]')).toHaveCount(0);
  });

  test("zoom controls move the camera", async ({ page }) => {
    await page.goto("/legacy?family=khan");
    const stage = page.getByTestId("lineage-tree").locator("> div").first();
    // Wait for the first framing.
    await expect.poll(() => stage.evaluate((e) => e.style.transform)).toContain("scale");
    const fitButton = page.getByRole("button", { name: "Fit whole tree" });
    await fitButton.click();
    await page.waitForTimeout(900);
    const fitted = await stage.evaluate((e) => e.style.transform);
    await page.getByRole("button", { name: "Zoom in" }).click();
    await expect.poll(() => stage.evaluate((e) => e.style.transform)).not.toBe(fitted);
    await fitButton.click();
    await expect.poll(() => stage.evaluate((e) => e.style.transform)).toBe(fitted);
  });

  test("search, continuities and connections stay within one continuity", async ({ page }) => {
    await page.goto("/legacy");
    await page.getByRole("searchbox", { name: /Search a character/ }).fill("Laufey");
    await page.getByRole("listbox", { name: "Search results" }).getByRole("option", { name: /Laufey/ }).click();
    await expect(page.getByTestId("lineage-tree")).toHaveAttribute("data-family", "asgard");
    await expect(page.getByTestId("lineage-panel")).toHaveAttribute("data-person", "laufey");

    // Switching continuity changes the tree to that universe's family.
    await page.getByTestId("continuity-switch").selectOption("raimi");
    await expect(page.getByTestId("lineage-tree")).toHaveAttribute("data-family", "parker-raimi");

    const tool = page.getByTestId("connection-tool");
    await tool.getByTestId("link-a").selectOption("kamala-khan");
    await tool.getByTestId("link-b").selectOption("aisha");
    await expect(tool.getByTestId("connection-result")).toContainText("Sana Ali");
    await tool.getByTestId("link-b").selectOption("peter-parker-raimi");
    await expect(tool.getByTestId("connection-result")).toContainText("different continuities");
  });

  test("other continuities are linked but kept separate", async ({ page }) => {
    await page.goto("/legacy?family=parker-raimi&person=peter-parker-raimi");
    const panel = page.getByTestId("lineage-panel");
    await expect(panel).toContainText("In other continuities");
    await panel.getByRole("button", { name: /Webb/ }).click();
    await expect(page.getByTestId("lineage-tree")).toHaveAttribute("data-family", "parker-webb");
    await expect(page.getByTestId("lineage-panel")).toContainText("Richard Parker");
    await expect(page.getByTestId("lineage-tree").locator('[data-person="ben-parker-raimi"]')).toHaveCount(0);
  });
});
