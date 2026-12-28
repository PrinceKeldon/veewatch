import { useEffect, useRef } from "react";
import { router, Stack } from "expo-router";
import { useURL } from "expo-linking";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useFonts, Anton_400Regular } from "@expo-google-fonts/anton";
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from "@expo-google-fonts/manrope";
import { useAuth, AuthProvider } from "../lib/auth";
import { sessionTokenFromUrl } from "../lib/deep-link";
import { theme } from "../lib/config";

// The native splash stays up until the mockup's fonts (Anton +
// Manrope) are loaded, so the landing never flashes in a fallback
// face.
SplashScreen.preventAutoHideAsync().catch(() => undefined);

/**
 * Deep-link sign-in safety net.
 *
 * The magic-link flow lands on veewatch://auth/verified?session=…
 * and the verified screen normally completes the sign-in — but the
 * router can deliver the route without its query (cold start from
 * a link), leaving the app on the home screen still logged out
 * with the session token lost. This watches the raw incoming URL
 * directly and completes the sign-in itself, whatever screen the
 * router landed on. A token is processed at most once; a failed
 * sign-in routes to the verified screen so the reason is shown
 * instead of failing silently.
 */
function DeepLinkAuthHandler() {
  const { signInWithToken, sessionToken } = useAuth();
  const url = useURL();
  const processedRef = useRef<string | null>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    const token = sessionTokenFromUrl(url);
    if (!token) return;
    if (token === sessionToken || processedRef.current === token || busyRef.current) {
      return;
    }
    busyRef.current = true;
    processedRef.current = token;
    (async () => {
      try {
        await signInWithToken(token);
        router.replace("/");
      } catch {
        router.replace({ pathname: "/auth/verified", params: { session: token } });
      } finally {
        busyRef.current = false;
      }
    })();
  }, [url, signInWithToken, sessionToken]);

  return null;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Anton_400Regular,
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <AuthProvider>
      <DeepLinkAuthHandler />
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.background },
          headerTintColor: theme.text,
          headerTitleStyle: { fontWeight: "700" },
          contentStyle: { backgroundColor: theme.background },
        }}
      >
        {/* The landing carries its own appbar from the mockup. */}
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="series/kipenzi" options={{ title: "Kipenzi, Inc." }} />
        <Stack.Screen name="title/[id]" options={{ title: "Title" }} />
        <Stack.Screen name="signin" options={{ title: "Sign in" }} />
        <Stack.Screen name="auth/verified" options={{ headerShown: false }} />
        <Stack.Screen
          name="watch/[episodeId]"
          options={{ headerShown: false }}
        />
      </Stack>
    </AuthProvider>
  );
}
