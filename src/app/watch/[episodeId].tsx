/**
 * Watch — the M3 build target.
 *
 * M2 scope: fetch the playback URL for the episode and prove the
 * round-trip works. There is NO video player here yet — M3 replaces
 * the placeholder below with the expo-video vertical player
 * (swipe-to-next, auto-advance, progress reporting). The signed
 * stream URL is fetched and held in memory only; it is never
 * logged and never shown on screen.
 */
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { ApiError, getPlayback, type PlaybackResponse } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import {
  formatDuration,
  guestMayPlayEpisode,
  SERIES_COVER_URL,
  theme,
} from "../../lib/config";

export default function WatchScreen() {
  const { sessionToken, viewer } = useAuth();
  const params = useLocalSearchParams<{ episodeId?: string }>();
  const episodeId = typeof params.episodeId === "string" ? params.episodeId : "";
  const [playback, setPlayback] = useState<PlaybackResponse | null>(null);
  const [error, setError] = useState<{ status?: number; message: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!episodeId) {
      setError({ message: "No episode was chosen." });
      return;
    }
    (async () => {
      try {
        const result = await getPlayback(episodeId, sessionToken);
        if (!cancelled) setPlayback(result);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError) {
          setError({ status: err.status, message: err.message });
        } else {
          setError({ message: "Couldn't reach the stream — check your connection." });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [episodeId, sessionToken]);

  if (error?.status === 401) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Sign in to watch this one</Text>
        <Text style={styles.body}>{error.message}</Text>
        <Pressable
          onPress={() =>
            router.push({
              pathname: "/signin",
              params: { reason: error.message },
            })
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

  if (error) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Couldn&apos;t load this episode</Text>
        <Text style={styles.body}>{error.message}</Text>
        <Pressable onPress={() => router.back()} style={styles.ghostButton}>
          <Text style={styles.ghostButtonText}>Back to the series</Text>
        </Pressable>
      </View>
    );
  }

  if (!playback) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Getting your stream ready…</Text>
      </View>
    );
  }

  const { episode } = playback;
  const isGuestOpen = !viewer && guestMayPlayEpisode(episode.episodeNumber);
  return (
    <View style={styles.container}>
      <Image
        source={{ uri: SERIES_COVER_URL }}
        style={styles.cover}
        contentFit="cover"
        cachePolicy="memory-disk"
      />
      <Text style={styles.kicker}>
        {episode.kind === "TRAILER"
          ? "TRAILER"
          : `EPISODE ${episode.episodeNumber}`}
      </Text>
      <Text style={styles.title}>{episode.title}</Text>
      <Text style={styles.body}>{formatDuration(episode.durationSeconds)}</Text>
      <View style={styles.playerPlaceholder}>
        <Text style={styles.placeholderTitle}>The player arrives in M3</Text>
        <Text style={styles.placeholderBody}>
          The stream is ready — this screen proved the round-trip to the
          playback API. M3 puts the vertical player here, with
          swipe-to-next, auto-advance and resume from where you stopped.
        </Text>
        {isGuestOpen ? (
          <Text style={styles.placeholderBody}>
            You&apos;re watching as a guest. Sign in to watch Episodes 2–4 and
            keep your place.
          </Text>
        ) : null}
      </View>
      <Pressable onPress={() => router.back()} style={styles.ghostButton}>
        <Text style={styles.ghostButtonText}>Back to the series</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
    padding: 20,
    gap: 12,
  },
  cover: {
    width: "100%",
    height: 220,
    borderRadius: 16,
    backgroundColor: theme.surfaceBorder,
  },
  kicker: { color: theme.gold, fontSize: 11, fontWeight: "800", letterSpacing: 2 },
  title: { color: theme.text, fontSize: 24, fontWeight: "800" },
  body: { color: theme.muted, fontSize: 15, lineHeight: 22 },
  playerPlaceholder: {
    backgroundColor: theme.surface,
    borderColor: theme.surfaceBorder,
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    gap: 8,
    marginTop: 8,
  },
  placeholderTitle: { color: theme.text, fontSize: 16, fontWeight: "800" },
  placeholderBody: { color: theme.muted, fontSize: 14, lineHeight: 20 },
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
});
