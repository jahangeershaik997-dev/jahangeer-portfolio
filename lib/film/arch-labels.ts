import * as THREE from "three";

/** Canvas-drawn label textures for the 3D architecture model. */

export type Fonts = { sans: string; display: string; mono: string };

export function readFonts(): Fonts {
  const css = getComputedStyle(document.documentElement);
  const pick = (v: string, fallback: string) => (css.getPropertyValue(v).trim() || fallback);
  return {
    sans: pick("--font-inter", "Inter, system-ui, sans-serif"),
    display: pick("--font-manrope", "Manrope, system-ui, sans-serif"),
    mono: pick("--font-jetbrains", "ui-monospace, Consolas, monospace"),
  };
}

const C = { text: "#F5F7FA" };

function canvas(w: number, h: number, scale: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const ctx = c.getContext("2d")!;
  ctx.scale(scale, scale);
  return { c, ctx };
}

function toTexture(c: HTMLCanvasElement, anisotropy = 4) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Label sprite texture. Returns texture and aspect ratio. */
export function labelTexture(
  text: string,
  f: Fonts,
  scale: number,
  opts: { size?: number; color?: string; weight?: number; mono?: boolean; pill?: boolean } = {},
) {
  const size = opts.size ?? 28;
  const font = `${opts.weight ?? 600} ${size}px ${opts.mono ? f.mono : f.display}`;
  const probe = document.createElement("canvas").getContext("2d")!;
  probe.font = font;
  const tw = Math.ceil(probe.measureText(text).width);
  const padX = opts.pill ? size * 0.8 : 6;
  const W = tw + padX * 2;
  const H = Math.ceil(size * (opts.pill ? 2 : 1.5));
  const { c, ctx } = canvas(W, H, scale);
  if (opts.pill) {
    rr(ctx, 1, 1, W - 2, H - 2, H / 2 - 1);
    ctx.fillStyle = "rgba(8, 13, 22, 0.82)";
    ctx.fill();
    ctx.strokeStyle = "rgba(22, 139, 255, 0.55)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.font = font;
  ctx.fillStyle = opts.color ?? C.text;
  ctx.textBaseline = "middle";
  ctx.fillText(text, padX, H / 2 + 1);
  return { texture: toTexture(c, 2), aspect: W / H };
}
