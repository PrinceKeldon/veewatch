/**
 * The magic-link landing inside the app.
 *
 * The email's link opens the web verify route (?client=app), which
 * consumes the magic token and redirects here:
 * veewatch://auth/verified?session=<raw session token>.
 *
 * This screen stores the session token in SecureStore and loads
 * the viewer — it never sees the magic token itself. A bad or
 * missing session sends the viewer back to sign-in with a plain
 * explanation.
 */
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ApiError } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { theme } from "../../lib/config";

export default function AuthVerifiedScreen() {
  const { signInWithToken } = useAuth();
  const params = useLocalSearchParams<{ session?: string }>();
  const session = typeof params.session === "string" ? params.session : undefined;
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!session) {
      setError("That sign-in link didn't carry a session — request a new one.");
      return;
    }
    (async () => {
      try {
        await signInWithToken(session);
        router.replace("/");
      } catch (err) {
        setError(
          err instanceof ApiError && err.status === 401
            ? "That sign-in link has expired — request a new one."
            : "Something went wrong signing you in — try again.",
        );
      }
    })();
  }, [session, signInWithToken]);

  return (
    <View style={styles.container}>
      {error ? (
        <>
          <Text style={styles.title}>Couldn&apos;t sign you in</Text>
          <Text style={styles.body}>{error}</Text>
          <Pressable
            onPress={() => router.replace("/signin")}
            style={styles.goldButton}
          >
            <Text style={styles.goldButtonText}>Back to sign-in</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={styles.title}>Signing you in…</Text>
          <Text style={styles.body}>One moment — your session is being set up.</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
    padding: 20,
    gap: 12,
    justifyContent: "center",
  },
  title: { color: theme.text, fontSize: 24, fontWeight: "800" },
  body: { color: theme.muted, fontSize: 15, lineHeight: 22 },
  goldButton: {
    backgroundColor: theme.gold,
    borderRadius: 999,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 8,
  },
  goldButtonText: { color: theme.background, fontSize: 15, fontWeight: "800" },
});
