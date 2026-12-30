import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import type { Quality } from "./config";
import * as tex from "./textures";

/**
 * Real-time film. The whole scene is a pure function of time `t` (0–35 s):
 * render(t) places every object, so seeking, chapter jumps and pausing are
 * exact and nothing accumulates between frames.
 */

export const ARCH_LAYERS = [
  "Business Users",
  "Dynamics 365 CE",
  "Dataverse",
  "JavaScript · Business Rules",
  "C# Plugins · Workflows",
  "Web API · OData",
  "Azure Functions · Power Automate",
  "External Systems · SQL Server",
];

type EngineOptions = {
  quality: Quality;
  reducedMotion: boolean;
  onQualityChange?: (q: { pixelRatio: number; bloom: boolean; particles: number }) => void;
  onContextLost?: () => void;
};

// ---------- small math helpers ----------
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** 0 → 1 between a..b, holds, 1 → 0 between c..d. */
const win = (t: number, a: number, b: number, c: number, d: number) => smooth(a, b, t) * (1 - smooth(c, d, t));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- camera path ----------
type Key = { t: number; p: [number, number, number]; l: [number, number, number] };
const CAMERA: Key[] = [
  { t: 0, p: [0, 0.4, 31], l: [0, 0, 0] },
  { t: 5, p: [0.5, 0.3, 16], l: [0, 0, 0] },
  { t: 8, p: [2.8, 1.8, 17], l: [0, 0, 0] },
  { t: 10.5, p: [1.2, 0.9, 12.5], l: [0, 0.3, 0] },
  { t: 13, p: [0, 0.55, 9.4], l: [0, 0.35, 0] },
  { t: 15.2, p: [-1.4, 0.7, 9.0], l: [0, 0.4, 0.4] },
  { t: 17.6, p: [1.3, 1.0, 7.4], l: [0, 0.7, 1.4] },
  { t: 20, p: [0.6, 4.6, 10.5], l: [0, 6.5, 0] },
  { t: 22.6, p: [0, 17.6, 11.6], l: [0, 14, 0] },
  { t: 25, p: [3.6, 16.6, 9.4], l: [0, 14, 0] },
  { t: 27.6, p: [-7.2, 4.2, 10.4], l: [0, 0.2, 0] },
  { t: 30, p: [0.2, 3.2, 12.6], l: [0, 0.2, 0] },
  // Identity: the target drifts left so the stack settles on the right of
  // frame, leaving the left half clear for the name and actions.
  { t: 32.2, p: [5.4, 3.4, 11.6], l: [-2.2, 0.3, 0] },
  { t: 35, p: [1.4, 4.6, 22], l: [-5.2, 0.6, 0] },
];

const _v = new THREE.Vector3();
/** Hermite spline through keyframes with velocity-continuous tangents. */
function sampleCamera(t: number, out: THREE.Vector3, which: "p" | "l") {
  const k = CAMERA;
  if (t <= k[0].t) return out.set(...k[0][which]);
  if (t >= k[k.length - 1].t) return out.set(...k[k.length - 1][which]);
  let i = 0;
  while (k[i + 1].t < t) i++;
  const a = k[i], b = k[i + 1];
  const dt = b.t - a.t;
  const u = (t - a.t) / dt;
  const tangent = (j: number, axis: number) => {
    if (j <= 0 || j >= k.length - 1) return 0;
    return (k[j + 1][which][axis] - k[j - 1][which][axis]) / (k[j + 1].t - k[j - 1].t);
  };
  const u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  const c = [0, 1, 2].map(
    (ax) => h00 * a[which][ax] + h10 * dt * tangent(i, ax) + h01 * b[which][ax] + h11 * dt * tangent(i + 1, ax),
  );
  return out.set(c[0], c[1], c[2]);
}

// ---------- shaders ----------
const particleVert = /* glsl */ `
  attribute vec3 aNet;
  attribute vec3 aArch;
  attribute vec2 aSeed;
  uniform float uMixNet;
  uniform float uMixArch;
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  varying float vAlpha;
  varying float vNet;
  varying float vArch;
  void main() {
    float s = aSeed.x;
    float mN = smoothstep(s * 0.45, s * 0.45 + 0.55, uMixNet);
    float mA = smoothstep(s * 0.45, s * 0.45 + 0.55, uMixArch);
    vec3 p = mix(position, aNet, mN);
    p = mix(p, aArch, mA);
    float chaos = 1.0 - mN;
    p += vec3(sin(uTime * 0.35 + s * 40.0), cos(uTime * 0.28 + s * 31.0), sin(uTime * 0.22 + s * 17.0)) * (0.45 * chaos + 0.03);
    p.y += sin(mN * 3.14159) * (s - 0.5) * 2.4 * (1.0 - mA);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float depth = -mv.z;
    gl_PointSize = uSize * aSeed.y * (1.0 + mN * 0.35) * uPixelRatio * (14.0 / max(depth, 0.5));
    vAlpha = smoothstep(70.0, 10.0, depth) * smoothstep(0.4, 2.5, depth);
    vNet = mN;
    vArch = mA;
  }
`;

const particleFrag = /* glsl */ `
  uniform float uOpacity;
  varying float vAlpha;
  varying float vNet;
  varying float vArch;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float disk = smoothstep(0.5, 0.0, d);
    disk *= disk;
    vec3 grey = vec3(0.61, 0.66, 0.74);
    vec3 blue = vec3(0.086, 0.545, 1.0);
    vec3 cyan = vec3(0.0, 0.83, 1.0);
    vec3 col = mix(mix(grey, blue, vNet), cyan, vArch * 0.7);
    gl_FragColor = vec4(col, disk * vAlpha * uOpacity);
  }
`;

const lineVert = /* glsl */ `
  attribute float aOrder;
  varying float vOrder;
  varying float vDepth;
  void main() {
    vOrder = aOrder;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const lineFrag = /* glsl */ `
  uniform float uReveal;
  uniform float uOpacity;
  uniform vec3 uColor;
  varying float vOrder;
  varying float vDepth;
  void main() {
    float a = smoothstep(vOrder, vOrder + 0.12, uReveal);
    gl_FragColor = vec4(uColor, a * uOpacity * smoothstep(60.0, 6.0, vDepth));
  }
`;

/** Points that travel along straight or quadratic paths: a, control, b. */
const pulseVert = /* glsl */ `
  attribute vec3 aA;
  attribute vec3 aC;
  attribute vec3 aB;
  attribute vec2 aPhase;
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  varying float vFade;
  void main() {
    float u = fract(uTime * aPhase.y + aPhase.x);
    vec3 p = mix(mix(aA, aC, u), mix(aC, aB, u), u);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uPixelRatio * (14.0 / max(-mv.z, 0.5));
    vFade = sin(u * 3.14159);
  }
`;
const pulseFrag = /* glsl */ `
  uniform float uOpacity;
  uniform vec3 uColor;
  varying float vFade;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(uColor, a * a * vFade * uOpacity);
  }
`;

const revealFrag = /* glsl */ `
  uniform sampler2D map;
  uniform float uOpacity;
  uniform float uReveal;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(map, vUv);
    float edge = 1.0 - uReveal;
    float shown = smoothstep(edge - 0.015, edge + 0.015, vUv.y);
    float scan = smoothstep(0.05, 0.0, abs(vUv.y - edge)) * step(0.001, uReveal) * (1.0 - step(0.999, uReveal));
    vec3 col = c.rgb + vec3(0.0, 0.83, 1.0) * scan * 0.8;
    gl_FragColor = vec4(col, (c.a * shown + scan * 0.4) * uOpacity);
    #include <colorspace_fragment>
  }
`;
const uvVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const skyFrag = /* glsl */ `
  varying vec3 vDir;
  uniform float uLift;
  void main() {
    float h = normalize(vDir).y;
    vec3 top = vec3(0.012, 0.02, 0.031);
    vec3 horizon = vec3(0.03, 0.065, 0.12);
    vec3 col = mix(horizon, top, smoothstep(-0.15, 0.55, h));
    col += vec3(0.0, 0.05, 0.11) * uLift * smoothstep(0.4, -0.1, abs(h));
    gl_FragColor = vec4(col, 1.0);
  }
`;
const skyVert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
  }
`;

// ---------- engine ----------
type Fadeable = { material: THREE.Material & { opacity: number }; base: number };

export class FilmEngine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(48, 1, 0.1, 200);
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private quality: Quality;
  private reducedMotion: boolean;
  private pixelRatio = 1;
  private particleTotal = 0;
  private width = 1;
  private height = 1;
  private fonts!: tex.Fonts;
  private texScale = 1;
  private disposed = false;
  private opts: EngineOptions;

  // governor
  private frameEma = 16;
  private slowFor = 0;
  private lastFrame = 0;

  // set pieces
  private particles!: THREE.Points;
  private particleMat!: THREE.ShaderMaterial;
  private docs!: THREE.InstancedMesh;
  private docData: { pos: THREE.Vector3; rot: THREE.Euler; hub: number; seed: number }[] = [];
  private hubs: THREE.Vector3[] = [];
  private netLines!: THREE.LineSegments;
  private netPulses!: THREE.Points;
  private hubGlows: THREE.Sprite[] = [];
  private hubLabels: THREE.Sprite[] = [];
  private crm: { mesh: THREE.Group; home: THREE.Vector3; from: THREE.Vector3; delay: number; fades: Fadeable[] }[] = [];
  private code: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; home: THREE.Vector3; delay: number; frame: Fadeable }[] = [];
  private blocks: { group: THREE.Group; home: THREE.Vector3; fades: Fadeable[] }[] = [];
  private bits!: THREE.InstancedMesh;
  private bitData: { from: THREE.Vector3; to: THREE.Vector3; delay: number }[] = [];
  private cloud!: THREE.Group;
  private cloudNodes: { group: THREE.Group; home: THREE.Vector3; layerY: number; fades: Fadeable[] }[] = [];
  private cloudHub: Fadeable[] = [];
  private cloudArcs!: THREE.LineSegments;
  private cloudPulses!: THREE.Points;
  private grid!: THREE.Mesh;
  private arch: { group: THREE.Group; y: number; fades: Fadeable[] }[] = [];
  private archPulses!: THREE.Points;
  private sky!: THREE.Mesh;

  private constructor(private canvas: HTMLCanvasElement, opts: EngineOptions) {
    this.opts = opts;
    this.quality = opts.quality;
    this.reducedMotion = opts.reducedMotion;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: this.quality !== "low",
      alpha: false,
      powerPreference: this.quality === "high" ? "high-performance" : "default",
      stencil: false,
    });
    this.renderer.setClearColor(0x030508, 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.texScale = this.quality === "low" ? 0.6 : this.quality === "medium" ? 0.85 : 1;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.quality === "high" ? 2 : this.quality === "medium" ? 1.5 : 1);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.scene.fog = new THREE.FogExp2(0x030508, 0.028);
    canvas.addEventListener("webglcontextlost", this.onLost, false);
  }

  private onLost = (e: Event) => {
    e.preventDefault();
    this.opts.onContextLost?.();
  };

  /** Async because canvas text needs the web fonts to be ready. */
  static async create(canvas: HTMLCanvasElement, opts: EngineOptions) {
    const engine = new FilmEngine(canvas, opts);
    try {
      await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);
      const f = tex.readFonts();
      await Promise.race([
        Promise.all([document.fonts.load(`600 20px ${f.display}`), document.fonts.load(`500 16px ${f.mono}`)]),
        new Promise((r) => setTimeout(r, 1500)),
      ]);
    } catch {
      /* fall back to system fonts in textures */
    }
    engine.fonts = tex.readFonts();
    engine.build();
    return engine;
  }

  // ---------------------------------------------------------------- build
  private build() {
    const r = rng(7);
    const glow = tex.glowTexture();

    // Sky dome for depth behind everything.
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(90, 32, 16),
      new THREE.ShaderMaterial({
        vertexShader: skyVert,
        fragmentShader: skyFrag,
        uniforms: { uLift: { value: 0 } },
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    );
    this.sky.renderOrder = -10;
    this.scene.add(this.sky);

    // Network hubs (chapter 2): squashed sphere around the origin.
    const hubCount = 12;
    for (let i = 0; i < hubCount; i++) {
      const a = (i / hubCount) * Math.PI * 2 + r() * 0.4;
      const rad = 4.2 + r() * 3.2;
      this.hubs.push(new THREE.Vector3(Math.cos(a) * rad, (r() - 0.5) * 4.6, Math.sin(a) * rad * 0.55 - 1));
    }
    this.hubs.push(new THREE.Vector3(0, 0.2, 0)); // central hub
    const edges: [number, number][] = [];
    for (let i = 0; i < hubCount; i++) {
      edges.push([i, (i + 1) % hubCount]);
      edges.push([i, hubCount]);
      if (i % 3 === 0) edges.push([i, (i + 4) % hubCount]);
    }

    // ---- particles: chaos → network → architecture
    const N = this.quality === "high" ? 16000 : this.quality === "medium" ? 9000 : 4200;
    this.particleTotal = N;
    const chaos = new Float32Array(N * 3);
    const net = new Float32Array(N * 3);
    const archP = new Float32Array(N * 3);
    const seed = new Float32Array(N * 2);
    const layerY = (i: number) => 3.5 - i * 1.0;
    for (let i = 0; i < N; i++) {
      chaos[i * 3] = (r() - 0.5) * 40;
      chaos[i * 3 + 1] = (r() - 0.5) * 22;
      chaos[i * 3 + 2] = -42 + r() * 74;
      if (r() < 0.42) {
        const h = this.hubs[Math.floor(r() * this.hubs.length)];
        const g = () => (r() + r() + r() - 1.5) * 0.55;
        net[i * 3] = h.x + g();
        net[i * 3 + 1] = h.y + g();
        net[i * 3 + 2] = h.z + g();
      } else {
        const [a, b] = edges[Math.floor(r() * edges.length)];
        const u = r();
        const j = 0.05;
        net[i * 3] = lerp(this.hubs[a].x, this.hubs[b].x, u) + (r() - 0.5) * j;
        net[i * 3 + 1] = lerp(this.hubs[a].y, this.hubs[b].y, u) + (r() - 0.5) * j;
        net[i * 3 + 2] = lerp(this.hubs[a].z, this.hubs[b].z, u) + (r() - 0.5) * j;
      }
      const L = Math.floor(r() * 8);
      const W = 6.4, D = 2.8;
      if (r() < 0.55) {
        // slab perimeter
        const per = r() * 2 * (W + D);
        let x = 0, z = 0;
        if (per < W) { x = per - W / 2; z = -D / 2; }
        else if (per < W + D) { x = W / 2; z = per - W - D / 2; }
        else if (per < 2 * W + D) { x = W / 2 - (per - W - D); z = D / 2; }
        else { x = -W / 2; z = D / 2 - (per - 2 * W - D); }
        archP[i * 3] = x;
        archP[i * 3 + 2] = z;
      } else {
        archP[i * 3] = Math.round((r() - 0.5) * W * 4) / 4;
        archP[i * 3 + 2] = Math.round((r() - 0.5) * D * 4) / 4;
      }
      archP[i * 3 + 1] = layerY(L) + 0.07;
      seed[i * 2] = r();
      seed[i * 2 + 1] = 0.6 + r() * r() * 1.8;
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute("position", new THREE.BufferAttribute(chaos, 3));
    pg.setAttribute("aNet", new THREE.BufferAttribute(net, 3));
    pg.setAttribute("aArch", new THREE.BufferAttribute(archP, 3));
    pg.setAttribute("aSeed", new THREE.BufferAttribute(seed, 2));
    pg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 60);
    this.particleMat = new THREE.ShaderMaterial({
      vertexShader: particleVert,
      fragmentShader: particleFrag,
      uniforms: {
        uMixNet: { value: 0 },
        uMixArch: { value: 0 },
        uTime: { value: 0 },
        uSize: { value: this.quality === "low" ? 4.2 : 3.4 },
        uPixelRatio: { value: this.pixelRatio },
        uOpacity: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.particles = new THREE.Points(pg, this.particleMat);
    this.scene.add(this.particles);

    // ---- floating documents (chapter 1)
    const docCount = this.quality === "low" ? 28 : this.quality === "medium" ? 46 : 64;
    const docTex = [0, 1, 2].map((v) => tex.documentTexture(this.fonts, this.texScale * 0.9, v));
    const docMat = new THREE.MeshBasicMaterial({
      map: docTex[0],
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      opacity: 0.9,
    });
    // Three textures, one instanced mesh each would triple draw calls; instead
    // use one texture atlas-free variant for most and vary via colour.
    this.docs = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 1.12), docMat, docCount);
    this.docs.frustumCulled = false;
    docTex.slice(1).forEach((t) => t.dispose());
    for (let i = 0; i < docCount; i++) {
      this.docData.push({
        pos: new THREE.Vector3((r() - 0.5) * 22, (r() - 0.5) * 11, -18 + r() * 40),
        rot: new THREE.Euler((r() - 0.5) * 1.2, (r() - 0.5) * 1.6, (r() - 0.5) * 0.8),
        hub: Math.floor(r() * hubCount),
        seed: r(),
      });
      const tint = 0.6 + r() * 0.4;
      this.docs.setColorAt(i, new THREE.Color(tint, tint, tint + 0.05));
    }
    this.scene.add(this.docs);

    // ---- network lines + pulses (chapter 2)
    {
      const pos: number[] = [];
      const order: number[] = [];
      edges.forEach(([a, b], i) => {
        const o = (i / edges.length) * 0.85;
        pos.push(this.hubs[a].x, this.hubs[a].y, this.hubs[a].z, this.hubs[b].x, this.hubs[b].y, this.hubs[b].z);
        order.push(o, o + 0.05);
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("aOrder", new THREE.Float32BufferAttribute(order, 1));
      this.netLines = new THREE.LineSegments(
        g,
        new THREE.ShaderMaterial({
          vertexShader: lineVert,
          fragmentShader: lineFrag,
          uniforms: { uReveal: { value: 0 }, uOpacity: { value: 0 }, uColor: { value: new THREE.Color(0x168bff) } },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      this.scene.add(this.netLines);
      this.netPulses = this.makePulses(
        edges.flatMap(([a, b]) => {
          const mid = this.hubs[a].clone().add(this.hubs[b]).multiplyScalar(0.5);
          return [0, 1].map((k) => ({ a: k ? this.hubs[b] : this.hubs[a], c: mid, b: k ? this.hubs[a] : this.hubs[b] }));
        }),
        0x00d4ff,
        2.6,
      );
      this.scene.add(this.netPulses);
      const systems = ["Sales", "Service", "Finance", "ERP", "Email", "Web", "Marketing", "Support", "Billing", "Portal", "Analytics", "Partners"];
      this.hubs.forEach((h, i) => {
        const s = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: glow, color: i === hubCount ? 0x00d4ff : 0x168bff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }),
        );
        s.position.copy(h);
        s.scale.setScalar(i === hubCount ? 2.6 : 1.4);
        this.hubGlows.push(s);
        this.scene.add(s);
        if (i < hubCount) {
          const l = this.makeLabel(systems[i], 0.32, { size: 26, color: "#9CA9BC", weight: 500, mono: true });
          l.position.copy(h).add(new THREE.Vector3(0, 0.55, 0));
          this.hubLabels.push(l);
          this.scene.add(l);
        }
      });
    }

    // ---- CRM interface (chapter 3)
    const crmDefs: { t: THREE.Texture; w: number; h: number; p: [number, number, number]; ry?: number; rx?: number; d: number }[] = [
      { t: tex.pipelineTexture(this.fonts, this.texScale), w: 4.3, h: 2.6, p: [0, 0.35, 0], d: 0 },
      { t: tex.accountTexture(this.fonts, this.texScale), w: 2.3, h: 2.82, p: [-3.75, 0.45, -0.95], ry: 0.38, d: 0.35 },
      { t: tex.dashboardTexture(this.fonts, this.texScale), w: 2.3, h: 2.82, p: [3.75, 0.45, -0.95], ry: -0.38, d: 0.5 },
      { t: tex.bpfTexture(this.fonts, this.texScale), w: 4.5, h: 0.53, p: [0, -1.4, 0.45], rx: -0.18, d: 0.7 },
      { t: tex.erdTexture(this.fonts, this.texScale), w: 3.3, h: 1.47, p: [0, 2.5, -1.5], rx: 0.12, d: 0.9 },
    ];
    crmDefs.forEach((d, i) => {
      const group = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ map: d.t, transparent: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide, toneMapped: false });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h), mat);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0x168bff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      halo.scale.set(d.w * 1.7, d.h * 1.9, 1);
      halo.position.z = -0.08;
      group.add(halo, mesh);
      group.rotation.set(d.rx ?? 0, d.ry ?? 0, 0);
      const home = new THREE.Vector3(...d.p);
      const from = this.hubs[i * 2 % hubCount].clone().multiplyScalar(0.8);
      this.crm.push({ mesh: group, home, from, delay: d.d, fades: [{ material: mat, base: 0.97 }, { material: halo.material, base: 0.16 }] });
      this.scene.add(group);
    });

    // ---- code panels (chapter 4)
    const codeDefs = [
      { t: tex.pluginCodeTexture(this.fonts, this.texScale), p: [-2.55, 0.75, 2.0], ry: 0.32, d: 0 },
      { t: tex.jsCodeTexture(this.fonts, this.texScale), p: [0.15, 1.35, 1.25], ry: 0, d: 0.45 },
      { t: tex.ruleCodeTexture(this.fonts, this.texScale), p: [2.75, 0.45, 2.2], ry: -0.32, d: 0.9 },
    ];
    codeDefs.forEach((d) => {
      const mat = new THREE.ShaderMaterial({
        vertexShader: uvVert,
        fragmentShader: revealFrag,
        uniforms: { map: { value: d.t }, uOpacity: { value: 0 }, uReveal: { value: 0 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.45, 1.8), mat);
      mesh.rotation.y = d.ry;
      const frameMat = new THREE.LineBasicMaterial({ color: 0x168bff, transparent: true, opacity: 0, depthWrite: false });
      const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(2.47, 1.82)), frameMat);
      mesh.add(frame);
      this.code.push({ mesh, mat, home: new THREE.Vector3(...(d.p as [number, number, number])), delay: d.d, frame: { material: frameMat, base: 0.55 } });
      this.scene.add(mesh);
    });

    // ---- software components assembled from code (chapter 4, second half)
    const blockDefs = [
      { name: "C# Plugin", p: [-2.4, 0.6, 1.6] },
      { name: "Workflow", p: [0, 0.6, 1.2] },
      { name: "Business Rule", p: [2.4, 0.6, 1.6] },
    ];
    const cube = 0.24;
    const bitsPer = this.quality === "low" ? 8 : 27;
    this.bits = new THREE.InstancedMesh(
      new THREE.BoxGeometry(cube * 0.86, cube * 0.86, cube * 0.86),
      new THREE.MeshBasicMaterial({ color: 0x168bff, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }),
      bitsPer * blockDefs.length,
    );
    this.bits.frustumCulled = false;
    const side = bitsPer === 27 ? 3 : 2;
    blockDefs.forEach((b, bi) => {
      const group = new THREE.Group();
      const home = new THREE.Vector3(...(b.p as [number, number, number]));
      const box = new THREE.BoxGeometry(1.25, 0.95, 0.95);
      const fillMat = new THREE.MeshBasicMaterial({ color: 0x0c2a4d, transparent: true, opacity: 0, depthWrite: false });
      const edgeMat = new THREE.LineBasicMaterial({ color: 0x00d4ff, transparent: true, opacity: 0, depthWrite: false });
      group.add(new THREE.Mesh(box, fillMat), new THREE.LineSegments(new THREE.EdgesGeometry(box), edgeMat));
      const label = this.makeLabel(b.name, 0.3, { pill: true, size: 24 });
      label.position.y = 0.85;
      group.add(label);
      group.position.copy(home);
      this.blocks.push({ group, home, fades: [{ material: fillMat, base: 0.5 }, { material: edgeMat, base: 0.9 }, { material: label.material, base: 1 }] });
      this.scene.add(group);
      const src = this.code[bi].home;
      for (let k = 0; k < bitsPer; k++) {
        const ix = k % side, iy = Math.floor(k / side) % side, iz = Math.floor(k / (side * side));
        const off = (side - 1) / 2;
        this.bitData.push({
          from: src.clone().add(new THREE.Vector3((r() - 0.5) * 2.2, (r() - 0.5) * 1.6, 0)),
          to: home.clone().add(new THREE.Vector3((ix - off) * cube * 1.25, (iy - off) * cube * 1.25, (iz - off) * cube * 1.25)),
          delay: r() * 0.5,
        });
      }
    });
    this.scene.add(this.bits);

    // ---- cloud integration (chapter 5), centred at y = 14
    this.cloud = new THREE.Group();
    this.cloud.position.y = 14;
    this.scene.add(this.cloud);
    {
      const hubMat = new THREE.MeshBasicMaterial({ color: 0x0f3f75, transparent: true, opacity: 0, depthWrite: false });
      const hubEdge = new THREE.LineBasicMaterial({ color: 0x00d4ff, transparent: true, opacity: 0 });
      const hubGeo = new THREE.CylinderGeometry(1.1, 1.1, 0.18, 6);
      const hub = new THREE.Mesh(hubGeo, hubMat);
      hub.add(new THREE.LineSegments(new THREE.EdgesGeometry(hubGeo), hubEdge));
      const hubLabel = this.makeLabel("Dataverse", 0.42, { pill: true, size: 26 });
      hubLabel.position.y = 0.75;
      const hubGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0x00d4ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      hubGlow.scale.setScalar(4.2);
      this.cloud.add(hub, hubLabel, hubGlow);
      this.cloudHub = [
        { material: hubMat, base: 0.75 },
        { material: hubEdge, base: 1 },
        { material: hubLabel.material, base: 1 },
        { material: hubGlow.material, base: 0.35 },
      ];
      const names = ["Azure Functions", "Power Automate", "REST APIs", "Azure Service Bus", "External Apps", "SQL Server"];
      // which architecture layer each lands in when everything combines
      const lands = [6, 6, 5, 6, 7, 7];
      const arcs: { a: THREE.Vector3; c: THREE.Vector3; b: THREE.Vector3 }[] = [];
      const arcPos: number[] = [];
      const arcOrder: number[] = [];
      names.forEach((n, i) => {
        const a = (i / names.length) * Math.PI * 2 + Math.PI / 6;
        const home = new THREE.Vector3(Math.cos(a) * 4.3, 0, Math.sin(a) * 2.9);
        const g = new THREE.Group();
        const geo = new THREE.CylinderGeometry(0.55, 0.55, 0.12, 6);
        const fill = new THREE.MeshBasicMaterial({ color: 0x0b2240, transparent: true, opacity: 0, depthWrite: false });
        const edge = new THREE.LineBasicMaterial({ color: 0x168bff, transparent: true, opacity: 0 });
        g.add(new THREE.Mesh(geo, fill), new THREE.LineSegments(new THREE.EdgesGeometry(geo), edge));
        const label = this.makeLabel(n, 0.3, { size: 24 });
        label.position.y = 0.5;
        g.add(label);
        g.position.copy(home);
        this.cloud.add(g);
        this.cloudNodes.push({ group: g, home, layerY: 3.5 - lands[i] * 1.0 - 14, fades: [{ material: fill, base: 0.8 }, { material: edge, base: 1 }, { material: label.material, base: 1 }] });
        const ctrl = home.clone().multiplyScalar(0.5).add(new THREE.Vector3(0, 1.3, 0));
        const steps = 24;
        for (let s = 0; s < steps; s++) {
          const q = (u: number) => new THREE.Vector3(0, 0, 0).multiplyScalar((1 - u) * (1 - u)).add(ctrl.clone().multiplyScalar(2 * (1 - u) * u)).add(home.clone().multiplyScalar(u * u));
          const p0 = q(s / steps), p1 = q((s + 1) / steps);
          arcPos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
          const o = i / names.length * 0.6 + (s / steps) * 0.35;
          arcOrder.push(o, o);
        }
        arcs.push({ a: new THREE.Vector3(), c: ctrl, b: home }, { a: home, c: ctrl, b: new THREE.Vector3() });
      });
      const ag = new THREE.BufferGeometry();
      ag.setAttribute("position", new THREE.Float32BufferAttribute(arcPos, 3));
      ag.setAttribute("aOrder", new THREE.Float32BufferAttribute(arcOrder, 1));
      this.cloudArcs = new THREE.LineSegments(
        ag,
        new THREE.ShaderMaterial({
          vertexShader: lineVert,
          fragmentShader: lineFrag,
          uniforms: { uReveal: { value: 0 }, uOpacity: { value: 0 }, uColor: { value: new THREE.Color(0x168bff) } },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      this.cloud.add(this.cloudArcs);
      this.cloudPulses = this.makePulses([...arcs, ...arcs], 0x00d4ff, 3.2);
      this.cloud.add(this.cloudPulses);
      // grid floor
      this.grid = new THREE.Mesh(
        new THREE.PlaneGeometry(40, 40),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: { uOpacity: { value: 0 } },
          vertexShader: uvVert,
          fragmentShader: /* glsl */ `
            uniform float uOpacity;
            varying vec2 vUv;
            void main() {
              vec2 g = abs(fract(vUv * 40.0 - 0.5) - 0.5) / fwidth(vUv * 40.0);
              float line = 1.0 - min(min(g.x, g.y), 1.0);
              float fade = smoothstep(0.5, 0.05, distance(vUv, vec2(0.5)));
              gl_FragColor = vec4(0.09, 0.55, 1.0, line * fade * 0.35 * uOpacity);
            }`,
        }),
      );
      this.grid.rotation.x = -Math.PI / 2;
      this.grid.position.y = -0.6;
      this.cloud.add(this.grid);
    }

    // ---- architecture stack (chapter 6)
    ARCH_LAYERS.forEach((name, i) => {
      const y = layerY(i);
      const group = new THREE.Group();
      const geo = new THREE.BoxGeometry(6.4, 0.1, 2.8);
      const core = i === 1 || i === 2;
      const fill = new THREE.MeshBasicMaterial({ color: core ? 0x0f4a8a : 0x0a1e38, transparent: true, opacity: 0, depthWrite: false });
      const edge = new THREE.LineBasicMaterial({ color: core ? 0x00d4ff : 0x168bff, transparent: true, opacity: 0 });
      group.add(new THREE.Mesh(geo, fill), new THREE.LineSegments(new THREE.EdgesGeometry(geo), edge));
      const label = this.makeLabel(`${String(i + 1).padStart(2, "0")}  ${name}`, 0.3, { size: 24, weight: 600 });
      label.position.set(-3.2 - (label.scale.x / 2) - 0.25, 0.05, 1.4);
      group.add(label);
      group.position.y = y;
      this.arch.push({ group, y, fades: [{ material: fill, base: core ? 0.55 : 0.4 }, { material: edge, base: 0.85 }, { material: label.material, base: 1 }] });
      this.scene.add(group);
    });
    {
      const cols = this.quality === "low" ? 10 : 22;
      const paths: { a: THREE.Vector3; c: THREE.Vector3; b: THREE.Vector3 }[] = [];
      for (let k = 0; k < cols; k++) {
        const x = -2.8 + (k / (cols - 1)) * 5.6;
        const z = (r() - 0.5) * 2.2;
        const from = Math.floor(r() * 7);
        const to = from + 1;
        const down = r() < 0.6;
        const A = new THREE.Vector3(x, layerY(down ? from : to), z);
        const B = new THREE.Vector3(x, layerY(down ? to : from), z);
        paths.push({ a: A, c: A.clone().lerp(B, 0.5), b: B });
      }
      this.archPulses = this.makePulses(paths, 0x00d4ff, 3.4, 0.7);
      this.scene.add(this.archPulses);
    }
  }

  private makeLabel(text: string, height: number, opts: Parameters<typeof tex.labelTexture>[3]) {
    const { texture, aspect } = tex.labelTexture(text, this.fonts, Math.max(1, this.texScale * 1.6), opts);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, opacity: 0, toneMapped: false }));
    s.scale.set(height * aspect, height, 1);
    return s;
  }

  private makePulses(paths: { a: THREE.Vector3; c: THREE.Vector3; b: THREE.Vector3 }[], color: number, size: number, speed = 0.45) {
    const n = paths.length;
    const A = new Float32Array(n * 3), Cc = new Float32Array(n * 3), B = new Float32Array(n * 3), P = new Float32Array(n * 2);
    const r = rng(n * 13);
    paths.forEach((p, i) => {
      p.a.toArray(A, i * 3);
      p.c.toArray(Cc, i * 3);
      p.b.toArray(B, i * 3);
      P[i * 2] = r();
      P[i * 2 + 1] = speed * (0.7 + r() * 0.6);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(A.slice(), 3));
    g.setAttribute("aA", new THREE.BufferAttribute(A, 3));
    g.setAttribute("aC", new THREE.BufferAttribute(Cc, 3));
    g.setAttribute("aB", new THREE.BufferAttribute(B, 3));
    g.setAttribute("aPhase", new THREE.BufferAttribute(P, 2));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 40);
    return new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        vertexShader: pulseVert,
        fragmentShader: pulseFrag,
        uniforms: {
          uTime: { value: 0 },
          uSize: { value: size },
          uPixelRatio: { value: this.pixelRatio },
          uOpacity: { value: 0 },
          uColor: { value: new THREE.Color(color) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
  }

  // --------------------------------------------------------------- sizing
  resize(width: number, height: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    // Portrait screens: widen the lens so the set pieces still fit.
    this.camera.fov = this.camera.aspect < 0.8 ? 68 : this.camera.aspect < 1.2 ? 58 : 48;
    this.camera.updateProjectionMatrix();
    this.setupComposer();
  }

  private setupComposer() {
    if (this.quality !== "high") {
      this.composer?.dispose();
      this.composer = null;
      this.bloom = null;
      return;
    }
    if (!this.composer) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(this.width / 2, this.height / 2), 0.55, 0.55, 0.18);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
    }
    this.composer.setPixelRatio(this.pixelRatio);
    this.composer.setSize(this.width, this.height);
  }

  private fade(list: Fadeable[], o: number) {
    for (const f of list) {
      f.material.opacity = f.base * o;
      f.material.visible = o > 0.004;
    }
  }

  // --------------------------------------------------------------- render
  private _m = new THREE.Matrix4();
  private _q = new THREE.Quaternion();
  private _s = new THREE.Vector3();
  private _p = new THREE.Vector3();
  private _look = new THREE.Vector3();

  render(t: number) {
    if (this.disposed) return;
    const now = performance.now();
    if (this.lastFrame) this.governor(now - this.lastFrame);
    this.lastFrame = now;

    const rm = this.reducedMotion ? 0 : 1;

    // camera
    sampleCamera(t, this.camera.position, "p");
    sampleCamera(t, this._look, "l");
    this.camera.position.x += Math.sin(t * 0.41) * 0.12 * rm;
    this.camera.position.y += Math.sin(t * 0.33 + 1.3) * 0.08 * rm;
    this.camera.lookAt(this._look);
    (this.sky.material as THREE.ShaderMaterial).uniforms.uLift.value = 0.6 + 0.4 * win(t, 19, 22, 25, 27);

    // particles
    const u = this.particleMat.uniforms;
    u.uTime.value = t;
    u.uMixNet.value = smooth(4.6, 9.4, t);
    u.uMixArch.value = smooth(24.6, 28.4, t);
    u.uOpacity.value = lerp(1, 0.28, win(t, 10, 12, 25, 27.5)) * lerp(1, 0.45, smooth(31, 34, t));

    // documents: drift, then fold into the hubs
    const collapse = smooth(4.8, 8.2, t);
    const docVis = 1 - smooth(7.4, 8.6, t);
    this.docs.visible = docVis > 0.01;
    if (this.docs.visible) {
      (this.docs.material as THREE.MeshBasicMaterial).opacity = 0.85 * docVis * smooth(0, 1.2, t + 0.6);
      this.docData.forEach((d, i) => {
        const k = clamp01(collapse * 1.4 - d.seed * 0.4);
        this._p.set(
          d.pos.x + Math.sin(t * 0.3 + d.seed * 9) * 0.6,
          d.pos.y + Math.cos(t * 0.25 + d.seed * 7) * 0.4,
          d.pos.z + Math.sin(t * 0.2 + d.seed * 5) * 0.5,
        ).lerp(this.hubs[d.hub], k * k);
        this._q.setFromEuler(new THREE.Euler(d.rot.x + t * 0.08 * (d.seed - 0.5), d.rot.y + t * 0.1, d.rot.z));
        const sc = (1 - k) * 0.95 + 0.05;
        this._s.set(sc, sc, sc);
        this._m.compose(this._p, this._q, this._s);
        this.docs.setMatrixAt(i, this._m);
      });
      this.docs.instanceMatrix.needsUpdate = true;
    }

    // network
    const netOn = win(t, 5.2, 7.5, 11, 13.5) + 0.35 * win(t, 11, 13.5, 24, 26);
    const nl = this.netLines.material as THREE.ShaderMaterial;
    nl.uniforms.uReveal.value = smooth(5.4, 9.2, t) * 1.2;
    nl.uniforms.uOpacity.value = netOn * 0.85;
    this.netLines.visible = netOn > 0.004;
    const np = this.netPulses.material as THREE.ShaderMaterial;
    np.uniforms.uTime.value = t;
    np.uniforms.uOpacity.value = win(t, 7, 9, 11.5, 13.5);
    this.netPulses.visible = np.uniforms.uOpacity.value > 0.004;
    const hubOn = win(t, 6, 8.5, 11.5, 14);
    this.hubGlows.forEach((g, i) => {
      g.material.opacity = hubOn * (0.55 + 0.25 * Math.sin(t * 2 + i));
      g.visible = hubOn > 0.004;
    });
    this.hubLabels.forEach((l, i) => {
      l.material.opacity = win(t, 7.2 + i * 0.08, 8.6 + i * 0.08, 10.6, 11.8) * 0.9;
      l.visible = l.material.opacity > 0.004;
    });

    // CRM interface
    this.crm.forEach((c) => {
      const inn = smooth(10 + c.delay, 12 + c.delay, t);
      const out = smooth(15, 17.4, t);
      const gone = 1 - smooth(18.6, 20, t);
      const vis = inn * gone;
      c.mesh.visible = vis > 0.004;
      if (!c.mesh.visible) return;
      c.mesh.position.copy(c.from).lerp(c.home, inn).add(this._p.set(0, 0, -2.6 * out));
      const sc = lerp(0.6, 1, inn);
      c.mesh.scale.setScalar(sc);
      this.fade(c.fades, vis * lerp(1, 0.22, out));
    });

    // code panels
    this.code.forEach((c) => {
      const inn = smooth(15 + c.delay, 16.2 + c.delay, t);
      const out = smooth(18.2, 19.4, t);
      const vis = inn * (1 - out);
      c.mesh.visible = vis > 0.004;
      if (!c.mesh.visible) return;
      c.mat.uniforms.uOpacity.value = vis;
      c.mat.uniforms.uReveal.value = smooth(15.3 + c.delay, 17.6 + c.delay * 0.5, t);
      c.mesh.position.copy(c.home).add(this._p.set(0, (1 - inn) * -0.6, (1 - inn) * -1.2));
      this.fade([c.frame], vis);
    });

    // bits fly from the code panels into component blocks
    const bitPhase = smooth(17.6, 19.2, t);
    const bitVis = win(t, 17.6, 18, 19.6, 20.4);
    this.bits.visible = bitVis > 0.004;
    if (this.bits.visible) {
      (this.bits.material as THREE.MeshBasicMaterial).opacity = 0.85 * bitVis;
      this.bitData.forEach((b, i) => {
        const k = clamp01((bitPhase - b.delay * 0.4) / 0.6);
        const e = k * k * (3 - 2 * k);
        this._p.copy(b.from).lerp(b.to, e);
        this._p.y += Math.sin(e * Math.PI) * 0.5;
        this._q.identity();
        const sc = lerp(0.4, 1, e);
        this._s.set(sc, sc, sc);
        this._m.compose(this._p, this._q, this._s);
        this.bits.setMatrixAt(i, this._m);
      });
      this.bits.instanceMatrix.needsUpdate = true;
    }
    this.blocks.forEach((b, i) => {
      const vis = win(t, 18.6 + i * 0.15, 19.4 + i * 0.15, 20.4, 21.6);
      b.group.visible = vis > 0.004;
      if (!b.group.visible) return;
      b.group.position.copy(b.home);
      b.group.position.y += smooth(20, 21.6, t) * 3;
      b.group.rotation.y = Math.sin(t * 0.6 + i) * 0.25 * rm;
      this.fade(b.fades, vis);
    });

    // cloud integration
    const cloudIn = smooth(20.2, 22.4, t);
    const merge = smooth(24.4, 27, t);
    const cloudVis = cloudIn * (1 - smooth(26.2, 27.4, t));
    this.cloud.visible = cloudVis > 0.004;
    if (this.cloud.visible) {
      this.fade(this.cloudHub, cloudVis * (1 - merge * 0.6));
      this.cloudNodes.forEach((n, i) => {
        const k = smooth(20.4 + i * 0.18, 21.8 + i * 0.18, t);
        n.group.position.set(n.home.x, lerp(-1.2, 0, k), n.home.z);
        // combine: descend towards their architecture layer
        n.group.position.lerp(this._p.set(n.home.x * 0.6, n.layerY, n.home.z * 0.3), merge);
        n.group.scale.setScalar(lerp(0.4, 1, k) * lerp(1, 0.7, merge));
        n.group.rotation.y = t * 0.15 * rm;
        this.fade(n.fades, k * cloudVis);
      });
      const ca = this.cloudArcs.material as THREE.ShaderMaterial;
      ca.uniforms.uReveal.value = smooth(21, 23.4, t) * 1.2;
      ca.uniforms.uOpacity.value = cloudVis * (1 - merge);
      const cp = this.cloudPulses.material as THREE.ShaderMaterial;
      cp.uniforms.uTime.value = t;
      cp.uniforms.uOpacity.value = win(t, 22, 23.2, 24.6, 25.6);
      (this.grid.material as THREE.ShaderMaterial).uniforms.uOpacity.value = cloudVis;
    }

    // architecture
    const dim = lerp(1, 0.38, smooth(30.6, 33.5, t));
    this.arch.forEach((a, i) => {
      const k = smooth(24.8 + i * 0.16, 27 + i * 0.16, t);
      a.group.visible = k > 0.004;
      if (!a.group.visible) return;
      a.group.position.y = lerp(a.y * 2.6 + (i - 3.5) * 1.5, a.y, k);
      a.group.position.x = lerp((i % 2 ? 1 : -1) * 3, 0, k);
      this.fade(a.fades, k * dim);
    });
    const ap = this.archPulses.material as THREE.ShaderMaterial;
    ap.uniforms.uTime.value = t;
    ap.uniforms.uOpacity.value = smooth(27, 28.5, t) * dim;
    this.archPulses.visible = ap.uniforms.uOpacity.value > 0.004;

    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  /**
   * Frame-time governor. Steps quality down only, never up, so a struggling
   * GPU settles quickly instead of oscillating.
   */
  private governor(dt: number) {
    if (dt > 250) return; // tab switch or breakpoint
    this.frameEma = this.frameEma * 0.92 + dt * 0.08;
    const budget = this.quality === "low" ? 34 : 21;
    if (this.frameEma > budget) this.slowFor += dt;
    else this.slowFor = Math.max(0, this.slowFor - dt * 0.5);
    if (this.slowFor < 1400) return;
    this.slowFor = 0;
    this.frameEma = budget * 0.8;
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
      this.bloom = null;
    } else if (this.pixelRatio > 0.75) {
      this.pixelRatio = Math.max(0.75, this.pixelRatio - 0.25);
      this.renderer.setPixelRatio(this.pixelRatio);
      this.renderer.setSize(this.width, this.height, false);
      this.particleMat.uniforms.uPixelRatio.value = this.pixelRatio;
    } else {
      const n = this.particles.geometry.drawRange.count;
      const cur = Number.isFinite(n) ? n : this.particleTotal;
      this.particles.geometry.setDrawRange(0, Math.max(2000, Math.floor(cur * 0.7)));
    }
    this.opts.onQualityChange?.({
      pixelRatio: this.pixelRatio,
      bloom: this.composer !== null,
      particles: Math.min(this.particleTotal, this.particles.geometry.drawRange.count),
    });
  }

  /** Forget the previous frame time (after a pause) so it isn't counted as slow. */
  resetClock() {
    this.lastFrame = 0;
  }

  dispose() {
    this.disposed = true;
    this.canvas.removeEventListener("webglcontextlost", this.onLost);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      mats.forEach((mat) => {
        Object.values(mat).forEach((v) => {
          if (v instanceof THREE.Texture) v.dispose();
        });
        const sm = mat as THREE.ShaderMaterial;
        if (sm.uniforms) Object.values(sm.uniforms).forEach((uv) => uv.value instanceof THREE.Texture && uv.value.dispose());
        mat.dispose();
      });
    });
    this.composer?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
