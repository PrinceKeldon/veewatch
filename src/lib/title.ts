/**
 * In-app title detail, read from veereel.tv's own title page.
 *
 * There is no public title-detail API on the web (the page is
 * server-rendered from Prisma), so this reads the same page the
 * browser shows — the same approach src/lib/landing.ts already
 * uses for the homepage rails. The fields come from the page's
 * own JSON-LD block (name, synopsis, cover, language, episode
 * count, genre tags), the "EN · ongoing · 26 episodes" meta line,
 * and the availability entries (platform + deep link) embedded in
 * the page. Nothing here is invented: a field the page doesn't
 * carry comes back null and the screen hides it, and a failed
 * fetch throws instead of filling the screen with made-up data.
 *
 * If the web ever gains a GET /api/title?id=… endpoint, this
 * module should switch to it — it would be one JSON call instead
 * of parsing HTML, and immune to page-markup changes.
 */
import { ApiError } from "./api";

export interface TitlePlatform {
  platform: string;
  /** The platform's own title page — never a stream URL. */
  url: string;
}

export interface TitleDetail {
  id: string;
  name: string;
  synopsis: string | null;
  coverUrl: string | null;
  language: string | null;
  /** e.g. "ongoing" | "completed" — null when the page doesn't say. */
  status: string | null;
  episodeCount: number | null;
  /** Genre tags from the page's JSON-LD (tropes and moods mixed). */
  tags: string[];
  /** Active platforms, in page order. Empty for unlisted titles. */
  platforms: TitlePlatform[];
}

interface JsonLd {
  "@type"?: unknown;
  name?: unknown;
  description?: unknown;
  image?: unknown;
  inLanguage?: unknown;
  numberOfEpisodes?: unknown;
  genre?: unknown;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function asTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((t): t is string => typeof t === "string" && t !== "");
}

/** The page's TVSeries JSON-LD block — the first script tag that parses as one. */
function parseJsonLd(html: string): JsonLd | null {
  const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    try {
      const data = JSON.parse(m[1]) as JsonLd;
      if (data && data["@type"] === "TVSeries") return data;
    } catch {
      // Not JSON, or not the block we want — keep looking.
    }
  }
  return null;
}

/**
 * Availability lives in the page's embedded flight payload, where
 * the quotes are backslash-escaped — hence the optional \\? around
 * each quote. The web only renders active availability, so the
 * first entry per platform is the current one.
 */
function parsePlatforms(html: string): TitlePlatform[] {
  const re =
    /\\?"platform\\?":\\?"([^"\\]+)\\?",\\?"deepLinkUrl\\?":\\?"([^"\\]+)\\?"/g;
  const seen = new Set<string>();
  const out: TitlePlatform[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    out.push({ platform: m[1], url: m[2] });
  }
  return out;
}

/** "EN · ongoing · 26 episodes" — the meta line under the title. */
function parseStatusLine(html: string): {
  language: string | null;
  status: string | null;
  episodeCount: number | null;
} {
  const m =
    /([A-Z]{2}) · (ongoing|completed|hiatus|dropped) · (\d+) episodes/.exec(
      html,
    );
  if (!m) return { language: null, status: null, episodeCount: null };
  return { language: m[1], status: m[2], episodeCount: Number(m[3]) };
}

/**
 * Fetch one title's detail by its veereel.tv id. Throws ApiError
 * 404 when the title doesn't exist (or is an unpublished draft),
 * and a plain Error on network failure.
 */
export async function fetchTitle(id: string): Promise<TitleDetail> {
  const res = await fetch(`https://www.veereel.tv/title/${encodeURIComponent(id)}`, {
    headers: { Accept: "text/html" },
  });
  if (res.status === 404) {
    throw new ApiError(404, "That title isn't on Veereel.");
  }
  if (!res.ok) {
    throw new ApiError(res.status, `veereel.tv answered ${res.status}.`);
  }
  const html = await res.text();
  const ld = parseJsonLd(html);
  if (!ld || !asString(ld.name)) {
    throw new Error("Couldn't read this title from veereel.tv.");
  }
  const statusLine = parseStatusLine(html);
  return {
    id,
    name: asString(ld.name) as string,
    synopsis: asString(ld.description),
    coverUrl: asString(ld.image),
    language: asString(ld.inLanguage) ?? statusLine.language,
    status: statusLine.status,
    episodeCount:
      typeof ld.numberOfEpisodes === "number"
        ? ld.numberOfEpisodes
        : statusLine.episodeCount,
    tags: asTags(ld.genre),
    platforms: parsePlatforms(html),
  };
}

/** "fantasy_romance" -> "Fantasy romance" — for the tag pills. */
export function humanizeTag(tag: string): string {
  const spaced = tag.replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
