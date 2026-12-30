"use client";
import { useEffect, useRef, useState } from "react";
import { archFlows, archLayers, architecturePrinciples } from "@/lib/content";
import type { ArchScene } from "@/lib/film/arch3d";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";

export default function ArchitectureSection() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<ArchScene | null>(null);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [selected, setSelected] = useState(2);
  const [hovered, setHovered] = useState(-1);
  const [flow, setFlow] = useState<string | null>(null);
  const selectedRef = useRef(selected);

  const focus = hovered >= 0 ? hovered : selected;
  const layer = archLayers[focus];
  const flowPath = flow ? archFlows.find((f) => f.id === flow)!.path : [];
  const flowIdx = flowPath.map((id) => archLayers.findIndex((l) => l.id === id));

  // Build the 3D scene only when the section approaches the viewport.
  useEffect(() => {
    const wrap = wrapRef.current!;
    let scene: ArchScene | null = null;
    let disposed = false;
    let ro: ResizeObserver | null = null;
    const ok = (() => {
      try {
        const c = document.createElement("canvas");
        return !!(c.getContext("webgl2") || c.getContext("webgl"));
      } catch {
        return false;
      }
    })();
    setWebgl(ok);
    if (!ok) return;
    const io = new IntersectionObserver(
      async ([e]) => {
        if (e.isIntersecting && !scene) {
          const { ArchScene } = await import("@/lib/film/arch3d");
          if (disposed || !canvasRef.current) return;
          const low = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
          scene = new ArchScene(canvasRef.current, archLayers, setHovered, setSelected, low);
          sceneRef.current = scene;
          const r = canvasRef.current.getBoundingClientRect();
          scene.resize(r.width, r.height);
          scene.setSelected(selectedRef.current);
          ro = new ResizeObserver(([en]) => scene?.resize(en.contentRect.width, en.contentRect.height));
          ro.observe(canvasRef.current);
        }
        if (scene) (e.isIntersecting ? scene.play() : scene.pause());
      },
      { rootMargin: "200px 0px" },
    );
    io.observe(wrap);
    return () => {
      disposed = true;
      io.disconnect();
      ro?.disconnect();
      scene?.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    selectedRef.current = selected;
    sceneRef.current?.setSelected(selected);
  }, [selected]);
  useEffect(() => {
    sceneRef.current?.setFlow(flowIdx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flow]);

  return (
    <section id="architecture" className="section-pad relative overflow-hidden border-t border-hairline" aria-labelledby="architecture-title">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/3 mx-auto h-[36rem] max-w-5xl rounded-full bg-blue/10 blur-[120px]" />
      <div className="container-x relative">
        <SectionHeading
          index="04"
          eyebrow="Technical architecture"
          id="architecture-title"
          title="How the layers of a Dynamics 365 solution work together"
          description="Select a layer to see what it does and which layers it exchanges data with, or follow a request through the stack. Drag the model to rotate it."
        />

        <Reveal className="grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-12">
          {/* model */}
          <div ref={wrapRef} className="glass relative overflow-hidden rounded-[28px]">
            {webgl !== false ? (
              <canvas
                ref={canvasRef}
                className="block aspect-[4/3.6] w-full cursor-grab touch-pan-y sm:aspect-[4/3]"
                role="img"
                aria-label="Interactive 3D stack of the eight solution layers. Use the layer list to explore with a keyboard."
              />
            ) : (
              // No WebGL: an isometric CSS stack carries the same information.
              <ol aria-hidden="true" className="flex aspect-[4/3] flex-col justify-center gap-2 p-8 [perspective:900px]">
                {archLayers.map((l, i) => (
                  <li
                    key={l.id}
                    className={`rounded-lg border px-4 py-2 text-sm transition-colors [transform:rotateX(38deg)] ${
                      i === focus ? "border-cyan bg-blue/30 text-text" : flowIdx.includes(i) ? "border-cyan/60 bg-blue/15 text-text" : "border-hairline-strong bg-panel text-dim"
                    }`}
                  >
                    {String(i + 1).padStart(2, "0")} {l.name}
                  </li>
                ))}
              </ol>
            )}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between p-4 font-mono text-[0.65rem] tracking-wider text-faint">
              <span>SOLUTION STACK · 8 LAYERS</span>
              <span className="hidden sm:inline">DRAG TO ROTATE</span>
            </div>
          </div>

          {/* controls + detail */}
          <div className="flex flex-col gap-6">
            <div>
              <p className="kicker !text-[0.62rem]">Layers</p>
              <ol className="mt-3 grid gap-1" aria-label="Solution layers">
                {archLayers.map((l, i) => {
                  const on = i === selected;
                  return (
                    <li key={l.id}>
                      <button
                        type="button"
                        onClick={() => setSelected(i)}
                        onMouseEnter={() => setHovered(i)}
                        onMouseLeave={() => setHovered(-1)}
                        onFocus={() => setHovered(i)}
                        onBlur={() => setHovered(-1)}
                        aria-pressed={on}
                        className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm transition-colors ${
                          on ? "bg-blue/15 text-text" : flowIdx.includes(i) ? "bg-cyan/5 text-text" : "text-dim hover:bg-text/5 hover:text-text"
                        }`}
                      >
                        <span className={`font-mono text-xs ${on || flowIdx.includes(i) ? "text-cyan" : "text-faint"}`}>
                          {flowIdx.includes(i) ? `→${flowIdx.indexOf(i) + 1}` : String(i + 1).padStart(2, "0")}
                        </span>
                        <span className="font-medium">{l.name}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="glass rounded-2xl p-6" aria-live="polite">
              <p className="font-mono text-xs text-cyan">{layer.role.toUpperCase()}</p>
              <h3 className="font-display mt-2 text-xl font-semibold text-text">{layer.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-dim">{layer.detail}</p>
              <ul className="mt-4 flex flex-wrap gap-1.5">
                {layer.tech.map((t) => (
                  <li key={t} className="tag">
                    {t}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-faint">
                Exchanges data with:{" "}
                <span className="text-dim">{layer.links.map((id) => archLayers.find((l) => l.id === id)!.name).join(" · ")}</span>
              </p>
            </div>

            <div>
              <p className="kicker !text-[0.62rem]">Follow a request</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {archFlows.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={flow === f.id}
                    onClick={() => setFlow((cur) => (cur === f.id ? null : f.id))}
                    className={`cursor-pointer rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
                      flow === f.id ? "border-cyan/70 bg-cyan/10 text-text" : "border-hairline-strong text-dim hover:text-text"
                    }`}
                  >
                    {f.name}
                  </button>
                ))}
              </div>
              {flow && (
                <p className="mt-3 text-sm text-dim">
                  {flowPath.map((id) => archLayers.find((l) => l.id === id)!.name).join("  →  ")}
                </p>
              )}
            </div>
          </div>
        </Reveal>

        <ul className="mt-16 grid gap-px overflow-hidden rounded-[24px] border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-4">
          {architecturePrinciples.map((p, i) => (
            <Reveal as="li" key={p.title} delay={0.05 * i} className="bg-void p-6">
              <span className="font-mono text-xs text-cyan">0{i + 1}</span>
              <h3 className="font-display mt-2 text-base font-semibold text-text">{p.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-dim">{p.body}</p>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
