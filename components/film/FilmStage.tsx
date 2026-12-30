import { frames, frameSrc } from "@/lib/film/config";

/**
 * Markup for the cinematic sequence. Server-rendered so frame 01 is the first
 * paint (and the LCP image) before any JavaScript runs; lib/film/gsapFilm.ts
 * then animates these layers.
 *
 * Each scene holds a "plate": a 16:9 box sized to cover the viewport and
 * offset towards the scene's focal point (see .film-plate in globals.css), so
 * camera moves aim at the same subject on every screen shape. Overlays live
 * inside the plate and use the frame's own coordinates (viewBox 1000 × 563).
 */

const SIZES = "max(100vw, 178vh)";

function Frame({ n, alt, priority }: { n: number; alt: string; priority?: boolean }) {
  return (
    <picture>
      <source type="image/avif" srcSet={`${frameSrc(n, 960, "avif")} 960w, ${frameSrc(n, 1672, "avif")} 1672w`} sizes={SIZES} />
      <source type="image/webp" srcSet={`${frameSrc(n, 960, "webp")} 960w, ${frameSrc(n, 1672, "webp")} 1672w`} sizes={SIZES} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={frameSrc(n, 1672, "webp")}
        alt={alt}
        width={1672}
        height={941}
        decoding="async"
        fetchPriority={priority ? "high" : "low"}
        draggable={false}
        data-img
        className="film-img"
      />
    </picture>
  );
}

/**
 * The frame's foreground, masked and moved separately for parallax. It is a
 * canvas painted from the already-decoded frame (lib/film/gsapFilm.ts
 * paintDepth), so it costs no extra download and is never an LCP candidate.
 */
function Depth({ mask, name }: { n: number; mask: string; name: string }) {
  return (
    <canvas aria-hidden="true" data-depth={name} className="film-depth" style={{ maskImage: mask, WebkitMaskImage: mask }} />
  );
}

const glow = (x: number, y: number, size: number, color: string, name: string) => (
  <span
    aria-hidden="true"
    data-glow={name}
    className="film-glow"
    style={{ left: `${x}%`, top: `${y}%`, width: `${size}%`, background: `radial-gradient(closest-side, ${color}, transparent)` }}
  />
);

// Light paths traced from frame 05 (circuits) and frame 06 (network).
const CIRCUITS = [
  { d: "M -20 520 C 120 430, 280 330, 420 268 S 540 200, 580 190", c: "amber" },
  { d: "M -20 430 C 140 360, 300 290, 430 240 S 545 195, 580 188", c: "cyan" },
  { d: "M -20 600 C 100 520, 250 400, 400 300 S 520 220, 575 200", c: "cyan" },
  { d: "M 570 188 C 610 175, 625 142, 665 140 S 735 158, 790 150 S 845 140, 868 146", c: "amber" },
  { d: "M 572 198 C 625 205, 665 222, 720 232 S 780 230, 808 224", c: "cyan" },
  { d: "M 572 208 C 630 236, 680 268, 740 280 S 840 290, 900 288", c: "amber" },
  { d: "M 575 196 C 640 180, 690 150, 715 152", c: "cyan" },
];

const NETWORK = [
  { d: "M 500 95 L 500 172", c: "cyan" },
  { d: "M 476 95 L 476 172", c: "amber" },
  { d: "M 524 95 L 524 172", c: "amber" },
  { d: "M 412 246 C 370 236, 335 205, 290 200", c: "cyan" },
  { d: "M 412 266 C 360 268, 315 252, 250 244", c: "cyan" },
  { d: "M 586 238 C 640 228, 700 188, 785 176", c: "amber" },
  { d: "M 586 258 C 650 262, 700 250, 760 246", c: "cyan" },
  { d: "M 420 318 C 380 330, 345 345, 330 372", c: "amber" },
  { d: "M 580 318 C 625 330, 660 348, 668 378", c: "amber" },
  { d: "M 380 312 C 310 318, 240 320, 160 318", c: "cyan" },
  { d: "M 622 312 C 700 316, 790 320, 860 318", c: "cyan" },
  { d: "M 500 335 L 500 392", c: "cyan" },
];

function LightPaths({ paths, name }: { paths: { d: string; c: string }[]; name: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 1000 563" preserveAspectRatio="none" className="film-svg" data-paths={name}>
      {paths.map((p, i) => (
        <g key={i} className={p.c === "amber" ? "film-path-amber" : "film-path-cyan"}>
          <path d={p.d} pathLength={100} className="film-path-halo" data-pulse />
          <path d={p.d} pathLength={100} className="film-path-core" data-pulse />
        </g>
      ))}
    </svg>
  );
}

/** depth: the parallax copies are added only once the film is running, so they
 *  never compete with the real frame for bandwidth or as the LCP element. */
export default function FilmStage({ depth = false }: { depth?: boolean }) {
  return (
    <div data-film-stage className="film-stage" aria-hidden="true">
      {frames.map((f, i) => (
        <div
          key={f.n}
          data-scene={i}
          className="film-scene"
          style={{ opacity: i === 0 ? 1 : 0, ["--fx" as string]: f.fx, ["--fy" as string]: f.fy }}
        >
          <div data-plate className="film-plate">
            <Frame n={f.n} alt={f.alt} priority={i === 0} />

            {i === 0 && (
              <>
                {depth && <Depth n={1} name="tower" mask="linear-gradient(90deg, transparent 59%, #000 66%)" />}
                {glow(89, 40, 22, "rgba(255,176,84,0.55)", "office")}
              </>
            )}
            {i === 1 && (
              <>
                {depth && <Depth n={2} name="desk" mask="linear-gradient(180deg, transparent 64%, #000 74%)" />}
                {glow(37, 50, 20, "rgba(255,170,80,0.5)", "lamp")}
                {glow(58, 47, 16, "rgba(0,212,255,0.55)", "screen")}
              </>
            )}
            {i === 2 && (
              <>
                {glow(50, 47, 46, "rgba(0,212,255,0.35)", "cube")}
                <span aria-hidden="true" data-scan className="film-scan" />
              </>
            )}
            {i === 3 && (
              <>
                {depth && <Depth n={4} name="left" mask="linear-gradient(90deg, #000 30%, transparent 38%)" />}
                {depth && <Depth n={4} name="right" mask="linear-gradient(90deg, transparent 62%, #000 70%)" />}
                {glow(50, 40, 30, "rgba(0,212,255,0.4)", "beam")}
                <span aria-hidden="true" data-sweep className="film-sweep" />
              </>
            )}
            {i === 4 && <LightPaths paths={CIRCUITS} name="circuits" />}
            {i === 5 && (
              <>
                {glow(50, 44, 26, "rgba(0,212,255,0.45)", "core")}
                <LightPaths paths={NETWORK} name="network" />
              </>
            )}
            {i === 6 && (
              <>
                {depth && <Depth n={7} name="room" mask="linear-gradient(90deg, transparent 52%, #000 62%)" />}
                {glow(78, 54, 14, "rgba(255,176,84,0.5)", "desk-lamp")}
              </>
            )}
          </div>
        </div>
      ))}
      {/* transition devices */}
      <span data-mullion className="film-mullion" />
      <span data-flash className="film-flash" />
      <span className="film-grain" />
    </div>
  );
}
