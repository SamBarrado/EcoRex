// One group of fractures per tap, drawn over the pack art (same 2:3 box). They
// start at the egg and spread towards the edges, mostly in the upper two thirds:
// that is what stays on screen when the pack is brought close.
const CRACKS: string[][] = [
  ["M51 44 L46 52 L53 59 L44 67 L48 76 L41 85", "M46 52 L36 55 L30 50"],
  ["M51 44 L60 38 L56 28 L66 21 L63 12", "M53 59 L64 63 L70 74 L84 77", "M60 38 L74 42 L85 35"],
  [
    "M51 44 L39 38 L38 26 L27 19 L21 10",
    "M44 67 L31 73 L27 86 L15 92",
    "M48 76 L57 88 L52 101 L62 114 L58 132",
    "M70 74 L73 92 L85 104",
    "M36 55 L24 62 L13 58",
  ],
];

export function PackCracks({ taps }: { taps: number }) {
  return (
    <svg className="envelope-cracks" viewBox="0 0 100 150" preserveAspectRatio="none" aria-hidden="true">
      {CRACKS.slice(0, taps).map((paths, i) => (
        <g key={i} className="envelope-crack is-on">
          {paths.map((d) => (
            <g key={d}>
              <path className="envelope-crack-glow" d={d} pathLength={1} />
              <path className="envelope-crack-core" d={d} pathLength={1} />
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
}
