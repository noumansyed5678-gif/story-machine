import { useId, type CSSProperties } from "react";

/* ============================================================
   EASY SETTINGS: change these to restyle the animation.
   ============================================================ */

/** How long one loop takes, in seconds. Bigger = slower. */
const LOOP_SECONDS = 2;

/** How many gears turn behind the machine (1 to 5). */
const GEAR_COUNT = 4;

/** How many teeth each gear turns per loop. 1 = slow, gentle ticking. */
const TEETH_PER_LOOP = 1;

/** The palette: polished brass, walnut wood, warm paper and lamplight. */
const COLORS = {
  brassHighlight: "#fff3c4", // brightest shine on metal
  brassLight: "#f0c86a", // lit brass
  brass: "#d29a3c", // main brass
  brassShadow: "#8f5e1c", // brass in shadow
  brassDeep: "#5a3a10", // deepest recesses
  woodLight: "#8a5530", // walnut plinth, lit
  woodDark: "#4a2914", // walnut plinth, shadow
  dialFace: "#fbf4e2", // gauge faces
  needle: "#8b1e14", // gauge needles
  ink: "#3a2a1a", // writing on the scroll
  paperLight: "#fffaf0", // scroll, lit
  paperShadow: "#e9dbb8", // scroll edges
  glow: "#ffcf6b", // lamplight and scroll glow
  spark: "#fff1b8", // floating sparkles
};

/* ============================================================
   Everything below draws and animates the scene.
   ============================================================ */

// Where each gear sits (in a 400 x 320 drawing). The first GEAR_COUNT are used.
const GEAR_SLOTS = [
  { x: 108, y: 128, radius: 52, teeth: 14, direction: 1 },
  { x: 298, y: 138, radius: 40, teeth: 11, direction: -1 },
  { x: 262, y: 78, radius: 26, teeth: 9, direction: 1 },
  { x: 92, y: 222, radius: 28, teeth: 9, direction: -1 },
  { x: 316, y: 226, radius: 24, teeth: 8, direction: 1 },
];

// Floating sparkles and pages. "delay" is how far into the loop each one starts (0 to 1).
const PARTICLES = [
  { kind: "spark", x: 150, y: 110, delay: 0, drift: -12, spin: 90 },
  { kind: "page", x: 252, y: 175, delay: 0.14, drift: 16, spin: -35 },
  { kind: "spark", x: 214, y: 70, delay: 0.28, drift: 8, spin: 120 },
  { kind: "spark", x: 282, y: 110, delay: 0.42, drift: 12, spin: -90 },
  { kind: "page", x: 142, y: 180, delay: 0.56, drift: -16, spin: 30 },
  { kind: "spark", x: 186, y: 64, delay: 0.7, drift: -8, spin: 60 },
  { kind: "spark", x: 236, y: 140, delay: 0.85, drift: 10, spin: -60 },
];

// Lines of "writing" on the scroll: [start x, length].
const SCROLL_LINES: [number, number][] = [
  [174, 44], [174, 34], [174, 48], [174, 28], [174, 42], [174, 46],
  [174, 30], [174, 48], [174, 38], [174, 44], [174, 26], [174, 40],
];
const LINE_GAP = 9;

const EASE = "cubic-bezier(0.45, 0, 0.55, 1)";

function gearTeethPath(teeth: number, radius: number) {
  const inner = radius * 0.84;
  const step = (Math.PI * 2) / teeth;
  const point = (r: number, a: number) =>
    `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  let d = "";
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    d += `${i === 0 ? "M" : "L"}${point(inner, a)} L${point(radius, a + step * 0.1)} L${point(radius, a + step * 0.4)} L${point(inner, a + step * 0.5)} `;
  }
  return d + "Z";
}

const SPARK_PATH = "M0 -7 C0.8 -1.2 1.2 -0.8 7 0 C1.2 0.8 0.8 1.2 0 7 C-0.8 1.2 -1.2 0.8 -7 0 C-1.2 -0.8 -0.8 -1.2 0 -7 Z";

const CSS = `
.sm-anim { animation-duration: var(--sm-loop); animation-iteration-count: infinite; animation-fill-mode: both; }
.sm-spin { transform-box: view-box; transform-origin: 0 0; animation-name: sm-spin; animation-timing-function: ${EASE}; }
@keyframes sm-spin { from { transform: rotate(0deg); } to { transform: rotate(var(--sm-turn)); } }

.sm-feed { animation-name: sm-feed; animation-timing-function: ${EASE}; }
@keyframes sm-feed { from { transform: translateY(0); } to { transform: translateY(${LINE_GAP}px); } }

.sm-pulse { animation-name: sm-pulse; animation-timing-function: ease-in-out; }
@keyframes sm-pulse { 0%, 100% { opacity: 0.6; } 50% { opacity: 1; } }

.sm-needle { transform-box: view-box; animation-name: sm-needle; animation-timing-function: ease-in-out; }
@keyframes sm-needle { 0%, 100% { transform: rotate(-30deg); } 50% { transform: rotate(35deg); } }

.sm-float { transform-box: fill-box; transform-origin: center; animation-name: sm-float; animation-timing-function: ease-out; opacity: 0.85; }
@keyframes sm-float {
  0%   { transform: translate(0, 0) rotate(0deg) scale(0.4); opacity: 0; }
  20%  { opacity: 1; }
  70%  { opacity: 0.9; }
  100% { transform: translate(var(--sm-drift), -90px) rotate(var(--sm-spinto)) scale(1); opacity: 0; }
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
  label = "A polished brass story machine printing a glowing paper scroll",
}: Props) {
  // Unique ids so several copies can share a page.
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const id = (name: string) => `sm-${name}-${uid}`;
  const url = (name: string) => `url(#${id(name)})`;

  const gears = GEAR_SLOTS.slice(0, Math.max(1, Math.min(GEAR_COUNT, GEAR_SLOTS.length)));
  const c = COLORS;

  return (
    <svg
      viewBox="0 0 400 320"
      role="img"
      aria-label={label}
      className={className}
      style={{ display: "block", width: "100%", height: "auto", ["--sm-loop" as string]: `${LOOP_SECONDS}s` } as CSSProperties}
    >
      <style>{CSS}</style>
      <defs>
        {/* Polished brass: bright bands like a curved metal surface */}
        <linearGradient id={id("brass")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={c.brassShadow} />
          <stop offset="0.16" stopColor={c.brass} />
          <stop offset="0.3" stopColor={c.brassHighlight} />
          <stop offset="0.42" stopColor={c.brassLight} />
          <stop offset="0.7" stopColor={c.brass} />
          <stop offset="0.9" stopColor={c.brassShadow} />
          <stop offset="1" stopColor={c.brassDeep} />
        </linearGradient>
        <linearGradient id={id("brassV")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.brassHighlight} />
          <stop offset="0.35" stopColor={c.brassLight} />
          <stop offset="1" stopColor={c.brassShadow} />
        </linearGradient>
        <radialGradient id={id("gear")} cx="0.38" cy="0.32" r="0.8">
          <stop offset="0" stopColor={c.brassHighlight} />
          <stop offset="0.35" stopColor={c.brassLight} />
          <stop offset="0.75" stopColor={c.brass} />
          <stop offset="1" stopColor={c.brassShadow} />
        </radialGradient>
        <radialGradient id={id("bezel")} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor={c.brassHighlight} />
          <stop offset="0.5" stopColor={c.brass} />
          <stop offset="1" stopColor={c.brassDeep} />
        </radialGradient>
        <radialGradient id={id("dial")} cx="0.45" cy="0.4" r="0.7">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.7" stopColor={c.dialFace} />
          <stop offset="1" stopColor={c.paperShadow} />
        </radialGradient>
        <linearGradient id={id("glass")} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.75" />
          <stop offset="0.45" stopColor="#ffffff" stopOpacity="0.08" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id("glow")}>
          <stop offset="0" stopColor={c.glow} stopOpacity="0.95" />
          <stop offset="0.45" stopColor={c.glow} stopOpacity="0.35" />
          <stop offset="1" stopColor={c.glow} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id("bulb")} cx="0.5" cy="0.55" r="0.6">
          <stop offset="0" stopColor="#fffbe8" />
          <stop offset="0.5" stopColor={c.glow} stopOpacity="0.85" />
          <stop offset="1" stopColor={c.brass} stopOpacity="0.35" />
        </radialGradient>
        <linearGradient id={id("wood")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.woodLight} />
          <stop offset="1" stopColor={c.woodDark} />
        </linearGradient>
        <linearGradient id={id("paper")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={c.paperShadow} />
          <stop offset="0.12" stopColor={c.paperLight} />
          <stop offset="0.85" stopColor={c.paperLight} />
          <stop offset="1" stopColor={c.paperShadow} />
        </linearGradient>
        <linearGradient id={id("paperTop")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.35" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id("shade")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.25" />
          <stop offset="0.25" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.75" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.35" />
        </linearGradient>
        <radialGradient id={id("rivet")} cx="0.35" cy="0.3" r="0.75">
          <stop offset="0" stopColor={c.brassHighlight} />
          <stop offset="1" stopColor={c.brassDeep} />
        </radialGradient>
        <filter id={id("shadow")} x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#000" floodOpacity="0.45" />
        </filter>
        <filter id={id("soft")} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <clipPath id={id("clip")}>
          <rect x="166" y="206" width="68" height="66" />
        </clipPath>
      </defs>

      {/* Lamplight halo and the shadow on the table */}
      <circle className="sm-anim sm-pulse" cx="200" cy="150" r="150" fill={url("glow")} opacity="0.35" />
      <ellipse cx="200" cy="300" rx="160" ry="12" fill="#000" opacity="0.4" filter={url("soft")} />

      {/* Gears behind the housing */}
      {gears.map((g, i) => (
        <g key={i} transform={`translate(${g.x} ${g.y})`} filter={url("shadow")}>
          <g
            className="sm-anim sm-spin"
            style={{ ["--sm-turn" as string]: `${((360 / g.teeth) * TEETH_PER_LOOP * g.direction).toFixed(3)}deg` } as CSSProperties}
          >
            <path d={gearTeethPath(g.teeth, g.radius)} fill={url("gear")} stroke={c.brassDeep} strokeWidth="1.5" strokeLinejoin="round" />
            <circle r={g.radius * 0.66} fill={c.brassDeep} />
            <circle r={g.radius * 0.66} fill="none" stroke={c.brassShadow} strokeWidth="2" />
            {[0, 72, 144, 216, 288].map((a) => (
              <rect
                key={a}
                x={-g.radius * 0.07}
                y={-g.radius * 0.66}
                width={g.radius * 0.14}
                height={g.radius * 0.66}
                fill={url("brassV")}
                transform={`rotate(${a})`}
              />
            ))}
            <circle r={g.radius * 0.24} fill={url("gear")} stroke={c.brassDeep} strokeWidth="1.2" />
            <circle r={g.radius * 0.08} fill={c.brassDeep} />
            <circle r={g.radius * 0.76} fill="none" stroke={c.brassHighlight} strokeWidth="1" opacity="0.5" />
          </g>
        </g>
      ))}

      {/* Walnut plinth */}
      <g filter={url("shadow")}>
        <rect x="64" y="262" width="272" height="32" rx="7" fill={url("wood")} />
        <rect x="64" y="262" width="272" height="5" rx="2.5" fill="#fff" opacity="0.18" />
        <path d="M78 274 C140 270 200 279 262 273 S320 276 324 274" stroke="#2b170a" strokeWidth="1" fill="none" opacity="0.4" />
        <path d="M80 283 C150 287 210 278 270 284 S316 282 322 284" stroke="#2b170a" strokeWidth="1" fill="none" opacity="0.3" />
        <path d="M96 268 C130 266 170 271 196 268" stroke="#c48a5a" strokeWidth="0.8" fill="none" opacity="0.35" />
      </g>

      {/* Lamp: brass socket and a glowing glass bulb */}
      <circle className="sm-anim sm-pulse" cx="200" cy="40" r="42" fill={url("glow")} />
      <rect x="186" y="56" width="28" height="30" rx="3" fill={url("brass")} stroke={c.brassDeep} strokeWidth="1.2" />
      {[62, 68, 74, 80].map((y) => (
        <line key={y} x1="187" x2="213" y1={y} y2={y} stroke={c.brassDeep} strokeWidth="1" opacity="0.6" />
      ))}
      <circle cx="200" cy="38" r="21" fill={url("bulb")} stroke="#fff6d8" strokeOpacity="0.7" strokeWidth="1.2" />
      <path d="M193 52 L193 42 Q196 34 200 42 Q204 34 207 42 L207 52" fill="none" stroke="#fff8e0" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M187 30 Q190 22 198 20" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.7" />

      {/* Brass housing */}
      <g filter={url("shadow")}>
        <rect x="108" y="86" width="184" height="180" rx="30" fill={url("brass")} stroke={c.brassDeep} strokeWidth="1.5" />
        <rect x="108" y="86" width="184" height="180" rx="30" fill={url("shade")} />
        <rect x="126" y="78" width="148" height="16" rx="8" fill={url("brass")} stroke={c.brassDeep} strokeWidth="1.2" />
      </g>
      <line x1="114" x2="286" y1="188" y2="188" stroke={c.brassDeep} strokeWidth="1.5" opacity="0.55" />
      <line x1="114" x2="286" y1="190" y2="190" stroke={c.brassHighlight} strokeWidth="1" opacity="0.5" />
      {[[124, 104], [276, 104], [124, 250], [276, 250], [124, 176], [276, 176]].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3.6" fill={url("rivet")} stroke={c.brassDeep} strokeWidth="0.6" />
      ))}

      {/* Engraved nameplate */}
      <rect x="148" y="100" width="104" height="20" rx="4" fill="#2a1a0c" stroke={c.brassLight} strokeWidth="1.2" />
      <text
        x="200"
        y="114"
        textAnchor="middle"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontSize="9"
        textLength="88"
        lengthAdjust="spacingAndGlyphs"
        fill={c.brassLight}
      >
        STORY MACHINE
      </text>

      {/* Glass-fronted gauges with swinging needles */}
      {[160, 240].map((cx, i) => (
        <g key={cx}>
          <circle cx={cx} cy="152" r="25" fill={url("bezel")} stroke={c.brassDeep} strokeWidth="1.2" />
          <circle cx={cx} cy="152" r="19.5" fill={url("dial")} stroke={c.brassDeep} strokeWidth="1" />
          {Array.from({ length: 9 }, (_, t) => {
            const a = ((-120 + t * 30) * Math.PI) / 180;
            const r1 = t % 2 === 0 ? 13 : 15;
            return (
              <line
                key={t}
                x1={cx + Math.sin(a) * r1}
                y1={152 - Math.cos(a) * r1}
                x2={cx + Math.sin(a) * 17.5}
                y2={152 - Math.cos(a) * 17.5}
                stroke={t >= 7 ? c.needle : c.ink}
                strokeWidth={t % 2 === 0 ? 1.4 : 0.8}
              />
            );
          })}
          <line
            className="sm-anim sm-needle"
            x1={cx}
            y1="155"
            x2={cx}
            y2="137"
            stroke={c.needle}
            strokeWidth="2"
            strokeLinecap="round"
            style={{ transformOrigin: `${cx}px 152px`, animationDelay: `${-i * 0.35 * LOOP_SECONDS}s` }}
          />
          <circle cx={cx} cy="152" r="2.8" fill={url("rivet")} />
          <path
            d={`M${cx - 15} ${146} A17 17 0 0 1 ${cx + 6} ${135}`}
            fill="none"
            stroke="#fff"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.55"
          />
        </g>
      ))}

      {/* Glow behind the scroll */}
      <ellipse className="sm-anim sm-pulse" cx="200" cy="240" rx="72" ry="52" fill={url("glow")} />

      {/* Paper slot */}
      <rect x="152" y="198" width="96" height="12" rx="6" fill="#1a0f06" stroke={c.brassDeep} strokeWidth="1" />
      <rect x="154" y="208" width="92" height="2.5" rx="1.2" fill={c.brassHighlight} opacity="0.6" />

      {/* The paper scroll, with writing that feeds out each loop */}
      <rect x="166" y="204" width="68" height="70" fill={url("paper")} />
      <rect x="166" y="204" width="68" height="12" fill={url("paperTop")} />
      <g clipPath={url("clip")}>
        <g className="sm-anim sm-feed">
          {SCROLL_LINES.map(([x, len], i) => (
            <line
              key={i}
              x1={x}
              x2={x + len}
              y1={204 + i * LINE_GAP - LINE_GAP}
              y2={204 + i * LINE_GAP - LINE_GAP}
              stroke={c.ink}
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.5"
            />
          ))}
        </g>
      </g>
      {/* Curled end of the scroll resting on the plinth */}
      <path d="M162 270 Q200 264 238 270 L238 280 Q200 292 162 280 Z" fill={url("paper")} stroke={c.paperShadow} strokeWidth="1" />
      <path d="M164 278 Q200 288 236 278" fill="none" stroke="#000" strokeOpacity="0.12" strokeWidth="2" />

      {/* Floating sparkles and pages */}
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
            {p.kind === "spark" ? (
              <>
                <circle r="7" fill={url("glow")} />
                <path d={SPARK_PATH} fill={c.spark} />
              </>
            ) : (
              <g>
                <path d="M-7 -9 L5 -9 L7 -7 L7 9 L-7 9 Z" fill={c.paperLight} stroke={c.paperShadow} strokeWidth="0.8" />
                <path d="M5 -9 L5 -7 L7 -7" fill={c.paperShadow} />
                <line x1="-4" x2="4" y1="-4" y2="-4" stroke={c.ink} strokeWidth="1" opacity="0.45" />
                <line x1="-4" x2="3" y1="0" y2="0" stroke={c.ink} strokeWidth="1" opacity="0.45" />
                <line x1="-4" x2="4" y1="4" y2="4" stroke={c.ink} strokeWidth="1" opacity="0.45" />
              </g>
            )}
          </g>
        </g>
      ))}
    </svg>
  );
}
