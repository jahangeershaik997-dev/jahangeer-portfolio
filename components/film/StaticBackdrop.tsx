
/**
 * Zero-JavaScript backdrop. It is the first paint (so the page has an instant
 * poster while the 3D film loads), the static mode, and the fallback when
 * WebGL or video is unavailable. When /assets/film/poster.webp exists (checked
 * at build time) it is layered on top; otherwise the SVG composition shows.
 */

// Deterministic node network so server and client render identically.
const nodes = Array.from({ length: 26 }, (_, i) => {
  const a = i * 2.399963; // golden angle
  const r = 120 + ((i * 97) % 330);
  return { x: 800 + Math.cos(a) * r * 1.5, y: 450 + Math.sin(a) * r * 0.75, s: 1.2 + (i % 4) * 0.7 };
});
const links: [number, number][] = [];
nodes.forEach((_, i) => {
  links.push([i, (i + 5) % nodes.length]);
  if (i % 3 === 0) links.push([i, (i + 11) % nodes.length]);
});

const layers = [0, 1, 2, 3, 4, 5, 6, 7];

export default function StaticBackdrop({ poster }: { poster?: string | null }) {
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-void">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_58%,rgba(22,139,255,0.16),transparent_70%)]" />
      <div className="bg-grid absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_70%)]" />
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <defs>
          <radialGradient id="sb-node">
            <stop offset="0" stopColor="#00D4FF" stopOpacity="0.9" />
            <stop offset="1" stopColor="#168BFF" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="sb-slab" x1="0" x2="1">
            <stop offset="0" stopColor="#168BFF" stopOpacity="0" />
            <stop offset="0.5" stopColor="#168BFF" stopOpacity="0.55" />
            <stop offset="1" stopColor="#168BFF" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g stroke="#168BFF" strokeOpacity="0.18" strokeWidth="1">
          {links.map(([a, b]) => (
            <line key={`${a}-${b}`} x1={nodes[a].x} y1={nodes[a].y} x2={nodes[b].x} y2={nodes[b].y} />
          ))}
        </g>
        {nodes.map((n, i) => (
          <g key={i}>
            <circle cx={n.x} cy={n.y} r={n.s * 9} fill="url(#sb-node)" opacity="0.35" />
            <circle cx={n.x} cy={n.y} r={n.s} fill="#9CA9BC" opacity="0.8" />
          </g>
        ))}
        {/* faint architecture stack, echoing the film's final frame */}
        <g transform="translate(800 470)">
          {layers.map((i) => (
            <path
              key={i}
              d={`M -260 ${-150 + i * 40} L 0 ${-185 + i * 40} L 260 ${-150 + i * 40} L 0 ${-115 + i * 40} Z`}
              fill="none"
              stroke="url(#sb-slab)"
              strokeWidth="1.1"
              opacity={0.22 + (i === 1 || i === 2 ? 0.25 : 0)}
            />
          ))}
        </g>
      </svg>
      {poster && (
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${poster})` }} />
      )}
    </div>
  );
}
