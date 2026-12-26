/**
 * VerticalPlayer — the full-screen 9:16 player for one episode at a
 * time (M3). One shared VideoPlayer; the watch screen swaps its
 * source with replaceAsync when the episode changes.
 *
 * Gestures (Reels-style): tap toggles play/pause, swipe up goes to
 * the next episode, swipe down to the previous. The small Prev /
 * Next buttons do the same for viewers who don't swipe. The signed
 * stream URL never appears here — the player only ever sees the
 * source the watch screen hands it.
 */
import { useRef } from "react";
import {
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type PanResponderGestureState,
} from "react-native";
import { VideoView, type VideoPlayer } from "expo-video";
import { theme } from "../lib/config";

export interface VerticalPlayerProps {
  player: VideoPlayer;
  episodeLabel: string;
  episodeTitle: string;
  /** "0:42 / 1:41" */
  positionLabel: string;
  /** 0..1 */
  progressFraction: number;
  isPlaying: boolean;
  hasPrevious: boolean;
  hasNext: boolean;
  onTogglePlayPause: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onClose: () => void;
}

const SWIPE_THRESHOLD = 70;
const TAP_MAX_MOVE = 12;
const TAP_MAX_MS = 350;

export default function VerticalPlayer({
  player,
  episodeLabel,
  episodeTitle,
  positionLabel,
  progressFraction,
  isPlaying,
  hasPrevious,
  hasNext,
  onTogglePlayPause,
  onNext,
  onPrevious,
  onClose,
}: VerticalPlayerProps) {
  const touchStartAtRef = useRef(0);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (
        _event: GestureResponderEvent,
        gs: PanResponderGestureState,
      ) => Math.abs(gs.dy) > 10 && Math.abs(gs.dy) > Math.abs(gs.dx),
      onPanResponderGrant: () => {
        touchStartAtRef.current = Date.now();
      },
      onPanResponderRelease: (
        _event: GestureResponderEvent,
        gs: PanResponderGestureState,
      ) => {
        const heldMs = Date.now() - touchStartAtRef.current;
        const isTap =
          Math.abs(gs.dy) < TAP_MAX_MOVE &&
          Math.abs(gs.dx) < TAP_MAX_MOVE &&
          heldMs < TAP_MAX_MS;
        if (isTap) {
          onTogglePlayPause();
          return;
        }
        if (gs.dy < -SWIPE_THRESHOLD) onNext();
        else if (gs.dy > SWIPE_THRESHOLD) onPrevious();
      },
    }),
  ).current;

  return (
    <View style={styles.container}>
      <View style={styles.videoArea} {...panResponder.panHandlers}>
        <VideoView
          style={StyleSheet.absoluteFill}
          player={player}
          nativeControls={false}
          contentFit="cover"
          allowsPictureInPicture={false}
        />
      </View>

      {/* Top overlay: which episode this is. Taps pass through. */}
      <View pointerEvents="none" style={styles.topOverlay}>
        <Text style={styles.kicker}>{episodeLabel}</Text>
        <Text style={styles.title} numberOfLines={2}>
          {episodeTitle}
        </Text>
      </View>

      {/* Paused indicator — taps pass through, so tapping it resumes. */}
      {!isPlaying ? (
        <View pointerEvents="none" style={styles.pausedBadge}>
          <Text style={styles.pausedGlyph}>❚❚</Text>
        </View>
      ) : null}

      {/* Bottom overlay: progress + position. Taps pass through. */}
      <View pointerEvents="none" style={styles.bottomOverlay}>
        <Text style={styles.position}>{positionLabel}</Text>
        <View style={styles.track}>
          <View
            style={[styles.fill, { width: `${Math.round(progressFraction * 100)}%` }]}
          />
        </View>
      </View>

      {/* Buttons sit above the gesture area, so they take their own taps. */}
      <Pressable onPress={onClose} style={styles.closeButton} hitSlop={12}>
        <Text style={styles.closeGlyph}>✕</Text>
      </Pressable>
      <View style={styles.navButtons}>
        <Pressable
          onPress={onPrevious}
          disabled={!hasPrevious}
          style={[styles.navButton, !hasPrevious && styles.navButtonDisabled]}
          hitSlop={8}
        >
          <Text style={styles.navButtonText}>‹ Prev</Text>
        </Pressable>
        <Pressable
          onPress={onNext}
          disabled={!hasNext}
          style={[styles.navButton, !hasNext && styles.navButtonDisabled]}
          hitSlop={8}
        >
          <Text style={styles.navButtonText}>Next ›</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  videoArea: {
    ...StyleSheet.absoluteFillObject,
  },
  topOverlay: {
    position: "absolute",
    top: 56,
    left: 16,
    right: 64,
    gap: 4,
  },
  kicker: {
    color: theme.gold,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 2,
  },
  title: {
    color: theme.text,
    fontSize: 22,
    fontWeight: "800",
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  pausedBadge: {
    position: "absolute",
    top: "42%",
    left: 0,
    right: 0,
    alignItems: "center",
  },
  pausedGlyph: {
    color: "rgba(245,241,232,0.9)",
    fontSize: 56,
    fontWeight: "800",
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  bottomOverlay: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 96,
    gap: 8,
  },
  position: {
    color: theme.text,
    fontSize: 13,
    fontWeight: "700",
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(245,241,232,0.35)",
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    backgroundColor: theme.gold,
    borderRadius: 2,
  },
  closeButton: {
    position: "absolute",
    top: 52,
    right: 16,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(10,17,40,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  closeGlyph: {
    color: theme.text,
    fontSize: 16,
    fontWeight: "800",
  },
  navButtons: {
    position: "absolute",
    right: 16,
    bottom: 36,
    flexDirection: "row",
    gap: 8,
  },
  navButton: {
    backgroundColor: "rgba(10,17,40,0.6)",
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  navButtonDisabled: {
    opacity: 0.35,
  },
  navButtonText: {
    color: theme.text,
    fontSize: 14,
    fontWeight: "700",
  },
});
