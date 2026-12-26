/**
 * VeeWatch v1 — shared config.
 *
 * The app talks to the web's API origin (veereel.tv/api) — no new
 * backend service. For local/preview verification the origin can be
 * overridden at build time with EXPO_PUBLIC_VEEWATCH_API_URL.
 */
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_VEEWATCH_API_URL ?? "https://www.veereel.tv";

export const SERIES_NAME = "Kipenzi, Inc.";
/** The series cover is a stable public asset on veereel.tv. */
export const SERIES_COVER_URL = `${API_BASE_URL}/covers/kipenzi-inc.jpg`;

export const SERIES_LOGLINE =
  "Beneath the glittering glass storefront of Nairobi's most exclusive fashion boutique, a ruined former event planner and a cynical framed hacker run an off-the-books fixer agency for the city's desperate elite.";

/**
 * The guest gate, mirrored from the server
 * (veereel apps/web/src/lib/veewatch/playback-gate.ts — decided by
 * Keldon 26 Dec 2026): guests watch the trailer (episode 0) and
 * Episode 1 before signing in; Episodes 2–4 need a session. The
 * server is the authority — this copy only decides what the UI
 * shows before the API answers (401 for a locked episode).
 */
export function guestMayPlayEpisode(episodeNumber: number): boolean {
  return episodeNumber <= 1;
}

export function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

/** Veereel brand: gold on navy. */
export const theme = {
  background: "#0A1128",
  surface: "#131C33",
  surfaceBorder: "#22304F",
  text: "#F5F1E8",
  muted: "#9AA5B8",
  gold: "#D4A017",
  goldSoft: "#E8C766",
  danger: "#E0655A",
} as const;
