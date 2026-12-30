import * as THREE from "three";

/**
 * Canvas-drawn textures for the film. Everything shown on screens inside the
 * film is fictional demonstration data (Microsoft's sample company names such
 * as Contoso, Fabrikam and Northwind), never client data.
 */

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

const C = {
  bg: "rgba(10, 17, 29, 0.86)",
  bg2: "rgba(16, 26, 43, 0.9)",
  line: "rgba(156, 169, 188, 0.22)",
  text: "#F5F7FA",
  dim: "#9CA9BC",
  faint: "#5f6c80",
  blue: "#168BFF",
  cyan: "#00D4FF",
};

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

function panelFrame(ctx: CanvasRenderingContext2D, w: number, h: number, title: string, f: Fonts, sub?: string) {
  rr(ctx, 1, 1, w - 2, h - 2, 18);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "rgba(18, 29, 48, 0.94)");
  g.addColorStop(1, "rgba(7, 12, 21, 0.9)");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(120, 170, 230, 0.32)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // header
  ctx.fillStyle = C.blue;
  ctx.beginPath();
  ctx.arc(30, 32, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.text;
  ctx.font = `600 20px ${f.display}`;
  ctx.textBaseline = "middle";
  ctx.fillText(title, 46, 33);
  if (sub) {
    ctx.fillStyle = C.dim;
    ctx.font = `500 14px ${f.mono}`;
    ctx.textAlign = "right";
    ctx.fillText(sub, w - 24, 33);
    ctx.textAlign = "left";
  }
  ctx.fillStyle = C.line;
  ctx.fillRect(20, 58, w - 40, 1);
}

/** Generic floating business document for chapter 1. */
export function documentTexture(f: Fonts, scale: number, variant: number) {
  const W = 240, H = 300;
  const { c, ctx } = canvas(W, H, scale);
  rr(ctx, 1, 1, W - 2, H - 2, 10);
  ctx.fillStyle = "rgba(14, 22, 37, 0.92)";
  ctx.fill();
  ctx.strokeStyle = "rgba(156, 169, 188, 0.35)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = variant % 3 === 0 ? C.blue : "rgba(156,169,188,0.55)";
  ctx.fillRect(18, 20, 70, 8);
  ctx.fillStyle = "rgba(156,169,188,0.32)";
  for (let i = 0; i < 9; i++) {
    const w = 60 + ((i * 37 + variant * 19) % 140);
    ctx.fillRect(18, 48 + i * 18, Math.min(w, W - 36), 5);
  }
  if (variant % 2 === 0) {
    // mini table
    ctx.strokeStyle = "rgba(156,169,188,0.25)";
    for (let r = 0; r < 4; r++) ctx.strokeRect(18, 220 + r * 16 - 8, W - 36, 16);
  } else {
    // mini bar chart
    for (let b = 0; b < 6; b++) {
      const bh = 14 + ((b * 23 + variant * 7) % 44);
      ctx.fillStyle = b === 3 ? C.cyan : "rgba(22,139,255,0.55)";
      ctx.fillRect(22 + b * 32, 278 - bh, 18, bh);
    }
  }
  void f;
  return toTexture(c);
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

/** Opportunity pipeline (kanban) — the centre screen of chapter 3. */
export function pipelineTexture(f: Fonts, scale: number) {
  const W = 1024, H = 620;
  const { c, ctx } = canvas(W, H, scale);
  panelFrame(ctx, W, H, "Opportunity Pipeline", f, "DEMO DATA");
  const stages = [
    { name: "Qualify", cards: [["Northwind Traders", "£24,000"], ["Litware Inc.", "£12,500"], ["Tailspin Toys", "£8,900"]] },
    { name: "Develop", cards: [["Fabrikam Inc.", "£61,000"], ["Adventure Works", "£33,400"]] },
    { name: "Propose", cards: [["Contoso Ltd.", "£128,000"], ["Wide World Importers", "£47,200"]] },
    { name: "Close", cards: [["Alpine Ski House", "£19,800"]] },
  ];
  const colW = (W - 40 - 3 * 16) / 4;
  stages.forEach((s, i) => {
    const x = 20 + i * (colW + 16);
    rr(ctx, x, 78, colW, H - 98, 12);
    ctx.fillStyle = "rgba(245,247,250,0.03)";
    ctx.fill();
    ctx.fillStyle = i === 2 ? C.cyan : C.dim;
    ctx.font = `600 15px ${f.mono}`;
    ctx.textBaseline = "middle";
    ctx.fillText(s.name.toUpperCase(), x + 16, 102);
    ctx.fillStyle = C.faint;
    ctx.textAlign = "right";
    ctx.fillText(String(s.cards.length), x + colW - 16, 102);
    ctx.textAlign = "left";
    s.cards.forEach(([name, value], j) => {
      const y = 126 + j * 112;
      rr(ctx, x + 10, y, colW - 20, 98, 10);
      ctx.fillStyle = i === 2 && j === 0 ? "rgba(22,139,255,0.22)" : C.bg2;
      ctx.fill();
      ctx.strokeStyle = i === 2 && j === 0 ? "rgba(0,212,255,0.6)" : "rgba(156,169,188,0.18)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = C.text;
      ctx.font = `600 17px ${f.sans}`;
      ctx.fillText(name, x + 24, y + 28);
      ctx.fillStyle = C.blue;
      ctx.font = `600 16px ${f.mono}`;
      ctx.fillText(value, x + 24, y + 58);
      ctx.fillStyle = "rgba(156,169,188,0.35)";
      ctx.fillRect(x + 24, y + 78, (colW - 70) * (0.3 + ((i + j) % 3) * 0.25), 5);
    });
  });
  return toTexture(c);
}

/** Account record form — left screen of chapter 3. */
export function accountTexture(f: Fonts, scale: number) {
  const W = 620, H = 760;
  const { c, ctx } = canvas(W, H, scale);
  panelFrame(ctx, W, H, "Account · Fabrikam Inc.", f);
  const fields = [
    ["Account number", "ACC-10482"],
    ["Industry", "Distribution"],
    ["Relationship", "Customer"],
    ["Owner", "Sales Team EMEA"],
    ["Primary contact", "Alex Morgan"],
    ["Annual revenue", "£4,200,000"],
    ["Region", "Western Europe"],
  ];
  fields.forEach(([k, v], i) => {
    const y = 92 + i * 74;
    ctx.fillStyle = C.dim;
    ctx.font = `500 15px ${f.sans}`;
    ctx.textBaseline = "middle";
    ctx.fillText(k, 32, y);
    rr(ctx, 32, y + 14, W - 64, 40, 8);
    ctx.fillStyle = "rgba(245,247,250,0.04)";
    ctx.fill();
    ctx.strokeStyle = i === 5 ? "rgba(0,212,255,0.55)" : "rgba(156,169,188,0.2)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = C.text;
    ctx.font = `500 18px ${f.sans}`;
    ctx.fillText(v, 46, y + 35);
  });
  return toTexture(c);
}

/** KPI dashboard — right screen of chapter 3. */
export function dashboardTexture(f: Fonts, scale: number) {
  const W = 620, H = 760;
  const { c, ctx } = canvas(W, H, scale);
  panelFrame(ctx, W, H, "Sales Dashboard", f);
  const kpis = [["Open opportunities", "128"], ["Win rate", "34%"]];
  kpis.forEach(([k, v], i) => {
    const x = 28 + i * 286;
    rr(ctx, x, 84, 270, 118, 12);
    ctx.fillStyle = "rgba(245,247,250,0.04)";
    ctx.fill();
    ctx.fillStyle = C.dim;
    ctx.font = `500 15px ${f.sans}`;
    ctx.textBaseline = "middle";
    ctx.fillText(k, x + 18, 112);
    ctx.fillStyle = C.text;
    ctx.font = `700 46px ${f.display}`;
    ctx.fillText(v, x + 18, 164);
  });
  // bar chart
  ctx.fillStyle = C.dim;
  ctx.font = `500 14px ${f.mono}`;
  ctx.fillText("PIPELINE BY QUARTER", 28, 244);
  const bars = [0.42, 0.58, 0.51, 0.74, 0.66, 0.88];
  bars.forEach((b, i) => {
    const bh = b * 200;
    const g = ctx.createLinearGradient(0, 470 - bh, 0, 470);
    g.addColorStop(0, i === 5 ? C.cyan : C.blue);
    g.addColorStop(1, "rgba(22,139,255,0.15)");
    ctx.fillStyle = g;
    rr(ctx, 40 + i * 92, 470 - bh, 56, bh, 6);
    ctx.fill();
  });
  ctx.fillStyle = C.line;
  ctx.fillRect(28, 472, W - 56, 1);
  // donut
  const cx = 150, cy = 620, r = 78;
  const parts = [[0.46, C.blue], [0.3, C.cyan], [0.24, "rgba(156,169,188,0.45)"]] as const;
  let a0 = -Math.PI / 2;
  parts.forEach(([p, col]) => {
    ctx.beginPath();
    ctx.strokeStyle = col;
    ctx.lineWidth = 22;
    ctx.arc(cx, cy, r, a0, a0 + p * Math.PI * 2 - 0.04);
    ctx.stroke();
    a0 += p * Math.PI * 2;
  });
  ["Sales", "Service", "Partner"].forEach((l, i) => {
    ctx.fillStyle = [C.blue, C.cyan, "rgba(156,169,188,0.7)"][i];
    ctx.fillRect(300, 568 + i * 40, 14, 14);
    ctx.fillStyle = C.text;
    ctx.font = `500 17px ${f.sans}`;
    ctx.fillText(l, 326, 576 + i * 40);
  });
  return toTexture(c);
}

/** Business process flow bar — below the pipeline. */
export function bpfTexture(f: Fonts, scale: number) {
  const W = 1100, H = 130;
  const { c, ctx } = canvas(W, H, scale);
  rr(ctx, 1, 1, W - 2, H - 2, 16);
  ctx.fillStyle = "rgba(10, 17, 29, 0.9)";
  ctx.fill();
  ctx.strokeStyle = "rgba(120, 170, 230, 0.32)";
  ctx.lineWidth = 2;
  ctx.stroke();
  const stages = ["Qualify", "Develop", "Propose", "Close"];
  const sw = (W - 60) / 4;
  stages.forEach((s, i) => {
    const x = 30 + i * sw;
    ctx.beginPath();
    ctx.moveTo(x, 38);
    ctx.lineTo(x + sw - 24, 38);
    ctx.lineTo(x + sw - 4, 65);
    ctx.lineTo(x + sw - 24, 92);
    ctx.lineTo(x, 92);
    ctx.lineTo(x + 20, 65);
    ctx.closePath();
    ctx.fillStyle = i < 2 ? "rgba(22,139,255,0.35)" : i === 2 ? C.blue : "rgba(245,247,250,0.05)";
    ctx.fill();
    ctx.fillStyle = i === 3 ? C.dim : C.text;
    ctx.font = `600 20px ${f.display}`;
    ctx.textBaseline = "middle";
    ctx.fillText(`${i < 2 ? "✓ " : ""}${s}`, x + 42, 66);
  });
  return toTexture(c);
}

/** Dataverse relationship diagram — above the pipeline. */
export function erdTexture(f: Fonts, scale: number) {
  const W = 900, H = 400;
  const { c, ctx } = canvas(W, H, scale);
  panelFrame(ctx, W, H, "Dataverse Relationships", f);
  const boxes = [
    { n: "Account", x: 360, y: 96 },
    { n: "Contact", x: 70, y: 260 },
    { n: "Opportunity", x: 360, y: 260 },
    { n: "Quote", x: 650, y: 260 },
  ];
  const link = (a: number, b: number, label: string) => {
    const A = boxes[a], B = boxes[b];
    ctx.strokeStyle = "rgba(0,212,255,0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(A.x + 90, A.y + 56);
    ctx.bezierCurveTo(A.x + 90, A.y + 110, B.x + 90, B.y - 40, B.x + 90, B.y);
    ctx.stroke();
    ctx.fillStyle = C.dim;
    ctx.font = `500 14px ${f.mono}`;
    ctx.fillText(label, (A.x + B.x) / 2 + 100, (A.y + B.y) / 2 + 30);
  };
  link(0, 1, "1:N");
  link(0, 2, "1:N");
  ctx.strokeStyle = "rgba(0,212,255,0.55)";
  ctx.beginPath();
  ctx.moveTo(540, 288);
  ctx.lineTo(650, 288);
  ctx.stroke();
  ctx.fillStyle = C.dim;
  ctx.fillText("1:N", 580, 272);
  boxes.forEach((b, i) => {
    rr(ctx, b.x, b.y, 180, 56, 10);
    ctx.fillStyle = i === 0 ? "rgba(22,139,255,0.3)" : C.bg2;
    ctx.fill();
    ctx.strokeStyle = "rgba(120,170,230,0.45)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = C.text;
    ctx.font = `600 19px ${f.display}`;
    ctx.textBaseline = "middle";
    ctx.fillText(b.n, b.x + 18, b.y + 29);
  });
  return toTexture(c);
}

type Tok = [string, string];

function codeTexture(f: Fonts, scale: number, title: string, lang: string, lines: Tok[][]) {
  const W = 760, H = 560;
  const { c, ctx } = canvas(W, H, scale);
  panelFrame(ctx, W, H, title, f, lang);
  ctx.font = `500 17px ${f.mono}`;
  ctx.textBaseline = "middle";
  lines.forEach((toks, i) => {
    const y = 92 + i * 30;
    ctx.fillStyle = C.faint;
    ctx.textAlign = "right";
    ctx.fillText(String(i + 1), 52, y);
    ctx.textAlign = "left";
    let x = 70;
    toks.forEach(([text, color]) => {
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
      x += ctx.measureText(text).width;
    });
  });
  return toTexture(c);
}

const K = "#5fb3ff", T = "#00D4FF", S = "#f3c98b", P = "#F5F7FA", D = "#9CA9BC", Cm = "#5f6c80";

export function pluginCodeTexture(f: Fonts, scale: number) {
  return codeTexture(f, scale, "ValidateOpportunity.cs", "C# PLUGIN", [
    [["public class ", K], ["ValidateOpportunity", T], [" : ", P], ["IPlugin", T]],
    [["{", P]],
    [["  public void ", K], ["Execute", P], ["(", P], ["IServiceProvider", T], [" sp)", P]],
    [["  {", P]],
    [["    var ", K], ["ctx = (", P], ["IPluginExecutionContext", T], [")", P]],
    [["      sp.", P], ["GetService", P], ["(", P], ["typeof", K], ["(", P], ["IPluginExecutionContext", T], ["));", P]],
    [["    var ", K], ["target = (", P], ["Entity", T], [")ctx.InputParameters[", P], ["\"Target\"", S], ["];", P]],
    [["    // Server-side rule that must always hold", Cm]],
    [["    if ", K], ["(target.GetAttributeValue<", P], ["Money", T], [">(", P], ["\"estimatedvalue\"", S], [")", P]],
    [["          ?.Value < ", P], ["0", S], [")", P]],
    [["      throw new ", K], ["InvalidPluginExecutionException", T], ["(", P]],
    [["        ", P], ["\"Estimated value cannot be negative.\"", S], [");", P]],
    [["  }", P]],
    [["}", P]],
  ]);
}

export function jsCodeTexture(f: Fonts, scale: number) {
  return codeTexture(f, scale, "opportunity.form.js", "JAVASCRIPT", [
    [["export function ", K], ["onLoad", T], ["(executionContext) {", P]],
    [["  const ", K], ["form = executionContext.", P], ["getFormContext", T], ["();", P]],
    [["  form.", P], ["getAttribute", T], ["(", P], ["\"statuscode\"", S], [")", P]],
    [["      .", P], ["addOnChange", T], ["(validateStage);", P]],
    [["}", P]],
    [["", P]],
    [["async function ", K], ["validateStage", T], ["(ctx) {", P]],
    [["  const ", K], ["id = ctx.", P], ["getFormContext", T], ["().data.entity.", P], ["getId", T], ["();", P]],
    [["  const ", K], ["record = ", P], ["await ", K], ["Xrm.WebApi", T], [".", P], ["retrieveRecord", T], ["(", P]],
    [["    ", P], ["\"opportunity\"", S], [", id, ", P], ["\"?$select=stepname\"", S], [");", P]],
    [["  // Guide the user before the record is saved", Cm]],
    [["  ctx.", P], ["getFormContext", T], ["().ui.", P], ["setFormNotification", T], ["(", P]],
    [["    ", P], ["`Stage: ${record.stepname}`", S], [", ", P], ["\"INFO\"", S], [", ", P], ["\"stage\"", S], [");", P]],
    [["}", P]],
  ]);
}

export function ruleCodeTexture(f: Fonts, scale: number) {
  return codeTexture(f, scale, "Business Rule · Opportunity", "NO-CODE LOGIC", [
    [["IF   ", K], ["Estimated Revenue", P], ["  >  ", D], ["100,000", S]],
    [["AND  ", K], ["Pipeline Phase", P], ["     =  ", D], ["\"Propose\"", S]],
    [["", P]],
    [["THEN ", K], ["Set Business Required", T], ["  Approval Reason", P]],
    [["     ", K], ["Show Field", T], ["             Executive Sponsor", P]],
    [["     ", K], ["Show Recommendation", T], ["    Engage sponsor", P]],
    [["", P]],
    [["ELSE ", K], ["Hide Field", T], ["             Executive Sponsor", P]],
    [["", P]],
    [["SCOPE  ", D], ["Entity", P], ["  ·  runs on form and server", Cm]],
  ]);
}

/** Soft radial glow used for hubs and halos. */
export function glowTexture() {
  const s = 128;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.18, "rgba(255,255,255,0.55)");
  g.addColorStop(0.5, "rgba(255,255,255,0.12)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
