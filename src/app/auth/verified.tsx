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
 *
 * The attempt is keyed on the token value, not on mount: the
 * router can deliver this route without its query on a cold start
 * from a link, and a one-shot guard set before the session arrived
 * would strand the user on the error screen. When the params carry
 * no session, the launch URL is read directly as a fallback.
 */
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import * as Linking from "expo-linking";
import { router, useLocalSearchParams } from "expo-router";
import { ApiError } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { sessionTokenFromUrl } from "../../lib/deep-link";
import { theme } from "../../lib/config";

export default function AuthVerifiedScreen() {
  const { signInWithToken } = useAuth();
  const params = useLocalSearchParams<{ session?: string }>();
  const session = typeof params.session === "string" ? params.session : undefined;
  const [error, setError] = useState<string | null>(null);
  const attemptedRef = useRef<string | null>(null);

  useEffect(() => {
    const run = async (token: string) => {
      if (attemptedRef.current === token) return;
      attemptedRef.current = token;
      setError(null);
      try {
        await signInWithToken(token);
        router.replace("/");
      } catch (err) {
        setError(
          err instanceof ApiError && err.status === 401
            ? "That sign-in link has expired — request a new one."
            : "Something went wrong signing you in — try again.",
        );
      }
    };

    if (session) {
      void run(session);
      return;
    }

    // No session in the route params — read the launch URL directly
    // before giving up, so a dropped query doesn't strand the user.
    let cancelled = false;
    void Linking.getInitialURL().then((initialUrl) => {
      if (cancelled) return;
      const token = sessionTokenFromUrl(initialUrl);
      if (token) void run(token);
      else
        setError("That sign-in link didn't carry a session — request a new one.");
    });
    return () => {
      cancelled = true;
    };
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
