/**
 * My VeeWatch sign-in — magic link by email, same flow as the web.
 *
 * The app asks the web for a link (client: "app"); the email's link
 * opens the verify route, which redirects into the app
 * (veewatch://auth/verified?session=…). No password, ever — and
 * the app never sees the magic token, only the session it earns.
 */
import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { theme } from "../lib/config";

export default function SignInScreen() {
  const { viewer, requestSignInLink } = useAuth();
  const params = useLocalSearchParams<{ reason?: string }>();
  const reason = typeof params.reason === "string" ? params.reason : undefined;
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (viewer) {
    // Already signed in — nothing to do here.
    router.replace("/");
    return null;
  }

  async function onSubmit() {
    const address = email.trim();
    if (!address) {
      setError("Enter your email address first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await requestSignInLink(address);
      if (!result.emailSent) {
        setError(
          "Email sending isn't set up yet, so no link could be sent. Try again once the site admin finishes the email setup.",
        );
        return;
      }
      setSent(true);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Something went wrong — check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      {reason ? <Text style={styles.reason}>{reason}</Text> : null}
      <Text style={styles.title}>Sign in to My VeeWatch</Text>
      <Text style={styles.body}>
        No password — we email you a sign-in link. Tap it on this phone and
        you&apos;re in. You stay signed in until you hit logout.
      </Text>
      {sent ? (
        <View style={styles.sent}>
          <Text style={styles.sentTitle}>Check your inbox</Text>
          <Text style={styles.body}>
            Your sign-in link is on its way to {email.trim()} (it expires in
            30 minutes). Tap it on this phone and VeeWatch opens signed in.
          </Text>
          <Pressable
            onPress={() => setSent(false)}
            style={styles.ghostButton}
          >
            <Text style={styles.ghostButtonText}>Use a different email</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={theme.muted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            editable={!busy}
            onSubmitEditing={onSubmit}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Pressable
            onPress={onSubmit}
            disabled={busy}
            style={({ pressed }) => [
              styles.goldButton,
              (busy || pressed) && styles.pressed,
            ]}
          >
            <Text style={styles.goldButtonText}>
              {busy ? "Sending…" : "Email me a sign-in link"}
            </Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background, padding: 20, gap: 14 },
  reason: {
    color: theme.goldSoft,
    fontSize: 14,
    lineHeight: 20,
    backgroundColor: theme.surface,
    borderColor: theme.surfaceBorder,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  title: { color: theme.text, fontSize: 24, fontWeight: "800" },
  body: { color: theme.muted, fontSize: 15, lineHeight: 22 },
  input: {
    backgroundColor: theme.surface,
    borderColor: theme.surfaceBorder,
    borderWidth: 1,
    borderRadius: 12,
    color: theme.text,
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  error: { color: theme.danger, fontSize: 14, lineHeight: 20 },
  goldButton: {
    backgroundColor: theme.gold,
    borderRadius: 999,
    paddingVertical: 13,
    alignItems: "center",
  },
  pressed: { opacity: 0.7 },
  goldButtonText: { color: theme.background, fontSize: 15, fontWeight: "800" },
  ghostButton: {
    borderColor: theme.surfaceBorder,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignSelf: "flex-start",
  },
  ghostButtonText: { color: theme.text, fontSize: 14, fontWeight: "700" },
  sent: { gap: 12 },
  sentTitle: { color: theme.text, fontSize: 18, fontWeight: "800" },
});
