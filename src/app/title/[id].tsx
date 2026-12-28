/**
 * Title page — the in-app home of one drama.
 *
 * Tapping a title anywhere in the app lands here instead of
 * opening veereel.tv in the browser. The detail (cover, synopsis,
 * platform, episode count, tropes/moods) comes from the live
 * title page (src/lib/title.ts); the episode list comes from the
 * same /api/episodes endpoint the Kipenzi page uses.
 *
 * Two kinds of title, two kinds of watching:
 * - A title with in-app episodes (Kipenzi today, any future
 *   VeeWatch original) plays in the app's own player, under the
 *   same guest gate as the Kipenzi page — trailer and Episode 1
 *   free, later episodes need sign-in. The server is the
 *   authority; this screen only decides what the UI shows before
 *   the API answers (401 for a locked episode).
 * - A partner-only title has no in-app episodes, so the screen
 *   shows its info and a "Watch on <platform>" action that opens
 *   the platform's own title page. VeeWatch never hotlinks a
 *   partner stream and never bypasses the partner's entitlement.
 *
 * Kipenzi itself keeps its own series page: if this route is ever
 * opened with Kipenzi's title id, it hands over to /series/kipenzi
 * instead of duplicating it.
 */
import { useCallback, useEffect, useState } from "react";
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import {
  ApiError,
  getEpisodes,
  getProgress,
  type Episode,
  type ProgressRow,
} from "../../lib/api";
import { useAuth } from "../../lib/auth";
import {
  guestMayPlayEpisode,
  landingTheme,
  SERIES_NAME,
} from "../../lib/config";
import {
  fetchTitle,
  humanizeTag,
  type TitleDetail,
} from "../../lib/title";
import EpisodeRow from "../../components/EpisodeRow";

function metaLine(detail: TitleDetail): string | null {
  const parts: string[] = [];
  if (detail.language) parts.push(detail.language);
  if (detail.status) parts.push(detail.status);
  if (detail.episodeCount != null) {
    parts.push(
      `${detail.episodeCount} episode${detail.episodeCount === 1 ? "" : "s"}`,
    );
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

export default function TitleScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { viewer, sessionToken } = useAuth();
  const [detail, setDetail] = useState<TitleDetail | null>(null);
  const [episodes, setEpisodes] = useState<Episode[] | null>(null);
  const [progressById, setProgressById] = useState<Record<string, ProgressRow>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!id) {
      setError("No title was given.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const fetched = await fetchTitle(id);
      setDetail(fetched);
      // Episodes are what decide in-app playback: a title with
      // published episodes plays here, a partner-only title
      // returns an empty list and gets the platform action below.
      // A failed episode load leaves the list empty rather than
      // breaking the page — the detail is already shown.
      try {
        setEpisodes(await getEpisodes(fetched.name));
      } catch {
        setEpisodes([]);
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Couldn't load this title — check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  // Kipenzi keeps its own series page — hand over instead of
  // showing a second copy of it here.
  useEffect(() => {
    if (detail && detail.name === SERIES_NAME) {
      router.replace("/series/kipenzi");
    }
  }, [detail]);

  useFocusEffect(
    useCallback(() => {
      if (!sessionToken || !detail) {
        setProgressById({});
        return;
      }
      let cancelled = false;
      (async () => {
        try {
          const rows = await getProgress(sessionToken, detail.name);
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
    }, [sessionToken, detail]),
  );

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

  const meta = detail ? metaLine(detail) : null;
  const inAppEpisodes = (episodes ?? []).filter((ep) => ep.kind === "EPISODE");
  const hasInAppPlayback = (episodes ?? []).length > 0;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Stack.Screen
        options={{ title: detail ? detail.name : "Title", headerBackTitle: "Back" }}
      />
      {loading ? (
        <View style={styles.state}>
          <Text style={styles.muted}>Loading title…</Text>
        </View>
      ) : error || !detail ? (
        <View style={styles.state}>
          <Text style={styles.error}>{error ?? "This title couldn't be loaded."}</Text>
          <Pressable onPress={() => void load()} style={styles.ghostButton}>
            <Text style={styles.ghostButtonText}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.header}>
            {detail.coverUrl ? (
              <Image
                source={{ uri: detail.coverUrl }}
                style={styles.cover}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
            ) : (
              <View style={styles.coverFallback}>
                <Text style={styles.coverFallbackLetter}>
                  {detail.name.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
            <View style={styles.headerText}>
              <Text style={styles.title}>{detail.name}</Text>
              {meta && <Text style={styles.meta}>{meta}</Text>}
              {detail.platforms.length > 0 && (
                <Text style={styles.platformLine}>
                  Watch on {detail.platforms.map((p) => p.platform).join(" · ")}
                </Text>
              )}
            </View>
          </View>

          {detail.synopsis && (
            <Text style={styles.synopsis}>{detail.synopsis}</Text>
          )}

          {detail.tags.length > 0 && (
            <View style={styles.tags}>
              {detail.tags.map((tag) => (
                <View key={tag} style={styles.tagPill}>
                  <Text style={styles.tagText}>{humanizeTag(tag)}</Text>
                </View>
              ))}
            </View>
          )}

          {hasInAppPlayback ? (
            <>
              <Text style={styles.sectionTitle}>
                Episodes
                {inAppEpisodes.length > 0 ? ` · ${inAppEpisodes.length} out now` : ""}
              </Text>
              <View style={styles.list}>
                {episodes?.map((episode) => (
                  <EpisodeRow
                    key={episode.id}
                    episode={episode}
                    locked={
                      !viewer && !guestMayPlayEpisode(episode.episodeNumber)
                    }
                    progress={progressById[episode.id] ?? null}
                    onPress={() => onEpisodePress(episode)}
                  />
                ))}
              </View>
              {!viewer && (
                <View style={styles.note}>
                  <Text style={styles.noteText}>
                    Watching as a guest — Episode 1 and the trailer are open.
                    Sign in to watch later episodes and keep your place across
                    devices.
                  </Text>
                  <Pressable
                    onPress={() => router.push("/signin")}
                    style={styles.pinkButton}
                  >
                    <Text style={styles.pinkButtonText}>Sign in to My VeeWatch</Text>
                  </Pressable>
                </View>
              )}
            </>
          ) : (
            <View style={styles.watchBox}>
              <Text style={styles.watchBoxTitle}>
                {detail.platforms.length > 0
                  ? `Watch on ${detail.platforms[0].platform}`
                  : "Watch this drama"}
              </Text>
              <Text style={styles.watchBoxText}>
                {detail.platforms.length > 0
                  ? "This drama plays on its home platform — VeeWatch brings you there and the platform decides access, episode by episode."
                  : "This title isn't linked to a platform yet, so there's nowhere to watch it from here right now."}
              </Text>
              {detail.platforms.map((platform) => (
                <Pressable
                  key={platform.platform}
                  onPress={() => void Linking.openURL(platform.url)}
                  style={styles.pinkButton}
                >
                  <Text style={styles.pinkButtonText}>
                    ▶ Watch on {platform.platform}
                  </Text>
                </Pressable>
              ))}
              {!viewer && (
                <Pressable onPress={() => router.push("/signin")}>
                  <Text style={styles.guestLink}>
                    Sign in to keep your place →
                  </Text>
                </Pressable>
              )}
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: landingTheme.background },
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  state: { gap: 12, paddingTop: 24, alignItems: "flex-start" },
  muted: { color: landingTheme.muted, fontSize: 14 },
  error: { color: landingTheme.danger, fontSize: 15, lineHeight: 22 },
  header: { flexDirection: "row", gap: 14, alignItems: "flex-start" },
  cover: {
    width: 132,
    aspectRatio: 2 / 3,
    borderRadius: 14,
    backgroundColor: landingTheme.panel,
  },
  coverFallback: {
    width: 132,
    aspectRatio: 2 / 3,
    borderRadius: 14,
    backgroundColor: landingTheme.panel,
    alignItems: "center",
    justifyContent: "center",
  },
  coverFallbackLetter: {
    color: landingTheme.gold,
    fontFamily: "Anton_400Regular",
    fontSize: 64,
  },
  headerText: { flex: 1, gap: 6, paddingTop: 2 },
  title: {
    color: landingTheme.ink,
    fontFamily: "Anton_400Regular",
    fontSize: 26,
    lineHeight: 30,
  },
  meta: {
    color: landingTheme.muted,
    fontFamily: "Manrope_700Bold",
    fontSize: 13,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  platformLine: { color: landingTheme.gold, fontSize: 14, fontWeight: "700" },
  synopsis: { color: landingTheme.muted, fontSize: 15, lineHeight: 22 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tagPill: {
    borderColor: "#3A3A48",
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  tagText: {
    color: landingTheme.ink,
    fontFamily: "Manrope_700Bold",
    fontSize: 12,
  },
  sectionTitle: {
    color: landingTheme.ink,
    fontFamily: "Anton_400Regular",
    fontSize: 22,
    marginTop: 4,
  },
  list: { gap: 10 },
  note: {
    backgroundColor: landingTheme.panel,
    borderRadius: 12,
    padding: 14,
    gap: 10,
    marginTop: 6,
  },
  noteText: { color: landingTheme.muted, fontSize: 14, lineHeight: 20 },
  watchBox: {
    backgroundColor: landingTheme.panel,
    borderRadius: 16,
    padding: 18,
    gap: 10,
    marginTop: 4,
  },
  watchBoxTitle: {
    color: landingTheme.ink,
    fontFamily: "Anton_400Regular",
    fontSize: 20,
  },
  watchBoxText: { color: landingTheme.muted, fontSize: 14, lineHeight: 20 },
  pinkButton: {
    backgroundColor: landingTheme.pink,
    borderRadius: 999,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
    alignSelf: "flex-start",
  },
  pinkButtonText: {
    color: "#FFFFFF",
    fontFamily: "Manrope_800ExtraBold",
    fontSize: 14,
  },
  ghostButton: {
    borderColor: "#3A3A48",
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  ghostButtonText: {
    color: landingTheme.ink,
    fontFamily: "Manrope_700Bold",
    fontSize: 13,
  },
  guestLink: {
    color: landingTheme.gold,
    fontFamily: "Manrope_700Bold",
    fontSize: 14,
  },
});
