/**
 * Kipenzi, Inc. — the series page: cover, synopsis, episode list.
 *
 * Guest rule (decided by Keldon 26 Dec 2026, mirrored from the
 * server's playback gate): the trailer and Episode 1 play without
 * sign-in; Episodes 2–4 show a "Sign in" badge and route a guest
 * to the sign-in screen. The server is the authority — a locked
 * episode tapped by a guest never reaches the player.
 */
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { ApiError, getEpisodes, getProgress, type Episode, type ProgressRow } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import {
  guestMayPlayEpisode,
  SERIES_COVER_URL,
  SERIES_LOGLINE,
  SERIES_NAME,
  theme,
} from "../../lib/config";
import EpisodeRow from "../../components/EpisodeRow";

export default function KipenziSeriesScreen() {
  const { viewer, sessionToken } = useAuth();
  const [episodes, setEpisodes] = useState<Episode[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progressById, setProgressById] = useState<Record<string, ProgressRow>>({});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const rows = await getEpisodes();
        if (!cancelled) setEpisodes(rows);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Couldn't load the episodes — check your connection and try again.",
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Watch progress is a signed-in viewer's own data — guests get
  // no progress UI. Refreshed every time the page gains focus, so
  // a return from the player shows the new state. A failed load
  // leaves the list plain rather than breaking it.
  useFocusEffect(
    useCallback(() => {
      if (!sessionToken) {
        setProgressById({});
        return;
      }
      let cancelled = false;
      (async () => {
        try {
          const rows = await getProgress(sessionToken);
          if (!cancelled) {
            setProgressById(
              Object.fromEntries(rows.map((row) => [row.episodeId, row])),
            );
          }
        } catch {
          if (!cancelled) setProgressById({});
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [sessionToken]),
  );

  const episodeCount = (episodes ?? []).filter((ep) => ep.kind === "EPISODE").length;

  function onEpisodePress(episode: Episode) {
    const locked = !viewer && !guestMayPlayEpisode(episode.episodeNumber);
    if (locked) {
      router.push({
        pathname: "/signin",
        params: {
          reason: `Sign in to watch Episode ${episode.episodeNumber} — Episode 1 is open to everyone.`,
        },
      });
      return;
    }
    router.push(`/watch/${episode.id}`);
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Image
        source={{ uri: SERIES_COVER_URL }}
        style={styles.cover}
        contentFit="cover"
        cachePolicy="memory-disk"
      />
      <Text style={styles.kicker}>VEEWATCH ORIGINAL · 30 EPISODES PLANNED</Text>
      <Text style={styles.title}>{SERIES_NAME}</Text>
      <Text style={styles.synopsis}>{SERIES_LOGLINE}</Text>
      <Text style={styles.meta}>
        Nairobi, Kenya · Vertical 9:16 micro-drama · 60–120 seconds an episode
      </Text>

      <Text style={styles.sectionTitle}>
        Episodes{episodeCount > 0 ? ` · ${episodeCount} out now` : ""}
      </Text>
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : !episodes ? (
        <Text style={styles.muted}>Loading episodes…</Text>
      ) : episodes.length === 0 ? (
        <Text style={styles.muted}>No episodes published yet.</Text>
      ) : (
        <View style={styles.list}>
          {episodes.map((episode) => (
            <EpisodeRow
              key={episode.id}
              episode={episode}
              locked={!viewer && !guestMayPlayEpisode(episode.episodeNumber)}
              progress={progressById[episode.id] ?? null}
              onPress={() => onEpisodePress(episode)}
            />
          ))}
        </View>
      )}

      {!viewer && (
        <View style={styles.note}>
          <Text style={styles.noteText}>
            Watching as a guest — Episode 1 and the trailer are open. Sign in
            to watch Episodes 2–4 and keep your place across devices.
          </Text>
          <Pressable
            onPress={() => router.push("/signin")}
            style={styles.goldButton}
          >
            <Text style={styles.goldButtonText}>Sign in to My VeeWatch</Text>
          </Pressable>
        </View>
      )}
      <Text style={styles.footnote}>
        The player is full-screen vertical: tap to pause, swipe up for the
        next episode, and it picks up where you stopped when you sign in.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  content: { padding: 16, paddingBottom: 32, gap: 10 },
  cover: {
    width: "100%",
    height: 240,
    borderRadius: 16,
    backgroundColor: theme.surfaceBorder,
  },
  kicker: { color: theme.gold, fontSize: 11, fontWeight: "800", letterSpacing: 2 },
  title: { color: theme.text, fontSize: 26, fontWeight: "800" },
  synopsis: { color: theme.muted, fontSize: 15, lineHeight: 22 },
  meta: { color: theme.muted, fontSize: 13 },
  sectionTitle: { color: theme.text, fontSize: 18, fontWeight: "800", marginTop: 8 },
  list: { gap: 10 },
  muted: { color: theme.muted, fontSize: 14 },
  error: { color: theme.danger, fontSize: 14, lineHeight: 20 },
  note: {
    backgroundColor: theme.surface,
    borderColor: theme.surfaceBorder,
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 10,
    marginTop: 6,
  },
  noteText: { color: theme.muted, fontSize: 14, lineHeight: 20 },
  goldButton: {
    backgroundColor: theme.gold,
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignSelf: "flex-start",
  },
  goldButtonText: { color: theme.background, fontSize: 14, fontWeight: "800" },
  footnote: { color: theme.muted, fontSize: 12, lineHeight: 17 },
});
