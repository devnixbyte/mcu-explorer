import mcuFilms from "../../data/projects/mcu-films.json";
import mcuSeries from "../../data/projects/mcu-series.json";
import legacy from "../../data/projects/legacy.json";
import upcomingProjects from "../../data/projects/upcoming.json";
import characters from "../../data/characters.json";
import connections from "../../data/connections.json";
import canon from "../../data/canon.json";
import universes from "../../data/universes.json";
import storylines from "../../data/storylines.json";
import sources from "../../data/sources.json";
import upcoming from "../../data/upcoming.json";
import seasons from "../../data/seasons.json";
import history from "../../data/history.json";
import review from "../../data/review.json";
import verification from "../../data/verification.json";
import syncState from "../../data/sync-state.json";
import type { RawData } from "./schema";

/**
 * The data files. Curated: projects, canon, connections, characters, upcoming, sources.
 * Maintained by the refresh pipeline (`pnpm sync`): seasons' episodes, history, review,
 * verification and sync-state. To add a project, add it to data/projects, classify it in
 * data/canon.json and connect it in data/connections.json. No code changes needed.
 */
export const rawData: RawData = {
  projects: [...mcuFilms, ...mcuSeries, ...legacy, ...upcomingProjects],
  characters,
  connections,
  canon,
  universes,
  storylines,
  sources,
  upcoming,
  seasons,
  history,
  review,
  verification,
  syncState,
};
