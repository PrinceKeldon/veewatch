/**
 * Opening splash, exactly as the approved mockup.
 *
 * Transparent gold-V play button on the dark background — no glow,
 * no box of its own — doing one smooth eased 360° turn (1.2s,
 * cubic-bezier(.65,0,.35,1), starting at scale .82), the VEEWATCH
 * wordmark fading up beneath it, the tagline landing at ~1.4s, then
 * out to the landing at ~1.5s. Never a gate: the parent shows it
 * only while the landing is getting ready, and signed-in users skip
 * it entirely.
 */
import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text } from "react-native";
import { Image } from "expo-image";
import { LANDING_TAGLINE, landingTheme } from "../lib/config";

export default function SplashScreen({ onDone }: { onDone: () => void }) {
  const spin = useRef(new Animated.Value(0)).current;
  const wordmarkOpacity = useRef(new Animated.Value(0)).current;
  const wordmarkRise = useRef(new Animated.Value(10)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const ease = Easing.bezier(0.65, 0, 0.35, 1);
    Animated.timing(spin, {
      toValue: 1,
      duration: 1200,
      easing: ease,
      useNativeDriver: true,
    }).start();
    Animated.timing(wordmarkOpacity, {
      toValue: 1,
      duration: 550,
      delay: 850,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
    Animated.timing(wordmarkRise, {
      toValue: 0,
      duration: 550,
      delay: 850,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
    Animated.timing(taglineOpacity, {
      toValue: 1,
      duration: 300,
      delay: 1350,
      useNativeDriver: true,
    }).start();
    const done = setTimeout(() => {
      Animated.timing(fade, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start(() => onDone());
    }, 1550);
    return () => clearTimeout(done);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ["-360deg", "0deg"],
  });
  const scale = spin.interpolate({
    inputRange: [0, 1],
    outputRange: [0.82, 1],
  });

  return (
    <Animated.View style={[styles.container, { opacity: fade }]}>
      <Animated.View style={{ transform: [{ rotate }, { scale }] }}>
        <Image
          source={require("../../assets/images/veewatch-logo-v.png")}
          style={styles.mark}
          contentFit="contain"
        />
      </Animated.View>
      <Animated.View
        style={{
          opacity: wordmarkOpacity,
          transform: [{ translateY: wordmarkRise }],
        }}
      >
        <Image
          source={require("../../assets/images/veewatch-wordmark.png")}
          style={styles.wordmark}
          contentFit="contain"
        />
      </Animated.View>
      <Animated.Text style={[styles.tagline, { opacity: taglineOpacity }]}>
        {LANDING_TAGLINE}
      </Animated.Text>
      <Text style={styles.footer}>FROM VEEREEL.TV</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: landingTheme.background,
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
  },
  mark: { width: 132, height: 142 },
  wordmark: { width: 220, height: 56 },
  tagline: {
    color: landingTheme.ink,
    fontFamily: "Manrope_400Regular",
    fontSize: 15,
    marginTop: 6,
  },
  footer: {
    color: landingTheme.muted,
    fontFamily: "Manrope_700Bold",
    fontSize: 11,
    letterSpacing: 3,
    position: "absolute",
    bottom: 48,
  },
});
