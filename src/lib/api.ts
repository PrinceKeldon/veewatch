/**
 * Typed client for the veereel.tv API routes VeeWatch uses (M1/M2).
 *
 * Auth is the web's My VeeWatch session, carried as a cookie
 * header: the app stores the raw session token in SecureStore and
 * sends `Cookie: my_kilig_viewer_session=<token>` — the server
 * reads it exactly like the browser's cookie. No auth header, no
 * second auth system; one source of truth with the web.
 *
 * Every function takes the session token explicitly (the auth
 * provider owns it) so the transport stays testable without the
 * React tree.
 */
import { API_BASE_URL, SERIES_NAME } from "./config";

export type EpisodeKind = "EPISODE" | "TRAILER";

export interface Episode {
  id: string;
  series: string;
  episodeNumber: number;
  kind: EpisodeKind;
  title: string;
  durationSeconds: number;
  /** Short-lived signed URL (1h) when the episode has poster art; null for the trailer. */
  coverUrl: string | null;
}

export interface PlaybackEpisode {
  id: string;
  series: string;
  episodeNumber: number;
  kind: EpisodeKind;
  title: string;
  durationSeconds: number;
}

export interface PlaybackResponse {
  episode: PlaybackEpisode;
  /** Short-lived signed stream URL (1h). Never logged, never shown. */
  streamUrl: string;
  expiresIn: number;
}

export interface ProgressRow {
  episodeId: string;
  series: string;
  episodeNumber: number;
  kind: EpisodeKind;
  title: string;
  durationSeconds: number;
  positionSeconds: number;
  completed: boolean;
  updatedAt: string;
}

export interface Viewer {
  id: string;
  email: string;
  displayName: string | null;
  emailVerifiedAt: string | null;
}

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(
  path: string,
  opts: { method?: string; body?: unknown; token?: string | null } = {},
): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (opts.token) {
    headers.Cookie = `my_kilig_viewer_session=${opts.token}`;
  }
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: opts.method ?? "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const data = (await res.json().catch(() => null)) as
    | { error?: string }
    | T
    | null;
  if (!res.ok) {
    const message =
      data && typeof data === "object" && "error" in data && data.error
        ? data.error
        : `Request failed (${res.status}).`;
    throw new ApiError(res.status, message);
  }
  return data as T;
}

/** GET /api/episodes?series=… — public, no session needed. */
export async function getEpisodes(
  series: string = SERIES_NAME,
): Promise<Episode[]> {
  const data = await request<{ series: string; episodes: Episode[] }>(
    `/api/episodes?series=${encodeURIComponent(series)}`,
  );
  return data.episodes;
}

/**
 * GET /api/playback?episode=… — auth optional. Throws ApiError 401
 * when the guest gate closes the episode (sign in first), 403 when
 * the series owner hasn't opened playback, 503 when playback isn't
 * configured server-side.
 */
export async function getPlayback(
  episodeId: string,
  token?: string | null,
): Promise<PlaybackResponse> {
  return request<PlaybackResponse>(
    `/api/playback?episode=${encodeURIComponent(episodeId)}`,
    { token },
  );
}

/** GET /api/progress?series=… — session required. */
export async function getProgress(
  token: string,
  series: string = SERIES_NAME,
): Promise<ProgressRow[]> {
  const data = await request<{ progress: ProgressRow[] }>(
    `/api/progress?series=${encodeURIComponent(series)}`,
    { token },
  );
  return data.progress;
}

/** POST /api/progress — session required (the player calls this in M3). */
export async function postProgress(
  token: string,
  episodeId: string,
  positionSeconds: number,
): Promise<ProgressRow> {
  const data = await request<{ progress: ProgressRow }>("/api/progress", {
    method: "POST",
    body: { episodeId, positionSeconds },
    token,
  });
  return data.progress;
}

export interface SavedTitle {
  id: string;
  name: string;
  coverImageUrl: string | null;
  episodeCount: number | null;
  tropeTags: string[];
}

export interface WatchState {
  title: SavedTitle;
  status: string;
  currentEpisode: number | null;
  updatedAt: string;
}

/** GET /api/my-veewatch/watch — the viewer's diary, newest first. */
export async function getWatchStates(token: string): Promise<WatchState[]> {
  const data = await request<{ watchStates: WatchState[] }>(
    "/api/my-veewatch/watch",
    { token },
  );
  return data.watchStates;
}

/** POST /api/my-veewatch/auth/request-link — { email, client: "app" }. */
export async function requestMagicLink(email: string): Promise<{
  ok: boolean;
  emailSent: boolean;
  message: string;
}> {
  return request<{ ok: boolean; emailSent: boolean; message: string }>(
    "/api/my-veewatch/auth/request-link",
    { method: "POST", body: { email, client: "app" } },
  );
}

/** GET /api/my-veewatch/account — the signed-in viewer, or 401. */
export async function getAccount(token: string): Promise<Viewer> {
  const data = await request<{ viewer: Viewer }>("/api/my-veewatch/account", {
    token,
  });
  return data.viewer;
}

/** POST /api/my-veewatch/auth/logout — ends the current session. */
export async function logout(token: string): Promise<void> {
  await request<{ ok: boolean }>("/api/my-veewatch/auth/logout", {
    method: "POST",
    token,
  });
}
