/**
 * Film configuration.
 *
 *   film    The cinematic sequence: the seven frames animated with GSAP
 *           (camera moves, parallax, light and transitions). Default.
 *   static  The final frame with the identity block and the same controls.
 *           Used automatically on Save-Data / 2G connections.
 *
 * Append ?film=static to the URL to preview the static mode.
 */
export type FilmMode = "film" | "static";

/** Key under which we remember that this visitor has already seen the film. */
export const SEEN_KEY = "sj-film-seen-v1";

/** The seven frames, in order, with the point each camera move centres on. */
export const frames = [
  { n: 1, alt: "Hyderabad skyline at dusk with a lit corner office", fx: 0.89, fy: 0.42 },
  { n: 2, alt: "A developer at a desk facing a monitor with a cyan cube", fx: 0.579, fy: 0.472 },
  { n: 3, alt: "Close-up of a glowing cyan wireframe cube on a pixel grid", fx: 0.5, fy: 0.47 },
  { n: 4, alt: "Floating CRM dashboards and customer cards around the cube", fx: 0.5, fy: 0.36 },
  { n: 5, alt: "Light streams travelling through glass circuitry", fx: 0.62, fy: 0.4 },
  { n: 6, alt: "The cube connected to servers, offices, the cloud and dashboards", fx: 0.5, fy: 0.45 },
  { n: 7, alt: "The office at night overlooking the river and the bridge", fx: 0.72, fy: 0.55 },
] as const;

export const frameSrc = (n: number, w: 960 | 1672, ext: "avif" | "webp") => `/film/frame-0${n}-${w}.${ext}`;

export function readUrlOverrides(): { mode?: FilmMode } {
  if (typeof window === "undefined") return {};
  const m = new URLSearchParams(window.location.search).get("film");
  return { mode: m === "static" || m === "film" ? m : undefined };
}
