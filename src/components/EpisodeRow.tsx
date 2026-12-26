import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { formatDuration, SERIES_COVER_URL, theme } from "../lib/config";
import type { Episode as ApiEpisode } from "../lib/api";

export interface EpisodeProgress {
  positionSeconds: number;
  durationSeconds: number;
  completed: boolean;
}

export interface EpisodeRowProps {
  episode: ApiEpisode;
  /** True when a guest tapping this row must sign in first. */
  locked: boolean;
  /**
   * The signed-in viewer's progress on this episode (null for
   * guests and when nothing is recorded). The trailer never gets
   * progress UI — it is not a chapter.
   */
  progress?: EpisodeProgress | null;
  onPress: () => void;
}

function episodeLabel(episode: ApiEpisode): string {
  return episode.kind === "TRAILER"
    ? "Trailer"
    : `Episode ${episode.episodeNumber}`;
}

export default function EpisodeRow({ episode, locked, progress, onPress }: EpisodeRowProps) {
  const cover = episode.coverUrl ?? SERIES_COVER_URL;
  const showProgress = episode.kind !== "TRAILER" && progress != null;
  const inProgress = showProgress && !progress.completed && progress.positionSeconds > 0;
  const watched = showProgress && progress.completed;
  const percent = showProgress
    ? Math.min(100, Math.round((progress.positionSeconds / progress.durationSeconds) * 100))
    : 0;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Image
        source={{ uri: cover }}
        style={styles.cover}
        contentFit="cover"
        cachePolicy="memory-disk"
      />
      <View style={styles.body}>
        <Text style={styles.label}>{episodeLabel(episode)}</Text>
        <Text style={styles.title} numberOfLines={2}>
          {episode.title}
        </Text>
        <Text style={styles.meta}>{formatDuration(episode.durationSeconds)}</Text>
        {inProgress ? (
          <>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${percent}%` }]} />
            </View>
            <Text style={styles.progressText}>
              {formatDuration(progress.positionSeconds)} of{" "}
              {formatDuration(progress.durationSeconds)} · Resume
            </Text>
          </>
        ) : watched ? (
          <>
            <View style={styles.track}>
              <View style={[styles.fill, { width: "100%" }]} />
            </View>
            <Text style={styles.progressText}>Watched ✓</Text>
          </>
        ) : null}
      </View>
      {locked ? (
        <View style={styles.lockBadge}>
          <Text style={styles.lockText}>Sign in</Text>
        </View>
      ) : (
        <Text style={styles.chevron}>›</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.surface,
    borderColor: theme.surfaceBorder,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 12,
  },
  pressed: { opacity: 0.7 },
  cover: { width: 64, height: 96, borderRadius: 8, backgroundColor: theme.surfaceBorder },
  body: { flex: 1, gap: 2 },
  label: { color: theme.gold, fontSize: 12, fontWeight: "700", letterSpacing: 1 },
  title: { color: theme.text, fontSize: 16, fontWeight: "700" },
  meta: { color: theme.muted, fontSize: 13 },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.surfaceBorder,
    overflow: "hidden",
    marginTop: 4,
  },
  fill: { height: "100%", backgroundColor: theme.gold, borderRadius: 3 },
  progressText: { color: theme.goldSoft, fontSize: 13, fontWeight: "700" },
  lockBadge: {
    backgroundColor: theme.gold,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  lockText: { color: theme.background, fontSize: 12, fontWeight: "800" },
  chevron: { color: theme.muted, fontSize: 24, fontWeight: "300" },
});
