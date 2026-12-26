/**
 * Home — minimal v1 shell: the Kipenzi hero, Continue Watching,
 * and the My VeeWatch entry. Nothing else on the home screen in v1.
 */
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { Link, router, useFocusEffect } from "expo-router";
import { ApiError, getProgress, type ProgressRow } from "../lib/api";
import { useAuth } from "../lib/auth";
import {
  formatDuration,
  SERIES_COVER_URL,
  SERIES_LOGLINE,
  SERIES_NAME,
  theme,
} from "../lib/config";

export default function HomeScreen() {
  const { viewer, sessionToken, loading, signOut } = useAuth();
  const [progress, setProgress] = useState<ProgressRow[] | null>(null);
  const [progressError, setProgressError] = useState<string | null>(null);

  // Continue Watching refreshes every time Home gains focus.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      if (!sessionToken) {
        setProgress(null);
        setProgressError(null);
        return;
      }
      (async () => {
        try {
          // Keep every row — the rail splits in-progress from
          // watched below. The API returns episode order; the rail
          // sorts most-recent-first itself.
          const rows = await getProgress(sessionToken);
          if (!cancelled) {
            setProgress(rows);
            setProgressError(null);
          }
        } catch (err) {
          if (!cancelled) {
            setProgress(null);
            setProgressError(
              err instanceof ApiError ? err.message : "Couldn't load your place.",
            );
          }
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [sessionToken]),
  );

  // The trailer is not a chapter — it never gets a rail card.
  // Most-recent-first: a row's updatedAt is the last time the
  // viewer stopped in that episode. A 0-second row is neither in
  // progress nor watched, so it shows nowhere.
  const episodeRows = (progress ?? []).filter((row) => row.kind === "EPISODE");
  const byRecent = [...episodeRows].sort(
    (a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt),
  );
  const inProgress = byRecent.filter((row) => !row.completed && row.positionSeconds > 0);
  const watched = byRecent.filter((row) => row.completed);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Kipenzi hero */}
      <Pressable
        onPress={() => router.push("/series/kipenzi")}
        style={({ pressed }) => [styles.hero, pressed && styles.pressed]}
      >
        <Image
          source={{ uri: SERIES_COVER_URL }}
          style={styles.heroImage}
          contentFit="cover"
          cachePolicy="memory-disk"
        />
        <View style={styles.heroBody}>
          <Text style={styles.kicker}>VEEWATCH ORIGINAL · NAIROBI</Text>
          <Text style={styles.heroTitle}>{SERIES_NAME}</Text>
          <Text style={styles.heroLogline} numberOfLines={3}>
            {SERIES_LOGLINE}
          </Text>
          <Text style={styles.heroCta}>Watch the series ›</Text>
        </View>
      </Pressable>

      {/* Continue Watching */}
      <Text style={styles.sectionTitle}>Continue Watching</Text>
      {loading ? (
        <Text style={styles.muted}>Loading…</Text>
      ) : !viewer ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Keep your place across devices</Text>
          <Text style={styles.cardBody}>
            Sign in to My VeeWatch and the app remembers where you stopped —
            here and on the web.
          </Text>
          <Link href="/signin" asChild>
            <Pressable style={styles.goldButton}>
              <Text style={styles.goldButtonText}>Sign in to My VeeWatch</Text>
            </Pressable>
          </Link>
        </View>
      ) : progressError ? (
        <Text style={styles.muted}>{progressError}</Text>
      ) : inProgress.length === 0 && watched.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.cardBody}>
            Nothing in progress yet — Episode 1 is free to start.
          </Text>
          <Link href="/series/kipenzi" asChild>
            <Pressable style={styles.goldButton}>
              <Text style={styles.goldButtonText}>Start Episode 1</Text>
            </Pressable>
          </Link>
        </View>
      ) : (
        <View style={styles.list}>
          {inProgress.map((row) => (
            <Pressable
              key={row.episodeId}
              onPress={() => router.push(`/watch/${row.episodeId}`)}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            >
              <Text style={styles.cardTitle}>
                Episode {row.episodeNumber} · {row.title}
              </Text>
              <Text style={styles.cardBody}>
                {formatDuration(row.positionSeconds)} of{" "}
                {formatDuration(row.durationSeconds)} — tap to resume
              </Text>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    { width: `${Math.round((row.positionSeconds / row.durationSeconds) * 100)}%` },
                  ]}
                />
              </View>
            </Pressable>
          ))}
          {watched.map((row) => (
            <View key={row.episodeId} style={styles.card}>
              <Text style={styles.cardTitle}>
                Episode {row.episodeNumber} · {row.title}
              </Text>
              <Text style={styles.cardBody}>
                {formatDuration(row.durationSeconds)} · Watched ✓
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* My VeeWatch */}
      <Text style={styles.sectionTitle}>My VeeWatch</Text>
      <View style={styles.card}>
        {viewer ? (
          <>
            <Text style={styles.cardTitle}>{viewer.displayName ?? viewer.email}</Text>
            <Text style={styles.cardBody}>{viewer.email}</Text>
            <Pressable onPress={signOut} style={styles.ghostButton}>
              <Text style={styles.ghostButtonText}>Sign out</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.cardBody}>
              Your diary, shelves and watch progress live here once you sign
              in — the same account as veereel.tv.
            </Text>
            <Link href="/signin" asChild>
              <Pressable style={styles.goldButton}>
                <Text style={styles.goldButtonText}>Sign in</Text>
              </Pressable>
            </Link>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  content: { padding: 16, paddingBottom: 32, gap: 12 },
  pressed: { opacity: 0.75 },
  hero: {
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: theme.surface,
    borderColor: theme.surfaceBorder,
    borderWidth: 1,
  },
  heroImage: { width: "100%", height: 220, backgroundColor: theme.surfaceBorder },
  heroBody: { padding: 16, gap: 6 },
  kicker: { color: theme.gold, fontSize: 11, fontWeight: "800", letterSpacing: 2 },
  heroTitle: { color: theme.text, fontSize: 28, fontWeight: "800" },
  heroLogline: { color: theme.muted, fontSize: 14, lineHeight: 20 },
  heroCta: { color: theme.goldSoft, fontSize: 15, fontWeight: "700", marginTop: 4 },
  sectionTitle: { color: theme.text, fontSize: 18, fontWeight: "800", marginTop: 8 },
  muted: { color: theme.muted, fontSize: 14 },
  card: {
    backgroundColor: theme.surface,
    borderColor: theme.surfaceBorder,
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  list: { gap: 10 },
  cardTitle: { color: theme.text, fontSize: 15, fontWeight: "700" },
  cardBody: { color: theme.muted, fontSize: 14, lineHeight: 20 },
  goldButton: {
    backgroundColor: theme.gold,
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignSelf: "flex-start",
    marginTop: 4,
  },
  goldButtonText: { color: theme.background, fontSize: 14, fontWeight: "800" },
  ghostButton: {
    borderColor: theme.surfaceBorder,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 9,
    paddingHorizontal: 16,
    alignSelf: "flex-start",
    marginTop: 4,
  },
  ghostButtonText: { color: theme.text, fontSize: 14, fontWeight: "700" },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.surfaceBorder,
    overflow: "hidden",
    marginTop: 4,
  },
  fill: { height: "100%", backgroundColor: theme.gold, borderRadius: 3 },
});
