"use client";

import { RotateCcw, WifiOff } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { loader, PAGE_TASKS, progressOf, STAGE_LABEL, useLoader, type LoaderTask, type Stage } from "@/lib/loader";
import "./app-loader.css";

/**
 * The cinematic loading screen shown on the first load of any page (in-app navigation never shows
 * it). It reports real work only: each line is a task the app marks done (see src/lib/loader.ts),
 * and the progress counts those tasks. Optional work, such as posters beyond the opening view,
 * never blocks entry.
 *
 * Visits: a first visit plays the full intro (it can be skipped once it has started); a returning
 * visitor gets a short one; a reload in the same browser session skips the screen entirely (an
 * inline script in the layout decides before first paint, see INTRO_SCRIPT). Reduced-motion users
 * get a static version. A CSS failsafe hides the screen after 15 s even if scripts never run, and the
 * screen offers a retry and a way in if something fails or takes too long.
 */
const MIN_SHOWN = { full: 2600, short: 450, none: 0 } as const;
type Intro = keyof typeof MIN_SHOWN;
const SKIP_AFTER = 1100;
const SLOW_AFTER = 6000;
const STUCK_AFTER = 20000;
const SEEN_KEY = "mcu-explorer:intro-seen";
const SESSION_KEY = "mcu-explorer:session";

/** Runs before first paint: chooses the intro for this visit without a flash. */
export const INTRO_SCRIPT = `try{var d=document.documentElement,s=sessionStorage.getItem("${SESSION_KEY}"),l=localStorage.getItem("${SEEN_KEY}");d.dataset.intro=s?"none":l?"short":"full";d.dataset.appLoading=""}catch(e){document.documentElement.dataset.intro="full"}`;

const STAGES: Stage[] = ["init", "data", "graph", "final"];

const subscribeNever = () => () => {};
const subscribeOnline = (fn: () => void) => {
  window.addEventListener("online", fn);
  window.addEventListener("offline", fn);
  return () => {
    window.removeEventListener("online", fn);
    window.removeEventListener("offline", fn);
  };
};

export function AppLoader() {
  const { tasks, error } = useLoader();
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  // Decided before first paint by INTRO_SCRIPT; read, never changed, so no hydration mismatch.
  const intro = useSyncExternalStore(subscribeNever, () => (document.documentElement.dataset.intro as Intro) ?? "full", () => "full" as Intro);
  const [gone, setGone] = useState(false);
  // Time-based states flip on one-off timers (no ticking re-renders while the app initialises).
  const [timers, setTimers] = useState({ skippable: false, minFull: false, minShort: false, slow: false, stuck: false });
  const [skipped, setSkipped] = useState(false);
  // The reader chose to go in before everything finished (after an error or a long wait).
  const [entered, setEntered] = useState(false);

  // The shell has hydrated: the loader takes over from the CSS failsafe and registers its own work.
  useEffect(() => {
    const d = document.documentElement;
    d.dataset.loaderLive = "";
    loader.register("shell", "Starting the interface", "init");
    loader.register("fonts", "Loading typefaces", "init");
    for (const [id, label, stage] of PAGE_TASKS[location.pathname] ?? []) loader.register(id, label, stage);
    loader.done("shell");
    const fonts = document.fonts?.ready ?? Promise.resolve();
    // Fonts never block for long: the system fallback is fine if a typeface is slow.
    Promise.race([fonts, new Promise((r) => setTimeout(r, 2500))]).then(() => loader.done("fonts"));
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {}
    const flip = (key: keyof typeof timers, ms: number) => setTimeout(() => setTimers((t) => ({ ...t, [key]: true })), ms);
    const ids = [
      flip("skippable", SKIP_AFTER),
      flip("minShort", MIN_SHOWN.short),
      flip("minFull", MIN_SHOWN.full),
      flip("slow", SLOW_AFTER),
      flip("stuck", STUCK_AFTER),
    ];
    return () => ids.forEach(clearTimeout);
  }, []);

  const { finished, total, complete } = progressOf(tasks);
  const shownLongEnough = skipped || intro === "none" || (intro === "short" ? timers.minShort : timers.minFull);
  const ready = entered || (complete && shownLongEnough);

  // Everything required is ready: remember the visit, reveal the site, and fade out.
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(SEEN_KEY, new Date().toISOString());
    } catch {}
    const d = document.documentElement;
    delete d.dataset.appLoading;
    d.dataset.appReady = "";
    const t = setTimeout(() => setGone(true), intro === "none" ? 0 : 520);
    return () => clearTimeout(t);
  }, [ready, intro]);

  const enterAnyway = () => {
    setSkipped(true);
    setEntered(true);
    for (const t of loader.get().tasks) if (t.state === "pending") loader.skip(t.id, "Entered before it finished; continues in the background");
  };

  if (gone) return null;
  const phase = ready ? "leaving" : "loading";
  const current = STAGES.find((s) => tasks.some((t) => t.stage === s && t.state === "pending")) ?? (complete ? "final" : "init");
  const slow = !complete && timers.slow;
  const stuck = !complete && timers.stuck;
  const pct = total ? Math.round((finished / total) * 100) : 0;
  const canSkip = intro === "full" && !skipped && timers.skippable && phase === "loading";
  const visible = tasks.filter((t) => t.state !== "skipped" || t.detail);

  return (
    <div
      data-app-loader
      data-state={phase === "loading" ? "loading" : "done"}
      role="dialog"
      aria-modal="true"
      aria-label="Loading MCU Explorer"
      aria-busy={phase === "loading"}
      className="app-loader"
    >
      <div className="app-loader__glow" aria-hidden />
      <div className="app-loader__inner">
        <Orrery tasks={tasks} />
        <h1 className="app-loader__title display">
          MCU <span>Explorer</span>
        </h1>
        <p className="app-loader__subtitle">Monitoring the multiverse</p>

        <div className="app-loader__status" aria-live="polite">
          <p className="app-loader__stage">{complete ? "Entering the multiverse" : STAGE_LABEL[current]}</p>
          <ul className="app-loader__tasks">
            {visible.map((t) => (
              <li key={t.id} data-state={t.state}>
                <span className="app-loader__dot" aria-hidden />
                <span className="app-loader__label">{t.label}</span>
                {t.detail && <span className="app-loader__detail">{t.detail}</span>}
              </li>
            ))}
          </ul>
          <div
            className="app-loader__bar"
            role="progressbar"
            aria-label="Loading progress"
            aria-valuemin={0}
            aria-valuemax={total || 1}
            aria-valuenow={finished}
            aria-valuetext={`${finished} of ${total} tasks complete`}
          >
            <span style={{ transform: `scaleX(${total ? finished / total : 0})` }} />
          </div>
          <p className="app-loader__count">
            {total ? `${finished} of ${total} tasks · ${pct}%` : "Starting…"}
          </p>
        </div>

        <div className="app-loader__notes">
          {!online && (
            <p className="app-loader__note">
              <WifiOff className="size-3.5" aria-hidden /> You&apos;re offline. Cached pages may still open; new data will load
              when the connection returns.
            </p>
          )}
          {slow && !stuck && !error && (
            <p className="app-loader__note">
              Taking longer than usual: the connection seems slow. Still working on{" "}
              {tasks.find((t) => t.state === "pending")?.label.toLowerCase() ?? "the last steps"}.
            </p>
          )}
          {(error || stuck) && (
            <p className="app-loader__note app-loader__note--error" role="alert">
              {error ?? "Loading is taking much longer than it should."}
            </p>
          )}
        </div>

        <div className="app-loader__actions">
          {canSkip && (
            <button type="button" className="app-loader__button" onClick={() => setSkipped(true)}>
              Skip intro
            </button>
          )}
          {(error || stuck) && (
            <>
              <button type="button" className="app-loader__button app-loader__button--primary" onClick={() => location.reload()}>
                <RotateCcw className="size-3.5" aria-hidden /> Retry
              </button>
              <button type="button" className="app-loader__button" onClick={enterAnyway}>
                Enter anyway
              </button>
            </>
          )}
          {slow && !stuck && !error && (
            <button type="button" className="app-loader__button" onClick={enterAnyway}>
              Enter now
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * The central temporal sphere with branching timeline strands. One node per task sits along the
 * strands and lights up when that task actually finishes.
 */
function Orrery({ tasks }: { tasks: LoaderTask[] }) {
  const strands = [
    { d: "M200 200 C 250 150, 300 120, 372 92", c: "#e54855" },
    { d: "M200 200 C 260 230, 310 270, 368 318", c: "#f1be7e" },
    { d: "M200 200 C 150 240, 110 280, 40 300", c: "#1df0f8" },
    { d: "M200 200 C 140 160, 100 130, 34 104", c: "#ad99fb" },
    { d: "M200 200 C 205 130, 215 80, 236 20", c: "#f5d933" },
    { d: "M200 200 C 190 270, 180 320, 160 384", c: "#40daa6" },
  ];
  // Positions along the strands for up to 12 task nodes (two per strand).
  const spots = [
    [286, 132], [244, 238], [120, 268], [120, 146], [210, 108], [186, 300],
    [350, 100], [330, 290], [64, 296], [58, 112], [230, 40], [166, 360],
  ];
  return (
    <svg className="app-loader__orrery" viewBox="0 0 400 400" aria-hidden>
      <defs>
        <radialGradient id="ld-core" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff4f0" stopOpacity="0.95" />
          <stop offset="22%" stopColor="#f0606c" stopOpacity="0.9" />
          <stop offset="60%" stopColor="#e54855" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#e54855" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g className="app-loader__strands">
        {strands.map((s, i) => (
          <g key={i}>
            <path d={s.d} stroke={s.c} strokeOpacity="0.22" strokeWidth="1.2" fill="none" />
            <path d={s.d} stroke={s.c} strokeWidth="1.6" fill="none" className="app-loader__flow" style={{ animationDelay: `${i * 0.35}s` }} />
          </g>
        ))}
      </g>
      <g className="app-loader__rings">
        <ellipse cx="200" cy="200" rx="78" ry="26" fill="none" stroke="#e54855" strokeOpacity="0.35" strokeWidth="1" />
        <ellipse cx="200" cy="200" rx="78" ry="26" fill="none" stroke="#f1be7e" strokeOpacity="0.25" strokeWidth="1" transform="rotate(60 200 200)" />
        <ellipse cx="200" cy="200" rx="78" ry="26" fill="none" stroke="#1df0f8" strokeOpacity="0.2" strokeWidth="1" transform="rotate(-60 200 200)" />
      </g>
      <circle cx="200" cy="200" r="64" fill="url(#ld-core)" className="app-loader__core" />
      <circle cx="200" cy="200" r="14" fill="#fff4f0" opacity="0.9" />
      {tasks.slice(0, spots.length).map((t, i) => (
        <circle
          key={t.id}
          cx={spots[i][0]}
          cy={spots[i][1]}
          r={t.state === "done" ? 5 : 3.5}
          className="app-loader__node"
          data-state={t.state}
          fill={t.state === "done" ? strands[i % strands.length].c : "#3b4052"}
        />
      ))}
    </svg>
  );
}
