export type Capabilities = {
  mobile: boolean;
  reducedMotion: boolean;
  /** Save-Data on, or a 2G-class connection: show the still frame only. */
  constrained: boolean;
  /** Weak device or slow connection: drop blur and blend effects. */
  lite: boolean;
};

type NavigatorExtras = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
};

export function detectCapabilities(): Capabilities {
  const nav = navigator as NavigatorExtras;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const effective = nav.connection?.effectiveType ?? "4g";
  const constrained = Boolean(nav.connection?.saveData) || effective === "2g" || effective === "slow-2g";
  const memory = nav.deviceMemory ?? 8;
  const cores = nav.hardwareConcurrency ?? 8;
  const mobile =
    /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent) ||
    (window.matchMedia("(pointer: coarse)").matches && Math.min(window.innerWidth, window.innerHeight) < 820);
  const lite = memory <= 3 || cores <= 3 || effective === "3g";
  return { mobile, reducedMotion, constrained, lite };
}
