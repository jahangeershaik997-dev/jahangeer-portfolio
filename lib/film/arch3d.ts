import * as THREE from "three";
import type { ArchLayer } from "@/lib/content";
import { labelTexture, readFonts } from "./arch-labels";

/**
 * Interactive architecture stack for section 05. Eight layers; hovering or
 * selecting one lights it and the layers it exchanges data with, and pulses
 * travel along those links. Rendering runs only while the section is on
 * screen; drag rotates (horizontal only, so vertical page scroll is never
 * captured on touch screens).
 */
export class ArchScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  private root = new THREE.Group();
  private slabs: { mesh: THREE.Mesh; fill: THREE.MeshBasicMaterial; edge: THREE.LineBasicMaterial; label: THREE.SpriteMaterial; y: number }[] = [];
  private pulses: THREE.Points;
  private pulseMat: THREE.ShaderMaterial;
  private ray = new THREE.Raycaster();
  private pointer = new THREE.Vector2(-9, -9);
  private raf = 0;
  private running = false;
  private yaw = -0.55;
  private yawTarget = -0.55;
  private dragging = false;
  private lastX = 0;
  private hovered = -1;
  private selected = -1;
  private flow: number[] = [];
  private start = performance.now();
  private reduced: boolean;
  private w = 1;
  private h = 1;

  constructor(
    private canvas: HTMLCanvasElement,
    private layers: ArchLayer[],
    private onHover: (i: number) => void,
    private onSelect: (i: number) => void,
    lowPower: boolean,
  ) {
    this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower, alpha: true, powerPreference: "default" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1 : 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene.add(this.root);
    const fonts = readFonts();
    const n = layers.length;
    layers.forEach((l, i) => {
      const y = (n / 2 - i - 0.5) * 0.62;
      const geo = new THREE.BoxGeometry(4.6, 0.07, 2.2);
      const fill = new THREE.MeshBasicMaterial({ color: 0x0b2443, transparent: true, opacity: 0.55, depthWrite: false });
      const edge = new THREE.LineBasicMaterial({ color: 0x168bff, transparent: true, opacity: 0.55 });
      const mesh = new THREE.Mesh(geo, fill);
      mesh.userData.index = i;
      mesh.position.y = y;
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edge));
      const { texture, aspect } = labelTexture(`${String(i + 1).padStart(2, "0")}  ${l.name}`, fonts, 2, { size: 26, weight: 600 });
      const label = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, opacity: 0.75 });
      const s = new THREE.Sprite(label);
      const hgt = 0.2;
      s.scale.set(hgt * aspect, hgt, 1);
      s.center.set(0, 0.5);
      s.position.set(2.5, 0.02, 1.1);
      mesh.add(s);
      this.root.add(mesh);
      this.slabs.push({ mesh, fill, edge, label, y });
    });

    // Pulses along every link, both directions.
    const idx = new Map(layers.map((l, i) => [l.id, i]));
    const A: number[] = [], B: number[] = [], P: number[] = [], L: number[] = [];
    const seen = new Set<string>();
    layers.forEach((l, i) =>
      l.links.forEach((id) => {
        const j = idx.get(id)!;
        const key = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (seen.has(key)) return;
        seen.add(key);
        for (let k = 0; k < 6; k++) {
          const x = -1.6 + Math.random() * 3.2;
          const z = -0.7 + Math.random() * 1.4;
          const down = k % 2 === 0;
          const from = down ? i : j, to = down ? j : i;
          A.push(x, this.slabs[from].y, z);
          B.push(x, this.slabs[to].y, z);
          P.push(Math.random(), 0.35 + Math.random() * 0.3);
          L.push(i, j);
        }
      }),
    );
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(A, 3));
    g.setAttribute("aB", new THREE.Float32BufferAttribute(B, 3));
    g.setAttribute("aPhase", new THREE.Float32BufferAttribute(P, 2));
    g.setAttribute("aLink", new THREE.Float32BufferAttribute(L, 2));
    this.pulseMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uFocus: { value: -1 },
        uFlow: { value: new Array(8).fill(0) },
        uPR: { value: this.renderer.getPixelRatio() },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aB;
        attribute vec2 aPhase;
        attribute vec2 aLink;
        uniform float uTime;
        uniform float uFocus;
        uniform float uFlow[8];
        uniform float uPR;
        varying float vA;
        void main() {
          float u = fract(uTime * aPhase.y + aPhase.x);
          vec3 p = mix(position, aB, u);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float on = 0.35;
          if (uFocus >= 0.0) on = (abs(aLink.x - uFocus) < 0.5 || abs(aLink.y - uFocus) < 0.5) ? 1.0 : 0.06;
          int a = int(aLink.x + 0.5); int b = int(aLink.y + 0.5);
          float flow = 0.0;
          for (int k = 0; k < 8; k++) { if (k == a) flow += uFlow[k]; if (k == b) flow += uFlow[k]; }
          if (flow > 1.5) on = 1.0;
          vA = on * sin(u * 3.14159);
          gl_PointSize = (3.0 + 3.0 * on) * uPR * (6.0 / -mv.z);
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          gl_FragColor = vec4(0.0, 0.83, 1.0, smoothstep(0.5, 0.0, d) * vA);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.pulses = new THREE.Points(g, this.pulseMat);
    this.root.add(this.pulses);

    canvas.addEventListener("pointermove", this.onMove);
    canvas.addEventListener("pointerdown", this.onDown);
    window.addEventListener("pointerup", this.onUp);
    canvas.addEventListener("pointerleave", this.onLeave);
    canvas.addEventListener("click", this.onClick);
  }

  resize(w: number, h: number) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.renderer.setSize(this.w, this.h, false);
    this.camera.aspect = this.w / this.h;
    const portrait = this.camera.aspect < 1;
    this.camera.position.set(0, portrait ? 2.4 : 2.1, portrait ? 13 : 10.5);
    this.camera.lookAt(0, -0.1, 0);
    this.camera.updateProjectionMatrix();
    this.draw();
  }

  setSelected(i: number) {
    this.selected = i;
    this.draw();
  }

  setFlow(path: number[]) {
    this.flow = path;
    this.draw();
  }

  play() {
    if (this.running) return;
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  pause() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private pick(): number {
    this.ray.setFromCamera(this.pointer, this.camera);
    const hit = this.ray.intersectObjects(this.slabs.map((s) => s.mesh), false)[0];
    return hit ? (hit.object.userData.index as number) : -1;
  }

  private onMove = (e: PointerEvent) => {
    const r = this.canvas.getBoundingClientRect();
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    if (this.dragging) {
      this.yawTarget += (e.clientX - this.lastX) * 0.006;
      this.yawTarget = Math.max(-1.3, Math.min(1.3, this.yawTarget));
      this.lastX = e.clientX;
    }
    const i = this.pick();
    if (i !== this.hovered) {
      this.hovered = i;
      this.canvas.style.cursor = i >= 0 ? "pointer" : "grab";
      this.onHover(i);
    }
    if (!this.running) this.draw();
  };
  private onDown = (e: PointerEvent) => {
    this.dragging = true;
    this.lastX = e.clientX;
  };
  private onUp = () => {
    this.dragging = false;
  };
  private onLeave = () => {
    this.pointer.set(-9, -9);
    if (this.hovered !== -1) {
      this.hovered = -1;
      this.onHover(-1);
    }
  };
  private onClick = () => {
    const i = this.pick();
    if (i >= 0) this.onSelect(i);
  };

  private draw() {
    const t = (performance.now() - this.start) / 1000;
    this.yaw += (this.yawTarget - this.yaw) * 0.08;
    if (!this.reduced && !this.dragging) this.yawTarget += Math.sin(t * 0.25) * 0.0006;
    this.root.rotation.y = this.yaw;
    const focus = this.hovered >= 0 ? this.hovered : this.selected;
    const linked = new Set<number>();
    if (focus >= 0) {
      const ids = this.layers[focus].links;
      this.layers.forEach((l, i) => ids.includes(l.id) && linked.add(i));
    }
    const flowSet = new Set(this.flow);
    this.slabs.forEach((s, i) => {
      const on = i === focus;
      const near = linked.has(i) || flowSet.has(i);
      const dim = focus >= 0 && !on && !near;
      s.fill.color.setHex(on ? 0x1466b8 : near ? 0x0e3663 : 0x0b2443);
      s.fill.opacity = on ? 0.85 : dim ? 0.25 : 0.55;
      s.edge.color.setHex(on || flowSet.has(i) ? 0x00d4ff : 0x168bff);
      s.edge.opacity = on ? 1 : dim ? 0.2 : 0.6;
      s.label.opacity = on ? 1 : dim ? 0.3 : 0.75;
      const lift = on ? 0.08 : 0;
      s.mesh.position.y += (s.y + lift - s.mesh.position.y) * 0.2;
    });
    this.pulseMat.uniforms.uTime.value = this.reduced ? 0.5 : t;
    this.pulseMat.uniforms.uFocus.value = focus;
    const f = new Array(8).fill(0);
    this.flow.forEach((i) => (f[i] = 1));
    this.pulseMat.uniforms.uFlow.value = f;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.pause();
    this.canvas.removeEventListener("pointermove", this.onMove);
    this.canvas.removeEventListener("pointerdown", this.onDown);
    window.removeEventListener("pointerup", this.onUp);
    this.canvas.removeEventListener("pointerleave", this.onLeave);
    this.canvas.removeEventListener("click", this.onClick);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mat = m.material as THREE.Material & { map?: THREE.Texture };
      mat?.map?.dispose();
      mat?.dispose?.();
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
