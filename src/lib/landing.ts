/**
 * Live rails for the landing, read from veereel.tv's own homepage.
 *
 * The mockup's rail titles and figures are placeholders — they must
 * never be shown as data. The homepage renders its Hot Right Now and
 * Most Played rails server-side with the figure quoted exactly as the
 * source quotes it ("+2.3M views in 3 days", "789M plays"), so the
 * app fetches that page and reads the two sections out of the HTML.
 * Nothing here invents a rank, a figure or a title: a card with no
 * verified figure shows no figure, and a failed fetch leaves the
 * rails empty rather than filling them with made-up titles.
 *
 * Display form of a figure follows the approved mockup (DramaBox
 * treatment, Keldon's example "▶ 3.2M in 3 days"): the leading "+"
 * and the word "views" are dropped, the number and the time window
 * stay exactly as quoted ("+2.3M views in 3 days" -> "2.3M in
 * 3 days"). A figure without that shape ("789M plays") is shown
 * unchanged.
 */

export interface RailTitle {
  id: string;
  title: string;
  coverUrl: string;
  /** Verified figure exactly as quoted, e.g. "+2.3M views in 3 days". */
  figure: string | null;
  episodeCount: number | null;
  trope: string | null;
}

export interface Rails {
  hotRightNow: RailTitle[];
  mostPlayed: RailTitle[];
}

/** "▶ 2.3M in 3 days" — the mockup's display form of a live figure. */
export function displayFigure(figure: string | null): string | null {
  if (!figure) return null;
  const m = figure.match(/^\+?([\d.]+[KM]?)\s+views?\s+in\s+(.+)$/i);
  if (m) return `${m[1]} in ${m[2]}`;
  return figure;
}

function sectionHtml(html: string, heading: string): string {
  const i = html.indexOf(`>${heading}</h2>`);
  if (i < 0) return "";
  const j = html.indexOf("</section>", i);
  return j < 0 ? "" : html.slice(i, j);
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function parseCards(section: string): RailTitle[] {
  const out: RailTitle[] = [];
  const cardRe =
    /<a[^>]*href="\/title\/([0-9a-f-]+)"[^>]*>([\s\S]*?)<\/a>/g;
  let m: RegExpExecArray | null;
  while ((m = cardRe.exec(section)) !== null) {
    const inner = m[2];
    const img = /<img src="([^"]+)" alt="([^"]+)"/.exec(inner);
    if (!img) continue;
    const badge = /text-white left-3 top-3">([^<]+)<\/span>/.exec(inner);
    const eps = /(\d+)<!-- --> eps/.exec(inner);
    const trope = /opacity-50">·<\/span><span>([^<]*)<\/span>/.exec(inner);
    out.push({
      id: m[1],
      title: decodeEntities(img[2]),
      coverUrl: img[1],
      figure: badge ? badge[1] : null,
      episodeCount: eps ? Number(eps[1]) : null,
      trope: trope ? trope[1].trim() || null : null,
    });
  }
  return out;
}

/** Fetch the live rails from veereel.tv. Throws on network failure. */
export async function fetchRails(): Promise<Rails> {
  const res = await fetch("https://www.veereel.tv/", {
    headers: { Accept: "text/html" },
  });
  if (!res.ok) throw new Error(`veereel.tv answered ${res.status}`);
  const html = await res.text();
  return {
    hotRightNow: parseCards(sectionHtml(html, "Hot right now")),
    mostPlayed: parseCards(sectionHtml(html, "Most played of all time")),
  };
}
