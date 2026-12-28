/**
 * Bottom tab bar from the approved mockup: Discover (active, pink),
 * Watch, My VeeWatch, Curators — the same icons as the Inside
 * VeeWatch cards.
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import { landingTheme } from "../lib/config";
import {
  BookmarkIcon,
  CuratorsIcon,
  DiscoverIcon,
  PlayIcon,
} from "./LandingIcons";

export type LandingTab = "discover" | "watch" | "my-veewatch" | "curators";

const TABS: { key: LandingTab; label: string; icon: (size: number) => React.ReactNode }[] = [
  { key: "discover", label: "Discover", icon: (s) => <DiscoverIcon size={s} /> },
  { key: "watch", label: "Watch", icon: (s) => <PlayIcon size={s} color={landingTheme.gold} /> },
  { key: "my-veewatch", label: "My VeeWatch", icon: (s) => <BookmarkIcon size={s} /> },
  { key: "curators", label: "Curators", icon: (s) => <CuratorsIcon size={s} /> },
];

export default function LandingTabBar({
  active,
  onSelect,
}: {
  active: LandingTab;
  onSelect: (tab: LandingTab) => void;
}) {
  return (
    <View style={styles.bar}>
      {TABS.map((tab) => {
        const isActive = tab.key === active;
        return (
          <Pressable
            key={tab.key}
            onPress={() => onSelect(tab.key)}
            style={styles.tab}
            accessibilityRole="button"
            accessibilityState={{ selected: isActive }}
          >
            {tab.icon(24)}
            <Text style={[styles.label, isActive && styles.labelActive]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    backgroundColor: landingTheme.background,
    borderTopColor: "#23232F",
    borderTopWidth: 1,
    paddingBottom: 18,
    paddingTop: 8,
  },
  tab: { flex: 1, alignItems: "center", gap: 3 },
  label: {
    color: landingTheme.muted,
    fontFamily: "Manrope_700Bold",
    fontSize: 11,
  },
  labelActive: { color: landingTheme.pink },
});
