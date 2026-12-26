/**
 * My VeeWatch session for the app — the web's magic-link flow,
 * adapted for a client with no cookie jar.
 *
 * Sign-in: the app asks the web for a magic link (client: "app");
 * the email's link opens the verify route with ?client=app, which
 * redirects into the app (veewatch://auth/verified?session=…).
 * The raw session token travels once, inside that deep link, and
 * is stored here in SecureStore. Every API call sends it as a
 * Cookie header, which the server reads exactly like the web's
 * cookie. Sign-in persists until explicit logout.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import * as SecureStore from "expo-secure-store";
import { ApiError, getAccount, logout, requestMagicLink, type Viewer } from "./api";

const SESSION_TOKEN_KEY = "veewatch.sessionToken";

interface AuthContextValue {
  viewer: Viewer | null;
  sessionToken: string | null;
  /** True while the stored session is being checked on launch. */
  loading: boolean;
  /** Ask the web to email a sign-in link for the app flow. */
  requestSignInLink: (email: string) => Promise<{ emailSent: boolean; message: string }>;
  /** Store the session token from the deep link and load the viewer. */
  signInWithToken: (token: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Restore the stored session on launch.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await SecureStore.getItemAsync(SESSION_TOKEN_KEY);
        if (!token) return;
        const account = await getAccount(token);
        if (cancelled) return;
        setSessionToken(token);
        setViewer(account);
      } catch (err) {
        // A stale or revoked token is just "signed out".
        if (err instanceof ApiError && err.status === 401) {
          await SecureStore.deleteItemAsync(SESSION_TOKEN_KEY).catch(() => undefined);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const requestSignInLink = useCallback(async (email: string) => {
    const result = await requestMagicLink(email);
    return { emailSent: result.emailSent, message: result.message };
  }, []);

  const signInWithToken = useCallback(async (token: string) => {
    const account = await getAccount(token);
    await SecureStore.setItemAsync(SESSION_TOKEN_KEY, token);
    setSessionToken(token);
    setViewer(account);
  }, []);

  const signOut = useCallback(async () => {
    if (sessionToken) {
      // Best effort — the local token is deleted either way.
      await logout(sessionToken).catch(() => undefined);
    }
    await SecureStore.deleteItemAsync(SESSION_TOKEN_KEY).catch(() => undefined);
    setSessionToken(null);
    setViewer(null);
  }, [sessionToken]);

  const value = useMemo<AuthContextValue>(
    () => ({
      viewer,
      sessionToken,
      loading,
      requestSignInLink,
      signInWithToken,
      signOut,
    }),
    [viewer, sessionToken, loading, requestSignInLink, signInWithToken, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
