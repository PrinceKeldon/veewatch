/**
 * Landing icons, exactly as the approved mockup.
 *
 * Discover: a doorway/arch with a play triangle inside (the gold
 * heartbeat pulse was replaced by the play triangle — the eye
 * already belongs to Curators). Curators: a gold eye with a
 * hot-pink heart for a pupil. My VeeWatch: a bookmark. Watch /
 * Continue Watching: a play triangle.
 */
import Svg, { Path } from "react-native-svg";
import { landingTheme } from "../lib/config";

export function DiscoverIcon({ size = 28 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* Doorway / arch */}
      <Path
        d="M5 21 V11 A7 7 0 0 1 19 11 V21"
        stroke={landingTheme.gold}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
      {/* Play triangle inside the arch */}
      <Path d="M10.2 11.2 L15.4 13.9 L10.2 16.6 Z" fill="#FFFFFF" />
    </Svg>
  );
}

export function CuratorsIcon({ size = 28 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* Gold eye outline */}
      <Path
        d="M2.5 12 C5.5 6.5 18.5 6.5 21.5 12 C18.5 17.5 5.5 17.5 2.5 12 Z"
        stroke={landingTheme.gold}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      {/* Hot-pink heart pupil */}
      <Path
        d="M12 15.2 C10.8 14 9 12.6 9 10.9 C9 9.7 9.9 8.8 11 8.8 C11.5 8.8 12 9.1 12 9.5 C12 9.1 12.5 8.8 13 8.8 C14.1 8.8 15 9.7 15 10.9 C15 12.6 13.2 14 12 15.2 Z"
        fill={landingTheme.pink}
      />
    </Svg>
  );
}

export function BookmarkIcon({ size = 28 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7 3.5 H17 V20.5 L12 16.2 L7 20.5 Z"
        stroke={landingTheme.gold}
        strokeWidth={1.8}
        strokeLinejoin="round"
        fill="rgba(242,179,61,0.12)"
      />
    </Svg>
  );
}

export function PlayIcon({
  size = 28,
  color = "#FFFFFF",
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M8 5 L19 12 L8 19 Z" fill={color} />
    </Svg>
  );
}
