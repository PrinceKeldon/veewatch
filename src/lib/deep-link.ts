/**
 * Pull the magic-link session token out of an incoming app URL.
 *
 * The web verify route redirects the app flow to
 * veewatch://auth/verified?session=<raw session token>. Only the
 * `session` query param matters here — the token is single-purpose,
 * so any app URL carrying one is a sign-in link, whatever route the
 * router parsed it into. Reading the raw URL (instead of trusting
 * the router's params alone) covers the cold-start case where the
 * route arrives without its query.
 */
import * as Linking from "expo-linking";

export function sessionTokenFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = Linking.parse(url);
    const session = parsed.queryParams?.session;
    return typeof session === "string" && session.length > 0 ? session : null;
  } catch {
    return null;
  }
}
