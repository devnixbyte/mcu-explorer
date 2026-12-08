import { describe, expect, it } from "vitest";
import { datesIn, italicLinkTitles, parseEpisodes, parseInfobox, plain, usDate } from "../src/lib/sync/wiki";

describe("wikitext parsing", () => {
  it("reads film and start date templates, preferring the US date", () => {
    expect(usDate("{{Film date|2008|04|14|Sydney|2008|05|02|United States}}")).toBe("2008-05-02");
    expect(usDate("{{Start date|2021|1|15}}")).toBe("2021-01-15");
    expect(datesIn("{{Start date|2027|10|}}")).toEqual([]);
  });

  it("strips references, comments and link markup", () => {
    expect(plain("[[Jon Favreau]]<ref>x</ref><!-- c -->")).toBe("Jon Favreau");
    expect(plain("{{Plainlist|\n* [[Anthony Russo]]\n* [[Joe Russo]]}}")).toBe("Anthony Russo, Joe Russo");
  });

  it("parses infobox parameters through nested templates", () => {
    const ib = parseInfobox(
      "{{Infobox film\n| name = Iron Man\n| released = {{Film date|2008|05|02}}\n| runtime = 126 minutes<ref>a|b</ref>\n}}",
    );
    expect(ib?.kind).toBe("film");
    expect(usDate(ib!.params.released)).toBe("2008-05-02");
  });

  it("expands multi-part episodes and skips podcast tables", () => {
    const text = `== Season 1 ==
{{Episode table |episodes=
{{Episode list |EpisodeNumber_1=1 |EpisodeNumber_2=2 |Title=Night of the Sentinels |OriginalAirDate_1={{Start date|1992|10|31}} |OriginalAirDate_2={{Start date|1992|11|7}}}}
{{Episode list |EpisodeNumber=3 |Title="Enter Magneto" |OriginalAirDate={{Start date|1992|11|27}}}}
}}
== Podcast ==
{{Episode table |anchor=pod |episodes=
{{Episode list |EpisodeNumber=1 |Title=Podcast 1}}
}}`;
    const eps = parseEpisodes(text);
    expect(eps.map((e) => [e.number, e.title, e.date, e.section])).toEqual([
      [1, "Night of the Sentinels – Part 1", "1992-10-31", "Season 1"],
      [2, "Night of the Sentinels – Part 2", "1992-11-07", "Season 1"],
      [3, "Enter Magneto", "1992-11-27", "Season 1"],
    ]);
  });

  it("collects italic links for new-title detection", () => {
    expect(italicLinkTitles("''[[Iron Man (2008 film)|Iron Man]]'' and ''[[Thor]]''")).toEqual([
      { page: "Iron Man (2008 film)", label: "Iron Man" },
      { page: "Thor", label: "Thor" },
    ]);
  });
});
