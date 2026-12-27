/**
 * Home — Landing A, exactly as the approved mockup
 * (veewatch-landing-mockups, poster-first/cinematic, CHOSEN).
 *
 * Order inside the screen: appbar (logo-V + VEEWATCH + EP 1 FREE
 * pill) -> full-bleed hero poster (Hot Right Now #1, Kipenzi, Inc.
 * as fallback) -> headline + copy -> ONE pink sign-in button with
 * the guest browse link beneath -> Browse titles with the bold HOT
 * RIGHT NOW rail -> Browse all titles -> Inside VeeWatch title
 * cards (2x2) -> the curator quote card folded in from B -> tab
 * bar. No second sign-in button, no "90s per episode", no
 * "0 boring bits", no green star on the Veereel Original pill.
 *
 * The mockup's rail titles and figures are placeholders: the rail,
 * the hero #1 and the Discover fallback are wired to the live
 * rails on veereel.tv (src/lib/landing.ts), with the figures
 * quoted exactly as the source quotes them. A failed rails fetch
 * leaves the rail empty with a retry, never filled with invented
 * titles. Guests browse freely; sign-in is asked only when a guest
 * presses play. The "Your view / New here" toggle swaps the four
 * Inside cards between the viewer's own latest titles and the
 * editorial fallbacks.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import { Link, router, useFocusEffect } from "expo-router";
import {
  ApiError,
  getProgress,
  getWatchStates,
  type ProgressRow,
  type WatchState,
} from "../lib/api";
import { useAuth } from "../lib/auth";
import {
  BROWSE_NOTE,
  BROWSE_SUB,
  CURATOR_QUOTE,
  CURATOR_QUOTE_META,
  DISCOVER_URL,
  HERO_SUB,
  LANDING_COPY,
  LANDING_HEADLINE,
  landingTheme,
  SERIES_COVER_URL,
  SERIES_NAME,
} from "../lib/config";
import {
  displayFigure,
  fetchRails,
  type RailTitle,
  type Rails,
} from "../lib/landing";
import SplashScreen from "../components/SplashScreen";
import { RailCard, InsideCard } from "../components/LandingCards";
import LandingTabBar, { type LandingTab } from "../components/LandingTabBar";
import {
  BookmarkIcon,
  CuratorsIcon,
  DiscoverIcon,
  PlayIcon,
} from "../components/LandingIcons";

type CardView = "personal" | "guest";

interface InsideCardData {
  title: string;
  coverUrl: string;
  meta: string;
  figure: string | null;
  progress: number | null;
}

const KIPENZI_CARD: InsideCardData = {
  title: SERIES_NAME,
  coverUrl: SERIES_COVER_URL,
  meta: "Ep 1 · free to start",
  figure: null,
  progress: null,
};

function openTitle(title: RailTitle) {
  if (title.title === SERIES_NAME) {
    router.push("/series/kipenzi");
    return;
  }
  void Linking.openURL(`https://www.veereel.tv/title/${title.id}`);
}

export default function HomeScreen() {
  const { viewer, sessionToken, loading, signOut } = useAuth();
  const [rails, setRails] = useState<Rails | null>(null);
  const [railsError, setRailsError] = useState(false);
  const [railsLoading, setRailsLoading] = useState(true);
  const [progress, setProgress] = useState<ProgressRow[] | null>(null);
  const [diary, setDiary] = useState<WatchState[] | null>(null);
  const [splashDone, setSplashDone] = useState(false);
  const [view, setView] = useState<CardView>("guest");

  const scrollRef = useRef<ScrollView>(null);
  const browseY = useRef(0);
  const insideY = useRef(0);
  const quoteY = useRef(0);

  const loadRails = useCallback(async () => {
    setRailsLoading(true);
    setRailsError(false);
    try {
      setRails(await fetchRails());
    } catch {
      setRails(null);
      setRailsError(true);
    } finally {
      setRailsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRails();
  }, [loadRails]);

  // Signed-in users see their own latest titles; guests and new
  // users see the editorial fallbacks.
  useEffect(() => {
    setView(viewer ? "personal" : "guest");
  }, [viewer]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      if (!sessionToken) {
        setProgress(null);
        setDiary(null);
        return;
      }
      (async () => {
        try {
          const [rows, states] = await Promise.all([
            getProgress(sessionToken),
            getWatchStates(sessionToken).catch(() => [] as WatchState[]),
          ]);
          if (!cancelled) {
            setProgress(rows);
            setDiary(states);
          }
        } catch (err) {
          if (!cancelled) {
            setProgress(null);
            if (err instanceof ApiError) {
              setDiary(null);
            }
          }
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [sessionToken]),
  );

  const hot = rails?.hotRightNow ?? [];
  const hot1 = hot[0] ?? null;
  const mostPlayed1 = rails?.mostPlayed[0] ?? null;

  // Hero follows Hot Right Now #1, with Kipenzi, Inc. as the
  // fallback — the same rule as veereel.tv.
  const heroIsKipenzi = !hot1 || hot1.title === SERIES_NAME;
  const heroTitle = heroIsKipenzi ? SERIES_NAME : hot1.title;
  const heroCover = heroIsKipenzi ? SERIES_COVER_URL : hot1.coverUrl;
  const heroFigure = heroIsKipenzi ? null : displayFigure(hot1.figure);

  // Continue Watching: the most recently stopped episode.
  const episodeRows = (progress ?? []).filter((row) => row.kind === "EPISODE");
  const byRecent = [...episodeRows].sort(
    (a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt),
  );
  const lastRow = byRecent.find(
    (row) => !row.completed && row.positionSeconds > 0,
  ) ?? byRecent[0] ?? null;

  const lastDiary = diary?.[0] ?? null;

  function myVeeWatchCard(fallback: boolean): InsideCardData {
    if (!fallback && lastDiary) {
      const t = lastDiary.title;
      return {
        title: t.name,
        coverUrl: t.coverImageUrl ?? SERIES_COVER_URL,
        meta: `Latest saved${t.tropeTags[0] ? ` · ${t.tropeTags[0]}` : ""}${
          t.episodeCount != null ? ` · ${t.episodeCount} eps` : ""
        }`,
        figure: null,
        progress: null,
      };
    }
    if (hot1) {
      return {
        title: hot1.title,
        coverUrl: hot1.coverUrl,
        meta: "Hot #1 — save it to start your shelf",
        figure: hot1.figure,
        progress: null,
      };
    }
    return KIPENZI_CARD;
  }

  function continueWatchingCard(fallback: boolean): InsideCardData {
    if (!fallback && lastRow) {
      const left = Math.max(0, lastRow.durationSeconds - lastRow.positionSeconds);
      const leftText =
        left >= 60
          ? `${Math.round(left / 60)} min left`
          : `${left}s left`;
      return {
        title: SERIES_NAME,
        coverUrl: SERIES_COVER_URL,
        meta: `Ep ${lastRow.episodeNumber} · ${leftText}`,
        figure: null,
        progress:
          lastRow.durationSeconds > 0
            ? lastRow.positionSeconds / lastRow.durationSeconds
            : null,
      };
    }
    return KIPENZI_CARD;
  }

  function discoverCard(fallback: boolean): InsideCardData {
    if (!fallback && hot1) {
      return {
        title: hot1.title,
        coverUrl: hot1.coverUrl,
        meta: `Hot Right Now #1${hot1.trope ? ` · ${hot1.trope}` : ""}${
          hot1.episodeCount != null ? ` · ${hot1.episodeCount} eps` : ""
        }`,
        figure: hot1.figure,
        progress: null,
      };
    }
    if (mostPlayed1) {
      return {
        title: mostPlayed1.title,
        coverUrl: mostPlayed1.coverUrl,
        meta: "Most played of all time",
        figure: mostPlayed1.figure,
        progress: null,
      };
    }
    return KIPENZI_CARD;
  }

  const curatorsCard: InsideCardData = {
    title: SERIES_NAME,
    coverUrl: SERIES_COVER_URL,
    meta: viewer
      ? "Latest pick from a curator you follow"
      : "Featured curator's latest pick",
    figure: null,
    progress: null,
  };

  const showFallbacks = view === "guest";
  const myCard = myVeeWatchCard(showFallbacks);
  const cwCard = continueWatchingCard(showFallbacks);
  const discCard = discoverCard(showFallbacks);

  function scrollTo(y: number) {
    scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
  }

  function onTab(tab: LandingTab) {
    if (tab === "discover") scrollTo(0);
    else if (tab === "watch") router.push("/series/kipenzi");
    else if (tab === "my-veewatch") {
      if (viewer) scrollTo(insideY.current);
      else router.push("/signin");
    } else if (tab === "curators") scrollTo(quoteY.current);
  }

  function onHeroPress() {
    if (heroIsKipenzi) router.push("/series/kipenzi");
    else if (hot1) openTitle(hot1);
  }

  function onContinueWatchingPress() {
    if (!showFallbacks && lastRow) router.push(`/watch/${lastRow.episodeId}`);
    else router.push("/series/kipenzi");
  }

  // Splash: guests only, one play per cold start, never a gate —
  // it runs its ~1.5s animation and hands over. Signed-in users
  // skip it entirely.
  if (!loading && !viewer && !splashDone) {
    return <SplashScreen onDone={() => setSplashDone(true)} />;
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        ref={scrollRef}
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Appbar: logo-V + VEEWATCH + EP 1 FREE pill */}
        <View style={styles.appbar}>
          <Image
            source={require("../../assets/images/veewatch-logo-v.png")}
            style={styles.appbarLogo}
            contentFit="contain"
          />
          <Text style={styles.appbarWordmark}>
            <Text style={styles.appbarVee}>VEE</Text>
            <Text style={styles.appbarWatch}>WATCH</Text>
          </Text>
          <View style={styles.freePill}>
            <Text style={styles.freePillText}>EP 1 FREE</Text>
          </View>
        </View>

        {/* Hero poster */}
        <Pressable
          onPress={onHeroPress}
          style={({ pressed }) => [styles.hero, pressed && styles.pressed]}
        >
          <Image
            source={{ uri: heroCover }}
            style={styles.heroImage}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
          {heroIsKipenzi && (
            <View style={styles.originalPill}>
              <Text style={styles.originalPillText}>Veereel Original</Text>
            </View>
          )}
          {heroFigure && (
            <View style={styles.heroStat}>
              <PlayIcon size={11} color="#FFFFFF" />
              <Text style={styles.heroStatText}>{heroFigure}</Text>
            </View>
          )}
        </Pressable>
        <Text style={styles.heroTitle}>{heroTitle}</Text>
        <Text style={styles.heroSub}>
          {heroIsKipenzi
            ? HERO_SUB
            : `${hot1?.episodeCount != null ? `${hot1.episodeCount} eps` : ""}${
                hot1?.episodeCount != null && hot1?.trope ? " · " : ""
              }${hot1?.trope ?? ""}`}
        </Text>
        <View style={styles.heroPills}>
          {heroIsKipenzi ? (
            <>
              <Pressable
                onPress={() => router.push("/series/kipenzi")}
                style={styles.heroPill}
              >
                <Text style={styles.heroPillText}>▶ Watch Ep 1 free</Text>
              </Pressable>
              <View style={styles.heroPillGhost}>
                <Text style={styles.heroPillGhostText}>Revenge</Text>
              </View>
              <View style={styles.heroPillGhost}>
                <Text style={styles.heroPillGhostText}>Drama</Text>
              </View>
            </>
          ) : (
            hot1?.trope && (
              <View style={styles.heroPillGhost}>
                <Text style={styles.heroPillGhostText}>{hot1.trope}</Text>
              </View>
            )
          )}
        </View>

        {/* Headline + copy */}
        <Text style={styles.headline}>{LANDING_HEADLINE}</Text>
        <Text style={styles.copy}>{LANDING_COPY}</Text>

        {/* Sign-in: exactly ONE button for guests */}
        {viewer ? (
          <View style={styles.accountRow}>
            <View style={styles.accountText}>
              <Text style={styles.accountName}>
                Signed in as {viewer.displayName ?? viewer.email}
              </Text>
              <Text style={styles.accountEmail}>{viewer.email}</Text>
            </View>
            <Pressable onPress={signOut} style={styles.ghostButton}>
              <Text style={styles.ghostButtonText}>Sign out</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.signinBlock}>
            <Link href="/signin" asChild>
              <Pressable style={styles.pinkButton}>
                <Text style={styles.pinkButtonText}>Sign in to VeeWatch</Text>
              </Pressable>
            </Link>
            <Text style={styles.signinSub}>
              Magic link by email — no password to remember.
            </Text>
            <Pressable onPress={() => scrollTo(browseY.current)}>
              <Text style={styles.guestLink}>
                or browse titles as a guest →
              </Text>
            </Pressable>
          </View>
        )}

        {/* Browse titles */}
        <View
          style={styles.browse}
          onLayout={(e) => {
            browseY.current = e.nativeEvent.layout.y;
          }}
        >
          <View style={styles.browseHeader}>
            <Text style={styles.sectionTitle}>Browse titles</Text>
            <View style={styles.countPill}>
              <Text style={styles.countPillText}>2,000+ TITLES</Text>
            </View>
          </View>
          <Text style={styles.browseSub}>{BROWSE_SUB}</Text>
          <View style={styles.hotBar} />
          <Text style={styles.hotHeading}>HOT RIGHT NOW</Text>
          {railsLoading ? (
            <View style={styles.railLoading}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={styles.railSkeleton} />
              ))}
            </View>
          ) : railsError || hot.length === 0 ? (
            <View style={styles.railError}>
              <Text style={styles.muted}>
                Couldn&apos;t load the latest titles.
              </Text>
              <Pressable onPress={() => void loadRails()} style={styles.ghostButton}>
                <Text style={styles.ghostButtonText}>Try again</Text>
              </Pressable>
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.rail}
            >
              {hot.slice(0, 3).map((title, i) => (
                <RailCard
                  key={title.id}
                  rank={i + 1}
                  title={title.title}
                  coverUrl={title.coverUrl}
                  figure={title.figure}
                  episodeCount={title.episodeCount}
                  trope={title.trope}
                  onPress={() => openTitle(title)}
                />
              ))}
            </ScrollView>
          )}
          <Pressable
            onPress={() => void Linking.openURL(DISCOVER_URL)}
            style={styles.browseAllButton}
          >
            <Text style={styles.browseAllText}>Browse all titles →</Text>
          </Pressable>
          <Text style={styles.browseNote}>{BROWSE_NOTE}</Text>
        </View>

        {/* Inside VeeWatch */}
        <View
          style={styles.inside}
          onLayout={(e) => {
            insideY.current = e.nativeEvent.layout.y;
          }}
        >
          <View style={styles.insideHeader}>
            <Text style={styles.sectionTitle}>Inside VeeWatch</Text>
            <View style={styles.toggle}>
              <Pressable
                onPress={() => setView("personal")}
                style={[
                  styles.toggleOption,
                  view === "personal" && styles.toggleOptionActive,
                ]}
              >
                <Text
                  style={[
                    styles.toggleText,
                    view === "personal" && styles.toggleTextActive,
                  ]}
                >
                  Your view
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setView("guest")}
                style={[
                  styles.toggleOption,
                  view === "guest" && styles.toggleOptionActive,
                ]}
              >
                <Text
                  style={[
                    styles.toggleText,
                    view === "guest" && styles.toggleTextActive,
                  ]}
                >
                  New here
                </Text>
              </Pressable>
            </View>
          </View>
          <View style={styles.grid}>
            <InsideCard
              icon={<BookmarkIcon size={28} />}
              label="My VeeWatch"
              labelColor={landingTheme.gold}
              title={myCard.title}
              meta={myCard.meta}
              coverUrl={myCard.coverUrl}
              figure={myCard.figure}
              progress={myCard.progress}
              onPress={() => {
                if (myCard.title === SERIES_NAME) router.push("/series/kipenzi");
                else if (hot1 && myCard.title === hot1.title) openTitle(hot1);
                else if (lastDiary) {
                  void Linking.openURL(
                    `https://www.veereel.tv/title/${lastDiary.title.id}`,
                  );
                }
              }}
            />
            <InsideCard
              icon={<CuratorsIcon size={28} />}
              label="Curators"
              labelColor={landingTheme.pink}
              title={curatorsCard.title}
              meta={curatorsCard.meta}
              coverUrl={curatorsCard.coverUrl}
              figure={curatorsCard.figure}
              progress={null}
              onPress={() => router.push("/series/kipenzi")}
            />
            <InsideCard
              icon={<PlayIcon size={28} color={landingTheme.gold} />}
              label="Continue Watching"
              labelColor={landingTheme.pink}
              title={cwCard.title}
              meta={cwCard.meta}
              coverUrl={cwCard.coverUrl}
              figure={cwCard.figure}
              progress={cwCard.progress}
              onPress={onContinueWatchingPress}
            />
            <InsideCard
              icon={<DiscoverIcon size={28} />}
              label="Discover"
              labelColor={landingTheme.gold}
              title={discCard.title}
              meta={discCard.meta}
              coverUrl={discCard.coverUrl}
              figure={discCard.figure}
              progress={null}
              onPress={() => {
                if (discCard.title === SERIES_NAME) {
                  router.push("/series/kipenzi");
                } else if (hot1 && discCard.title === hot1.title) {
                  openTitle(hot1);
                } else if (mostPlayed1 && discCard.title === mostPlayed1.title) {
                  openTitle(mostPlayed1);
                }
              }}
            />
          </View>
        </View>

        {/* Curator quote card — folded in from landing B */}
        <View
          style={styles.quoteCard}
          onLayout={(e) => {
            quoteY.current = e.nativeEvent.layout.y;
          }}
        >
          <CuratorsIcon size={28} />
          <Text style={styles.quoteText}>“{CURATOR_QUOTE}”</Text>
          <Text style={styles.quoteMeta}>{CURATOR_QUOTE_META}</Text>
        </View>
      </ScrollView>
      <LandingTabBar active="discover" onSelect={onTab} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: landingTheme.background },
  container: { flex: 1, backgroundColor: landingTheme.background },
  content: { padding: 16, paddingBottom: 28, gap: 14 },
  pressed: { opacity: 0.8 },
  muted: { color: landingTheme.muted, fontSize: 14 },
  appbar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 4,
  },
  appbarLogo: { width: 34, height: 36 },
  appbarWordmark: {
    fontFamily: "Anton_400Regular",
    fontSize: 20,
    letterSpacing: 1,
    flex: 1,
  },
  appbarVee: { color: landingTheme.ink },
  appbarWatch: { color: landingTheme.gold },
  freePill: {
    borderColor: landingTheme.gold,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  freePillText: {
    color: landingTheme.gold,
    fontFamily: "Manrope_800ExtraBold",
    fontSize: 11,
    letterSpacing: 1,
  },
  hero: {
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: landingTheme.panel,
    aspectRatio: 4 / 4.6,
  },
  heroImage: { width: "100%", height: "100%" },
  originalPill: {
    position: "absolute",
    top: 12,
    left: 12,
    backgroundColor: landingTheme.pink,
    borderRadius: 999,
    paddingVertical: 5,
    paddingHorizontal: 12,
  },
  originalPillText: {
    color: "#FFFFFF",
    fontFamily: "Manrope_800ExtraBold",
    fontSize: 12,
  },
  heroStat: {
    position: "absolute",
    right: 12,
    bottom: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  heroStatText: {
    color: landingTheme.gold,
    fontFamily: "Manrope_800ExtraBold",
    fontSize: 13,
  },
  heroTitle: {
    color: landingTheme.ink,
    fontFamily: "Anton_400Regular",
    fontSize: 40,
    lineHeight: 44,
  },
  heroSub: { color: landingTheme.muted, fontSize: 15, lineHeight: 21 },
  heroPills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  heroPill: {
    backgroundColor: landingTheme.pink,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  heroPillText: {
    color: "#FFFFFF",
    fontFamily: "Manrope_800ExtraBold",
    fontSize: 13,
  },
  heroPillGhost: {
    borderColor: "#3A3A48",
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  heroPillGhostText: {
    color: landingTheme.ink,
    fontFamily: "Manrope_700Bold",
    fontSize: 13,
  },
  headline: {
    color: landingTheme.ink,
    fontFamily: "Anton_400Regular",
    fontSize: 26,
    lineHeight: 30,
    marginTop: 6,
  },
  copy: { color: landingTheme.muted, fontSize: 15, lineHeight: 22 },
  signinBlock: { gap: 10, alignItems: "center", marginTop: 4 },
  pinkButton: {
    backgroundColor: landingTheme.pink,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: "center",
    alignSelf: "stretch",
  },
  pinkButtonText: {
    color: "#FFFFFF",
    fontFamily: "Manrope_800ExtraBold",
    fontSize: 16,
  },
  signinSub: { color: landingTheme.muted, fontSize: 13 },
  guestLink: {
    color: landingTheme.gold,
    fontFamily: "Manrope_700Bold",
    fontSize: 14,
  },
  accountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: landingTheme.panel,
    borderRadius: 14,
    padding: 14,
  },
  accountText: { flex: 1, gap: 2 },
  accountName: {
    color: landingTheme.ink,
    fontFamily: "Manrope_800ExtraBold",
    fontSize: 15,
  },
  accountEmail: { color: landingTheme.muted, fontSize: 13 },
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
  browse: { gap: 10, marginTop: 6 },
  browseHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    color: landingTheme.ink,
    fontFamily: "Anton_400Regular",
    fontSize: 22,
  },
  countPill: {
    borderColor: landingTheme.gold,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  countPillText: {
    color: landingTheme.gold,
    fontFamily: "Manrope_800ExtraBold",
    fontSize: 11,
    letterSpacing: 1,
  },
  browseSub: { color: landingTheme.muted, fontSize: 14, lineHeight: 20 },
  hotBar: {
    width: 32,
    height: 4,
    borderRadius: 2,
    backgroundColor: landingTheme.pink,
    marginTop: 6,
  },
  hotHeading: {
    color: landingTheme.ink,
    fontFamily: "Anton_400Regular",
    fontSize: 27,
    letterSpacing: 0.5,
  },
  rail: { gap: 12, paddingRight: 4 },
  railLoading: { flexDirection: "row", gap: 12 },
  railSkeleton: {
    width: 148,
    aspectRatio: 2 / 3,
    borderRadius: 14,
    backgroundColor: landingTheme.panel,
  },
  railError: { gap: 10, paddingVertical: 8 },
  browseAllButton: {
    borderColor: landingTheme.gold,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 11,
    alignItems: "center",
    marginTop: 4,
  },
  browseAllText: {
    color: landingTheme.gold,
    fontFamily: "Manrope_800ExtraBold",
    fontSize: 14,
  },
  browseNote: { color: landingTheme.muted, fontSize: 13 },
  inside: { gap: 12, marginTop: 6 },
  insideHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  toggle: {
    flexDirection: "row",
    backgroundColor: landingTheme.panel,
    borderRadius: 999,
    padding: 3,
  },
  toggleOption: { borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12 },
  toggleOptionActive: { backgroundColor: landingTheme.pink },
  toggleText: {
    color: landingTheme.muted,
    fontFamily: "Manrope_700Bold",
    fontSize: 12,
  },
  toggleTextActive: { color: "#FFFFFF" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  quoteCard: {
    backgroundColor: landingTheme.panel,
    borderRadius: 16,
    padding: 18,
    gap: 10,
    marginTop: 4,
  },
  quoteText: {
    color: landingTheme.ink,
    fontFamily: "Manrope_600SemiBold",
    fontSize: 16,
    lineHeight: 23,
  },
  quoteMeta: {
    color: landingTheme.gold,
    fontFamily: "Manrope_700Bold",
    fontSize: 13,
  },
});
