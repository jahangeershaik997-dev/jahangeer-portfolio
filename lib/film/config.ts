/**
 * Film playback configuration.
 *
 *   realtime-3d  Three.js film rendered live in the browser (default).
 *   video        Pre-rendered film from /public/assets/film. Falls back to
 *                realtime-3d (or static) automatically if the files are missing.
 *   static       Poster/CSS backdrop with the same captions and controls.
 *
 * Set NEXT_PUBLIC_FILM_MODE at build time, or append ?film=<mode> to the URL
 * to try a mode without rebuilding. ?quality=low|medium|high forces a 3D tier.
 */
export type FilmMode = "realtime-3d" | "video" | "static";
export type Quality = "low" | "medium" | "high";

const MODES: FilmMode[] = ["realtime-3d", "video", "static"];

export const DEFAULT_FILM_MODE: FilmMode = (() => {
  const env = process.env.NEXT_PUBLIC_FILM_MODE as FilmMode | undefined;
  return env && MODES.includes(env) ? env : "realtime-3d";
})();

export const FILM_BASE = "/assets/film";

export const filmAssets = {
  desktop: `${FILM_BASE}/portfolio-1080.mp4`,
  laptop: `${FILM_BASE}/portfolio-720.mp4`,
  mobile: `${FILM_BASE}/portfolio-mobile.mp4`,
  light: `${FILM_BASE}/portfolio-light.mp4`,
  poster: `${FILM_BASE}/poster.webp`,
} as const;

/** Key under which we remember that this visitor has already seen the film. */
export const SEEN_KEY = "sj-film-seen-v1";

export function readUrlOverrides(): { mode?: FilmMode; quality?: Quality } {
  if (typeof window === "undefined") return {};
  const p = new URLSearchParams(window.location.search);
  const mode = p.get("film") as FilmMode | null;
  const quality = p.get("quality") as Quality | null;
  return {
    mode: mode && MODES.includes(mode) ? mode : undefined,
    quality: quality && ["low", "medium", "high"].includes(quality) ? quality : undefined,
  };
}
