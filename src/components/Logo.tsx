const COLORS = ['#ffd27a', '#3fa9ff', '#9a6bff', '#ff5a4a', '#3fe08f']

function arc(r: number, a0: number, a1: number) {
  const p = (a: number) => `${(60 + r * Math.cos(a)).toFixed(2)} ${(60 + r * Math.sin(a)).toFixed(2)}`
  return `M ${p(a0)} A ${r} ${r} 0 0 1 ${p(a1)}`
}

/** Emblema de Serio 2: anillo de cinco colores girando alrededor de un destello. */
export function Logo({ size = 72 }: { size?: number }) {
  const seg = (Math.PI * 2) / 5
  const gap = 0.26
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <linearGradient id="logo-star" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff6dc" />
          <stop offset="0.5" stopColor="#ffd27a" />
          <stop offset="1" stopColor="#ff4fa3" />
        </linearGradient>
        <filter id="logo-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g className="logo-ring" filter="url(#logo-glow)">
        {COLORS.map((c, i) => (
          <path
            key={c}
            d={arc(44, -Math.PI / 2 + i * seg + gap / 2, -Math.PI / 2 + (i + 1) * seg - gap / 2)}
            stroke={c}
            strokeWidth="9"
            strokeLinecap="round"
            fill="none"
          />
        ))}
      </g>
      <path
        className="logo-star"
        filter="url(#logo-glow)"
        fill="url(#logo-star)"
        d="M60 32c1.800 15.500 12.500 26.200 28 28-15.500 1.800-26.200 12.500-28 28-1.800-15.500-12.500-26.200-28-28 15.500-1.800 26.200-12.500 28-28Z"
      />
    </svg>
  )
}
