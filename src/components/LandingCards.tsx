/**
 * Landing cards, exactly as the approved mockup.
 *
 * Hot Right Now rail card: poster with the big ranking number
 * bottom-left (rank 1 in gold), the DramaBox stat at the
 * bottom-right — a bare white play triangle with no border, circle,
 * chip or background, followed by the figure in gold — and below
 * the poster only the title plus the episode count in red and the
 * trope. Inside VeeWatch card: a title-driven full-bleed poster
 * card with the small 28px category icon tucked into the top-left
 * corner, the category label, the title in Anton and one meta line.
 */
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { landingTheme } from "../lib/config";
import { displayFigure } from "../lib/landing";
import { PlayIcon } from "./LandingIcons";

export function StatOverlay({ figure }: { figure: string | null }) {
  const shown = displayFigure(figure);
  if (!shown) return null;
  return (
    <View style={styles.stat}>
      <PlayIcon size={11} color="#FFFFFF" />
      <Text style={styles.statText}>{shown}</Text>
    </View>
  );
}

export function BelowMeta({
  episodeCount,
  trope,
}: {
  episodeCount: number | null;
  trope: string | null;
}) {
  if (episodeCount == null && !trope) return null;
  return (
    <Text style={styles.meta}>
      {episodeCount != null && (
        <Text style={styles.eps}>{episodeCount} eps</Text>
      )}
      {episodeCount != null && trope ? <Text> · </Text> : null}
      {trope ? <Text style={styles.trope}>{trope}</Text> : null}
    </Text>
  );
}

export function RailCard({
  rank,
  title,
  coverUrl,
  figure,
  episodeCount,
  trope,
  onPress,
}: {
  rank: number;
  title: string;
  coverUrl: string;
  figure: string | null;
  episodeCount: number | null;
  trope: string | null;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.railCard}>
      <View style={styles.railPoster}>
        <Image
          source={{ uri: coverUrl }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy="memory-disk"
        />
        <Text style={[styles.rank, rank === 1 && styles.rankFirst]}>
          {rank}
        </Text>
        <StatOverlay figure={figure} />
      </View>
      <Text style={styles.cardTitle} numberOfLines={2}>
        {title}
      </Text>
      <BelowMeta episodeCount={episodeCount} trope={trope} />
    </Pressable>
  );
}

export function InsideCard({
  icon,
  label,
  labelColor,
  title,
  meta,
  coverUrl,
  figure,
  progress,
  onPress,
}: {
  icon: ReactNode;
  label: string;
  labelColor: string;
  title: string;
  meta: string;
  coverUrl: string;
  figure: string | null;
  progress: number | null;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.insideCard}>
      <Image
        source={{ uri: coverUrl }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        cachePolicy="memory-disk"
      />
      <View style={styles.iconChip}>{icon}</View>
      <StatOverlay figure={figure} />
      <View style={styles.insideBody}>
        <Text style={[styles.insideLabel, { color: labelColor }]}>{label}</Text>
        <Text style={styles.insideTitle} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.insideMeta} numberOfLines={2}>
          {meta}
        </Text>
        {progress != null && (
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]} />
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stat: {
    position: "absolute",
    right: 8,
    bottom: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  statText: {
    color: landingTheme.gold,
    fontFamily: "Manrope_800ExtraBold",
    fontSize: 12,
  },
  meta: { color: landingTheme.muted, fontSize: 13, marginTop: 2 },
  eps: { color: landingTheme.danger, fontFamily: "Manrope_800ExtraBold" },
  trope: { color: landingTheme.muted },
  cardTitle: {
    color: landingTheme.ink,
    fontFamily: "Manrope_800ExtraBold",
    fontSize: 15,
    lineHeight: 19,
    marginTop: 8,
  },
  railCard: { width: 148, flexShrink: 0 },
  railPoster: {
    aspectRatio: 2 / 3,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: landingTheme.panel,
  },
  rank: {
    position: "absolute",
    left: 10,
    bottom: 2,
    color: landingTheme.ink,
    fontFamily: "Anton_400Regular",
    fontSize: 38,
    lineHeight: 40,
  },
  rankFirst: { color: landingTheme.gold },
  insideCard: {
    aspectRatio: 3 / 4.4,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: landingTheme.panel,
    flex: 1,
  },
  iconChip: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: "rgba(10,10,15,0.55)",
    borderRadius: 8,
    padding: 4,
  },
  insideBody: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: 10,
    gap: 3,
    backgroundColor: "rgba(10,10,15,0.45)",
  },
  insideLabel: {
    fontFamily: "Manrope_800ExtraBold",
    fontSize: 11,
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  insideTitle: {
    color: landingTheme.ink,
    fontFamily: "Anton_400Regular",
    fontSize: 19,
    lineHeight: 22,
  },
  insideMeta: { color: "#D8D3E0", fontSize: 12, lineHeight: 16 },
  track: {
    height: 5,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.25)",
    overflow: "hidden",
    marginTop: 4,
  },
  fill: { height: "100%", backgroundColor: landingTheme.gold, borderRadius: 3 },
});
