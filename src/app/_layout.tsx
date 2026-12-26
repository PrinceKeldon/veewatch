import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AuthProvider } from "../lib/auth";
import { theme } from "../lib/config";

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.background },
          headerTintColor: theme.text,
          headerTitleStyle: { fontWeight: "700" },
          contentStyle: { backgroundColor: theme.background },
        }}
      >
        <Stack.Screen name="index" options={{ title: "VeeWatch" }} />
        <Stack.Screen name="series/kipenzi" options={{ title: "Kipenzi, Inc." }} />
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
