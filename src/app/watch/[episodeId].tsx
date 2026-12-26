/**
 * Watch — the vertical player (M3).
 *
 * One shared expo-video player; the episode list is the playlist
 * (trailer → Ep 1 → Ep 4). Swipe up for the next episode, swipe
 * down for the previous, tap to play/pause, auto-advance when an
 * episode ends. Progress is reported every ~5s while playing, plus
 * on pause and on leaving; a signed-in viewer resumes from the
 * saved position. Guests have no server progress — they start each
 * episode from the beginning.
 *
 * The signed stream URL is fetched and held in memory only; it is
 * never logged and never shown on screen. The server is the
 * authority on the guest gate — a guest swiping to Episode 2 gets
 * the sign-in screen, not a playback error.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useEventListener } from "expo";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useVideoPlayer } from "expo-video";
import VerticalPlayer from "../../components/VerticalPlayer";
import {
  ApiError,
  getEpisodes,
  getPlayback,
  getProgress,
  postProgress,
  type Episode,
  type PlaybackResponse,
} from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { formatDuration, guestMayPlayEpisode, theme } from "../../lib/config";

type ScreenState = "loading" | "ready" | "locked" | "error";

/** Only post a position once the viewer is at least this far in. */
const MIN_REPORT_SECONDS = 1;
/** Report at most this often while playing. */
const REPORT_INTERVAL_MS = 5000;
/** Resume only when the saved position is this far from either end. */
const RESUME_MARGIN_SECONDS = 2;

export default function WatchScreen() {
  const { sessionToken, viewer } = useAuth();
  const params = useLocalSearchParams<{ episodeId?: string }>();
  const initialEpisodeIdRef = useRef(
    typeof params.episodeId === "string" ? params.episodeId : "",
  );

  const [episodes, setEpisodes] = useState<Episode[] | null>(null);
  const [index, setIndex] = useState(-1);
  const [playback, setPlayback] = useState<PlaybackResponse | null>(null);
  const [screen, setScreen] = useState<ScreenState>("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [lockMessage, setLockMessage] = useState(
    "Sign in to My VeeWatch to watch this episode.",
  );
  const [retryNonce, setRetryNonce] = useState(0);
  const [ended, setEnded] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const player = useVideoPlayer(null, (p) => {
    p.timeUpdateEventInterval = 1;
  });

  // Refs mirror state for the player event listeners (stable callbacks).
  const indexRef = useRef(index);
  const episodesRef = useRef<Episode[] | null>(null);
  const sessionTokenRef = useRef(sessionToken);
  const viewerRef = useRef(viewer);
  const screenRef = useRef(screen);
  const playingRef = useRef(false);
  const loadTokenRef = useRef(0);
  const playbackCacheRef = useRef(new Map<string, PlaybackResponse>());
  /** episodeId -> resume position, from GET /api/progress + our own posts. */
  const progressByEpisodeRef = useRef(new Map<string, number>());
  const pendingSeekRef = useRef<{ episodeId: string; position: number } | null>(null);
  const lastReportAtRef = useRef(0);
  /** Latest known position, for pause / blur / unmount reports. */
  const lastKnownRef = useRef<{ episodeId: string; positionSeconds: number } | null>(null);
  const wasPlayingRef = useRef(false);

  useEffect(() => {
    indexRef.current = index;
  }, [index]);
  useEffect(() => {
    episodesRef.current = episodes;
  }, [episodes]);
  useEffect(() => {
    sessionTokenRef.current = sessionToken;
    viewerRef.current = viewer;
  }, [sessionToken, viewer]);
  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  /** Best-effort progress post; a failed post never blocks playback. */
  const reportNow = useCallback(
    async (episodeId: string, positionSeconds: number) => {
      const token = sessionTokenRef.current;
      if (!token) return;
      const pos = Math.max(0, Math.floor(positionSeconds));
      if (pos < MIN_REPORT_SECONDS) return;
      try {
        const row = await postProgress(token, episodeId, pos);
        if (row.completed) progressByEpisodeRef.current.delete(episodeId);
        else progressByEpisodeRef.current.set(episodeId, row.positionSeconds);
      } catch {
        // Progress is best-effort; the next report retries.
      }
    },
    [],
  );
  const reportNowRef = useRef(reportNow);
  useEffect(() => {
    reportNowRef.current = reportNow;
  }, [reportNow]);

  function resumePositionFor(episode: Episode): number {
    const saved = progressByEpisodeRef.current.get(episode.id);
    if (saved === undefined) return 0;
    if (saved <= RESUME_MARGIN_SECONDS) return 0;
    if (saved >= episode.durationSeconds - RESUME_MARGIN_SECONDS) return 0;
    return saved;
  }

  const goToIndex = useCallback(
    (next: number) => {
      const eps = episodesRef.current;
      if (!eps || next < 0 || next >= eps.length) return;
      const outgoing = eps[indexRef.current];
      if (outgoing) {
        const pos = Math.floor(player.currentTime);
        if (pos >= MIN_REPORT_SECONDS) void reportNow(outgoing.id, pos);
      }
      setEnded(false);
      setIndex(next);
      router.setParams({ episodeId: eps[next].id });
    },
    [player, reportNow],
  );

  const togglePlayPause = useCallback(() => {
    if (player.playing) player.pause();
    else player.play();
  }, [player]);

  const replay = useCallback(() => {
    setEnded(false);
    player.currentTime = 0;
    player.play();
  }, [player]);

  // --- Player events -------------------------------------------------------

  useEventListener(player, "statusChange", ({ status }) => {
    if (status !== "readyToPlay") return;
    const pending = pendingSeekRef.current;
    const ep = episodesRef.current?.[indexRef.current];
    if (!pending || !ep || pending.episodeId !== ep.id) return;
    pendingSeekRef.current = null;
    if (pending.position > 0) player.currentTime = pending.position;
    player.play();
  });

  useEventListener(player, "playingChange", ({ isPlaying: playing }) => {
    playingRef.current = playing;
    setIsPlaying(playing);
    if (!playing) {
      const snap = lastKnownRef.current;
      if (snap && snap.positionSeconds >= MIN_REPORT_SECONDS) {
        void reportNow(snap.episodeId, snap.positionSeconds);
      }
    }
  });

  useEventListener(player, "timeUpdate", ({ currentTime: t }) => {
    setCurrentTime(t);
    const d = player.duration;
    if (d > 0) setDuration(d);
    const ep = episodesRef.current?.[indexRef.current];
    if (!ep) return;
    if (t >= MIN_REPORT_SECONDS) {
      lastKnownRef.current = { episodeId: ep.id, positionSeconds: t };
    }
    if (playingRef.current) {
      const now = Date.now();
      if (now - lastReportAtRef.current >= REPORT_INTERVAL_MS) {
        lastReportAtRef.current = now;
        void reportNow(ep.id, t);
      }
    }
  });

  useEventListener(player, "playToEnd", () => {
    const ep = episodesRef.current?.[indexRef.current];
    if (ep) void reportNow(ep.id, ep.durationSeconds);
    const idx = indexRef.current;
    const eps = episodesRef.current;
    if (!eps) return;
    if (idx < eps.length - 1) goToIndex(idx + 1);
    else setEnded(true);
  });

  // --- Data: episode list --------------------------------------------------

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const rows = await getEpisodes();
        if (cancelled) return;
        const sorted = [...rows].sort((a, b) => a.episodeNumber - b.episodeNumber);
        setEpisodes(sorted);
        const startIndex = Math.max(
          0,
          sorted.findIndex((ep) => ep.id === initialEpisodeIdRef.current),
        );
        setIndex(startIndex);
      } catch (err) {
        if (cancelled) return;
        setScreen("error");
        setErrorMessage(
          err instanceof ApiError
            ? err.message
            : "Couldn't load the episodes — check your connection.",
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [retryNonce]);

  // Signed-in progress rows, refreshed whenever the session appears.
  useEffect(() => {
    if (!sessionToken) return;
    let cancelled = false;
    getProgress(sessionToken)
      .then((rows) => {
        if (cancelled) return;
        for (const row of rows) {
          if (
            !row.completed &&
            row.positionSeconds > RESUME_MARGIN_SECONDS &&
            row.positionSeconds < row.durationSeconds - RESUME_MARGIN_SECONDS
          ) {
            progressByEpisodeRef.current.set(row.episodeId, row.positionSeconds);
          }
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [sessionToken]);

  // --- Load the current episode --------------------------------------------

  useEffect(() => {
    if (index < 0 || !episodes) return;
    const episode = episodes[index];
    const token = ++loadTokenRef.current;
    setEnded(false);
    setCurrentTime(0);
    setDuration(episode.durationSeconds);

    // The guest gate, mirrored from the server — a locked episode
    // never reaches the player.
    if (!viewerRef.current && !guestMayPlayEpisode(episode.episodeNumber)) {
      player.pause();
      setLockMessage("Sign in to My VeeWatch to watch this episode.");
      setScreen("locked");
      setPlayback(null);
      return;
    }

    let cancelled = false;
    setScreen("loading");
    (async () => {
      try {
        if (retryNonce > 0) playbackCacheRef.current.delete(episode.id);
        let pb = playbackCacheRef.current.get(episode.id);
        if (!pb) {
          pb = await getPlayback(episode.id, sessionTokenRef.current);
          playbackCacheRef.current.set(episode.id, pb);
        }
        if (cancelled || token !== loadTokenRef.current) return;
        setPlayback(pb);
        pendingSeekRef.current = {
          episodeId: episode.id,
          position: resumePositionFor(episode),
        };
        await player.replaceAsync({ uri: pb.streamUrl });
        if (cancelled || token !== loadTokenRef.current) return;
        // If the source is already ready, seek + play now; otherwise
        // the statusChange listener does it on the transition.
        if (player.status === "readyToPlay") {
          const pending = pendingSeekRef.current;
          if (pending && pending.episodeId === episode.id) {
            pendingSeekRef.current = null;
            if (pending.position > 0) player.currentTime = pending.position;
          }
          player.play();
        }
        setScreen("ready");
      } catch (err) {
        if (cancelled || token !== loadTokenRef.current) return;
        if (err instanceof ApiError && err.status === 401) {
          setLockMessage(err.message);
          setScreen("locked");
        } else {
          setScreen("error");
          setErrorMessage(
            err instanceof ApiError
              ? err.message
              : "Couldn't reach the stream — check your connection.",
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, episodes, retryNonce, viewer]);

  // A deep link (or setParams) to another episode while mounted.
  const routeEpisodeId =
    typeof params.episodeId === "string" ? params.episodeId : "";
  useEffect(() => {
    const eps = episodesRef.current;
    if (!eps || !routeEpisodeId) return;
    const idx = eps.findIndex((ep) => ep.id === routeEpisodeId);
    if (idx >= 0 && idx !== indexRef.current) setIndex(idx);
  }, [routeEpisodeId]);

  // Pause + report when the screen loses focus (and on unmount).
  useFocusEffect(
    useCallback(() => {
      if (wasPlayingRef.current && screenRef.current === "ready") {
        player.play();
      }
      return () => {
        wasPlayingRef.current = player.playing;
        player.pause();
        const snap = lastKnownRef.current;
        if (snap && snap.positionSeconds >= MIN_REPORT_SECONDS) {
          void reportNowRef.current(snap.episodeId, snap.positionSeconds);
        }
      };
    }, [player]),
  );

  // Unmount: stop playback and report the last known position.
  useEffect(
    () => () => {
      player.pause();
      const snap = lastKnownRef.current;
      if (snap && snap.positionSeconds >= MIN_REPORT_SECONDS) {
        void reportNowRef.current(snap.episodeId, snap.positionSeconds);
      }
    },
    [player],
  );

  // --- Render ---------------------------------------------------------------

  const episode = episodes?.[index] ?? null;

  if (screen === "locked") {
    return (
      <View style={styles.messageContainer}>
        <Text style={styles.title}>Sign in to watch this one</Text>
        <Text style={styles.body}>{lockMessage}</Text>
        <Pressable
          onPress={() =>
            router.push({ pathname: "/signin", params: { reason: lockMessage } })
          }
          style={styles.goldButton}
        >
          <Text style={styles.goldButtonText}>Sign in to My VeeWatch</Text>
        </Pressable>
        <Pressable onPress={() => router.back()} style={styles.ghostButton}>
          <Text style={styles.ghostButtonText}>Back to the series</Text>
        </Pressable>
      </View>
    );
  }

  if (screen === "error") {
    return (
      <View style={styles.messageContainer}>
        <Text style={styles.title}>Couldn&apos;t load this episode</Text>
        <Text style={styles.body}>{errorMessage}</Text>
        <Pressable
          onPress={() => setRetryNonce((n) => n + 1)}
          style={styles.goldButton}
        >
          <Text style={styles.goldButtonText}>Try again</Text>
        </Pressable>
        <Pressable onPress={() => router.back()} style={styles.ghostButton}>
          <Text style={styles.ghostButtonText}>Back to the series</Text>
        </Pressable>
      </View>
    );
  }

  if (screen === "loading" || !playback || !episode || !episodes) {
    return (
      <View style={styles.messageContainer}>
        <Text style={styles.title}>Getting your stream ready…</Text>
      </View>
    );
  }

  const episodeLabel =
    episode.kind === "TRAILER"
      ? `TRAILER · ${index + 1} OF ${episodes.length}`
      : `EPISODE ${episode.episodeNumber} · ${index + 1} OF ${episodes.length}`;
  const positionLabel = `${formatDuration(Math.floor(currentTime))} / ${formatDuration(episode.durationSeconds)}`;
  const progressFraction =
    duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

  return (
    <View style={styles.playerContainer}>
      <VerticalPlayer
        player={player}
        episodeLabel={episodeLabel}
        episodeTitle={episode.title}
        positionLabel={positionLabel}
        progressFraction={progressFraction}
        isPlaying={isPlaying}
        hasPrevious={index > 0}
        hasNext={index < episodes.length - 1}
        onTogglePlayPause={togglePlayPause}
        onNext={() => goToIndex(index + 1)}
        onPrevious={() => goToIndex(index - 1)}
        onClose={() => router.back()}
      />
      {ended ? (
        <View style={styles.endCard}>
          <Text style={styles.title}>That&apos;s Kipenzi so far</Text>
          <Text style={styles.body}>
            You&apos;ve watched every episode out now — more are on the way.
            Sign in to keep your place when the next one lands.
          </Text>
          <Pressable onPress={replay} style={styles.goldButton}>
            <Text style={styles.goldButtonText}>Watch this episode again</Text>
          </Pressable>
          <Pressable onPress={() => router.back()} style={styles.ghostButton}>
            <Text style={styles.ghostButtonText}>Back to the series</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  playerContainer: {
    flex: 1,
    backgroundColor: theme.background,
  },
  messageContainer: {
    flex: 1,
    backgroundColor: theme.background,
    padding: 20,
    gap: 12,
    justifyContent: "center",
  },
  title: { color: theme.text, fontSize: 24, fontWeight: "800" },
  body: { color: theme.muted, fontSize: 15, lineHeight: 22 },
  goldButton: {
    backgroundColor: theme.gold,
    borderRadius: 999,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 8,
  },
  goldButtonText: { color: theme.background, fontSize: 15, fontWeight: "800" },
  ghostButton: {
    borderColor: theme.surfaceBorder,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 8,
  },
  ghostButtonText: { color: theme.text, fontSize: 14, fontWeight: "700" },
  endCard: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(10,17,40,0.92)",
    padding: 24,
    gap: 12,
    justifyContent: "center",
  },
});
