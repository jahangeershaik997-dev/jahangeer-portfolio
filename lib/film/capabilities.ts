import type { Quality } from "./config";

export type Capabilities = {
  webgl: boolean;
  /** Renderer string when the browser exposes it (for diagnostics). */
  gpu: string;
  quality: Quality;
  mobile: boolean;
  reducedMotion: boolean;
  /** Save-Data on, or a 2G-class connection: skip heavy downloads entirely. */
  constrained: boolean;
  /** 3G-class connection or low memory: prefer the lightest assets. */
  slow: boolean;
};

type NavigatorExtras = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
};

function probeGpu(): { webgl: boolean; gpu: string; software: boolean } {
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl2") || canvas.getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return { webgl: false, gpu: "", software: false };
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return { webgl: true, gpu, software: /swiftshader|llvmpipe|software|basic render/i.test(gpu) };
  } catch {
    return { webgl: false, gpu: "", software: false };
  }
}

/**
 * One-shot capability check. Deliberately conservative: integrated GPUs and
 * phones start at a lower tier and the engine's frame-time governor can only
 * step quality down, never up, so a slow device never stutters for long.
 */
export function detectCapabilities(): Capabilities {
  const nav = navigator as NavigatorExtras;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const conn = nav.connection;
  const effective = conn?.effectiveType ?? "4g";
  const constrained = Boolean(conn?.saveData) || effective === "2g" || effective === "slow-2g";
  const memory = nav.deviceMemory ?? 8;
  const cores = nav.hardwareConcurrency ?? 8;
  const mobile =
    /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent) ||
    (window.matchMedia("(pointer: coarse)").matches && Math.min(window.innerWidth, window.innerHeight) < 820);
  const slow = effective === "3g" || memory <= 2;

  const { webgl, gpu, software } = probeGpu();

  let quality: Quality = "high";
  const discrete = /nvidia|geforce|rtx|radeon rx|apple m\d|apple gpu/i.test(gpu);
  if (software || memory <= 2 || cores <= 2) quality = "low";
  else if (mobile) quality = memory >= 6 && /apple/i.test(gpu) ? "medium" : "low";
  else if (!discrete || memory <= 4 || cores <= 4) quality = "medium";

  return { webgl, gpu, quality, mobile, reducedMotion, constrained, slow };
}
