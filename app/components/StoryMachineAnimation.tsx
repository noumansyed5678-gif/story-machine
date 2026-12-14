import { useId, type CSSProperties } from "react";

/* ============================================================
   EASY SETTINGS: change these to restyle the animation.
   ============================================================ */

/** How long one loop takes, in seconds. Bigger = slower. */
const LOOP_SECONDS = 2;

/** How many gears turn behind the machine (1 to 5). */
const GEAR_COUNT = 3;

/** How many teeth each gear turns per loop. 1 = slow, gentle ticking. */
const TEETH_PER_LOOP = 1;

/** The palette: warm amber brass on deep indigo. */
const COLORS = {
  brass: "#eaa53e", // machine body
  brassLight: "#ffd27a", // highlights
  brassDark: "#b06d1c", // shadows and rims
  gear: "#c98526", // gears
  outline: "#171b45", // cartoon outlines
  indigo: "#2b3080", // machine details
  halo: "#262c6e", // soft circle behind the machine
  paper: "#fff4d6", // the scroll
  ink: "#4a4fa3", // writing lines on the scroll
  glow: "#ffcf6b", // magic glow around the scroll and lamp
  star: "#ffe9a8", // floating stars
  page: "#fff8e6", // floating book pages
};

/* ============================================================
   Everything below draws and animates the scene.
   ============================================================ */

// Where each gear sits (in a 400 x 300 drawing). The first GEAR_COUNT are used.
const GEAR_SLOTS = [
  { x: 112, y: 96, radius: 42, teeth: 12, direction: 1 },
  { x: 292, y: 112, radius: 30, teeth: 9, direction: -1 },
  { x: 248, y: 70, radius: 22, teeth: 8, direction: 1 },
  { x: 96, y: 198, radius: 22, teeth: 8, direction: -1 },
  { x: 306, y: 198, radius: 20, teeth: 7, direction: 1 },
];

// Floating stars and pages. "delay" is how far into the loop each one starts (0 to 1).
const PARTICLES = [
  { kind: "star", x: 150, y: 120, delay: 0, drift: -10, spin: 90 },
  { kind: "page", x: 250, y: 150, delay: 0.15, drift: 14, spin: -30 },
  { kind: "star", x: 205, y: 95, delay: 0.3, drift: 6, spin: 120 },
  { kind: "star", x: 275, y: 100, delay: 0.45, drift: 10, spin: -90 },
  { kind: "page", x: 135, y: 160, delay: 0.55, drift: -14, spin: 25 },
  { kind: "star", x: 230, y: 125, delay: 0.7, drift: -6, spin: 60 },
  { kind: "star", x: 170, y: 85, delay: 0.85, drift: 8, spin: -60 },
];

// Lines of "writing" on the scroll, as [start x, length].
const SCROLL_LINES: [number, number][] = [
  [178, 40], [178, 30], [178, 44], [178, 24], [178, 38], [178, 42],
  [178, 28], [178, 44], [178, 34], [178, 40], [178, 22], [178, 36],
];
const LINE_GAP = 10;

const EASE = "cubic-bezier(0.45, 0, 0.55, 1)";

function gearPath(teeth: number, radius: number) {
  const inner = radius * 0.78;
  const hole = radius * 0.28;
  const step = (Math.PI * 2) / teeth;
  const point = (r: number, a: number) =>
    `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  let d = "";
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    d += `${i === 0 ? "M" : "L"}${point(inner, a)} L${point(radius, a + step * 0.12)} L${point(radius, a + step * 0.42)} L${point(inner, a + step * 0.54)} `;
  }
  d += "Z ";
  // Centre hole, cut out with the even-odd fill rule.
  d += `M${hole} 0 A${hole} ${hole} 0 1 0 ${-hole} 0 A${hole} ${hole} 0 1 0 ${hole} 0 Z`;
  return d;
}

const STAR_PATH =
  "M0 -6 L1.8 -1.9 L6 -1.9 L2.6 0.8 L3.8 5 L0 2.5 L-3.8 5 L-2.6 0.8 L-6 -1.9 L-1.8 -1.9 Z";

const CSS = `
.sm-anim { animation-duration: var(--sm-loop); animation-iteration-count: infinite; animation-fill-mode: both; }
.sm-spin { transform-box: view-box; transform-origin: 0 0; animation-name: sm-spin; animation-timing-function: ${EASE}; }
@keyframes sm-spin { from { transform: rotate(0deg); } to { transform: rotate(var(--sm-turn)); } }

.sm-feed { animation-name: sm-feed; animation-timing-function: ${EASE}; }
@keyframes sm-feed { from { transform: translateY(0); } to { transform: translateY(${LINE_GAP}px); } }

.sm-pulse { animation-name: sm-pulse; animation-timing-function: ease-in-out; }
@keyframes sm-pulse { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }

.sm-needle { transform-box: view-box; animation-name: sm-needle; animation-timing-function: ease-in-out; }
@keyframes sm-needle { 0%, 100% { transform: rotate(-22deg); } 50% { transform: rotate(22deg); } }

.sm-float { transform-box: fill-box; transform-origin: center; animation-name: sm-float; animation-timing-function: ease-out; opacity: 0.8; }
@keyframes sm-float {
  0%   { transform: translate(0, 0) rotate(0deg) scale(0.5); opacity: 0; }
  20%  { opacity: 1; }
  70%  { opacity: 0.9; }
  100% { transform: translate(var(--sm-drift), -80px) rotate(var(--sm-spinto)) scale(1); opacity: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .sm-anim { animation: none !important; }
}
`;

type Props = {
  /** Size it with CSS, e.g. className="w-64". It always keeps its shape. */
  className?: string;
  /** What a screen reader says, e.g. "Writing your story". */
  label?: string;
};

export default function StoryMachineAnimation({
  className,
  label = "A friendly brass story machine printing a glowing scroll",
}: Props) {
  // Unique ids so several copies can share a page.
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const glowId = `sm-glow-${uid}`;
  const clipId = `sm-clip-${uid}`;
  const shineId = `sm-shine-${uid}`;

  const gears = GEAR_SLOTS.slice(0, Math.max(1, Math.min(GEAR_COUNT, GEAR_SLOTS.length)));
  const loop = `${LOOP_SECONDS}s`;

  return (
    <svg
      viewBox="0 0 400 300"
      role="img"
      aria-label={label}
      className={className}
      style={{ display: "block", width: "100%", height: "auto", ["--sm-loop" as string]: loop } as CSSProperties}
    >
      <style>{CSS}</style>
      <defs>
        <radialGradient id={glowId}>
          <stop offset="0%" stopColor={COLORS.glow} stopOpacity="0.9" />
          <stop offset="100%" stopColor={COLORS.glow} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={shineId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={COLORS.brassLight} />
          <stop offset="100%" stopColor={COLORS.brass} />
        </linearGradient>
        <clipPath id={clipId}>
          <rect x="170" y="178" width="60" height="88" />
        </clipPath>
      </defs>

      {/* Soft halo so the machine reads on a dark page */}
      <circle cx="200" cy="160" r="128" fill={COLORS.halo} opacity="0.6" />

      {/* Gears, behind the body */}
      {gears.map((g, i) => (
        <g key={i} transform={`translate(${g.x} ${g.y})`}>
          <path
            className="sm-anim sm-spin"
            d={gearPath(g.teeth, g.radius)}
            fill={COLORS.gear}
            fillRule="evenodd"
            stroke={COLORS.outline}
            strokeWidth="3"
            strokeLinejoin="round"
            style={{ ["--sm-turn" as string]: `${((360 / g.teeth) * TEETH_PER_LOOP * g.direction).toFixed(3)}deg` } as CSSProperties}
          />
        </g>
      ))}

      {/* Chimney and lamp */}
      <rect x="188" y="70" width="24" height="24" rx="4" fill={COLORS.brassDark} stroke={COLORS.outline} strokeWidth="3" />
      <circle className="sm-anim sm-pulse" cx="200" cy="62" r="20" fill={`url(#${glowId})`} />
      <circle cx="200" cy="62" r="9" fill={COLORS.glow} stroke={COLORS.outline} strokeWidth="3" />

      {/* Feet */}
      <rect x="128" y="222" width="26" height="18" rx="5" fill={COLORS.brassDark} stroke={COLORS.outline} strokeWidth="3" />
      <rect x="246" y="222" width="26" height="18" rx="5" fill={COLORS.brassDark} stroke={COLORS.outline} strokeWidth="3" />

      {/* Body */}
      <rect x="110" y="90" width="180" height="140" rx="26" fill={`url(#${shineId})`} stroke={COLORS.outline} strokeWidth="3.5" />
      <rect x="122" y="100" width="156" height="10" rx="5" fill={COLORS.brassLight} opacity="0.7" />
      {[[126, 106], [274, 106], [126, 214], [274, 214]].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="4" fill={COLORS.brassDark} />
      ))}

      {/* Gauge "eyes" with swinging needles */}
      {[168, 232].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="138" r="19" fill={COLORS.paper} stroke={COLORS.brassDark} strokeWidth="5" />
          <circle cx={cx} cy="138" r="19" fill="none" stroke={COLORS.outline} strokeWidth="2.5" />
          <line
            className="sm-anim sm-needle"
            x1={cx}
            y1="138"
            x2={cx}
            y2="124"
            stroke={COLORS.indigo}
            strokeWidth="3.5"
            strokeLinecap="round"
            style={{ transformOrigin: `${cx}px 138px` }}
          />
          <circle cx={cx} cy="138" r="3.5" fill={COLORS.outline} />
        </g>
      ))}

      {/* Rosy cheeks */}
      <circle cx="140" cy="160" r="7" fill={COLORS.brassLight} opacity="0.8" />
      <circle cx="260" cy="160" r="7" fill={COLORS.brassLight} opacity="0.8" />

      {/* Scroll slot (the mouth) */}
      <rect x="160" y="172" width="80" height="13" rx="6.5" fill={COLORS.outline} />

      {/* Glow around the scroll */}
      <ellipse className="sm-anim sm-pulse" cx="200" cy="228" rx="70" ry="58" fill={`url(#${glowId})`} />

      {/* The paper scroll, with writing that feeds out each loop */}
      <rect x="170" y="178" width="60" height="88" fill={COLORS.paper} stroke={COLORS.outline} strokeWidth="3" />
      <g clipPath={`url(#${clipId})`}>
        <g className="sm-anim sm-feed">
          {SCROLL_LINES.map(([x, len], i) => (
            <line
              key={i}
              x1={x}
              x2={x + len}
              y1={176 + i * LINE_GAP - LINE_GAP}
              y2={176 + i * LINE_GAP - LINE_GAP}
              stroke={COLORS.ink}
              strokeWidth="3"
              strokeLinecap="round"
              opacity="0.55"
            />
          ))}
        </g>
      </g>
      <rect x="164" y="262" width="72" height="12" rx="6" fill={COLORS.paper} stroke={COLORS.outline} strokeWidth="3" />

      {/* Floating stars and book pages */}
      {PARTICLES.map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y})`}>
          <g
            className="sm-anim sm-float"
            style={{
              animationDelay: `${-p.delay * LOOP_SECONDS}s`,
              ["--sm-drift" as string]: `${p.drift}px`,
              ["--sm-spinto" as string]: `${p.spin}deg`,
            } as CSSProperties}
          >
            {p.kind === "star" ? (
              <path d={STAR_PATH} fill={COLORS.star} />
            ) : (
              <g>
                <rect x="-6" y="-7.5" width="12" height="15" rx="1.5" fill={COLORS.page} />
                <line x1="-3" x2="3" y1="-3" y2="-3" stroke={COLORS.ink} strokeWidth="1.5" opacity="0.5" />
                <line x1="-3" x2="2" y1="1" y2="1" stroke={COLORS.ink} strokeWidth="1.5" opacity="0.5" />
              </g>
            )}
          </g>
        </g>
      ))}
    </svg>
  );
}
