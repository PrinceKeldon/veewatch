# VeeWatch

The VeeWatch app — Kipenzi, Inc. plays inside, in VeeWatch's own
player, with the partner's own stream and their access rules intact.
Playback-first v1: no hosting, no payments, no entitlement
decisions of its own.

Expo SDK 54, managed workflow — the same proven pipeline as
Lighthouse (EAS preview APKs to Vera for Keldon's Android).

## Status

- **M0** — done (Kipenzi sources + `veewatch-media` bucket).
- **M1** — done (episodes + playback/progress API on the web app,
  branch `veewatch-m1` in the veereel repo).
- **M2 — this repo**: the app shell. Home (Kipenzi hero +
  Continue Watching + My VeeWatch), the Kipenzi series page,
  magic-link sign-in, and the watch screen's API round-trip.
  The video player itself is **M3** — the watch screen currently
  fetches the stream and shows a placeholder.
- **M3** — player (`expo-video`, swipe-to-next, auto-advance,
  progress reporting). **M4** — Continue Watching polish.
  **M5** — EAS preview APK. **M6** — Play Store closed test.

## The guest rule (decided by Keldon, 26 Dec 2026)

Guests watch the trailer and Episode 1 before signing in;
Episodes 2–4 need a My VeeWatch session. The server enforces it
(`apps/web/src/lib/veewatch/playback-gate.ts` in the veereel repo);
the app mirrors it in the UI only.

## Sign-in

Magic link by email, the same flow as the web's My VeeWatch.
The app asks the web for a link (`client: "app"`); the email's
link opens the web verify route, which redirects into the app
(`veewatch://auth/verified?session=…`). The session token is
stored in SecureStore and sent as a `Cookie:
my_kilig_viewer_session=<token>` header — the server reads it
exactly like the browser's cookie. Sign-in persists until logout.

## Run

```sh
npm install
npm start          # then pick Android / iOS / web
npm run typecheck  # tsc --noEmit
```

Point the app at a different API origin (e.g. a Vercel preview
deployment of the veereel repo) with:

```sh
EXPO_PUBLIC_VEEWATCH_API_URL=https://<preview>.vercel.app npm start
```

Default origin is `https://www.veereel.tv`.

## iOS — scaffolded, not built

Android is first. The iOS config is present and complete
(`bundleIdentifier` `tv.veereel.veewatch`, icon, splash) so an
iOS build later needs no restructuring — but no iOS build has
been run and no Apple Developer account is attached. When one
exists: `eas build --platform ios --profile preview`.

## EAS

No EAS project is linked yet (`extra.eas.projectId` is unset) —
M5 links the project and runs the first preview build (expect
the same submission-retry patience Lighthouse needed).
