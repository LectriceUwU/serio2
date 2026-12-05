import type { ReactNode } from 'react'

const P: Record<string, ReactNode> = {
  home: (
    <>
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5.5 10v9.5h13V10" />
    </>
  ),
  heart: <path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2Z" />,
  trophy: (
    <>
      <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
      <path d="M8 6H4.5a3 3 0 0 0 3.6 3.9M16 6h3.500a3 3 0 0 1-3.6 3.9M12 13v4M8.500 20h7M9.500 17h5" />
    </>
  ),
  cards: (
    <>
      <rect x="4.500" y="5" width="11" height="15" rx="2" />
      <path d="M9 5V4.200a1.200 1.200 0 0 1 1.500-1.100l7.900 2a1.500 1.500 0 0 1 1.100 1.800l-2.600 10.300" />
    </>
  ),
  crown: <path d="M4 8l4 4 4-7 4 7 4-4-1.500 10h-13L4 8Z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="M5 12.500 10 17.500 19.500 7" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20.500 20.500 16 16" />
    </>
  ),
  share: (
    <>
      <path d="M12 15V4M8 7.500 12 4l4 3.500" />
      <path d="M5 12v6.500A1.500 1.500 0 0 0 6.500 20h11a1.500 1.500 0 0 0 1.500-1.500V12" />
    </>
  ),
  dice: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3.500" />
      <circle cx="8.700" cy="8.700" r="0.900" fill="currentColor" />
      <circle cx="15.300" cy="15.300" r="0.900" fill="currentColor" />
      <circle cx="12" cy="12" r="0.900" fill="currentColor" />
    </>
  ),
  coin: (
    <>
      <circle cx="12" cy="12" r="8.500" />
      <circle cx="12" cy="12" r="4.500" />
    </>
  ),
  refresh: (
    <>
      <path d="M4.500 12a7.500 7.500 0 0 1 13-5.100L20 9M20 4.500V9h-4.500" />
      <path d="M19.500 12a7.500 7.500 0 0 1-13 5.100L4 15M4 19.500V15h4.500" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
      <circle cx="16" cy="7" r="2.500" />
      <circle cx="8" cy="17" r="2.500" />
    </>
  ),
  trash: <path d="M5 7h14M9.500 7V4.500h5V7M7 7l.8 12.500h8.400L17 7" />,
  right: <path d="M9 5l7 7-7 7" />,
  left: <path d="M15 5l-7 7 7 7" />,
  users: (
    <>
      <circle cx="9" cy="7.500" r="3.500" />
      <path d="M2.500 20a6.500 6.500 0 0 1 13 0M16 4.200a3.500 3.500 0 0 1 0 6.600M18 14.300a6.500 6.500 0 0 1 3.500 5.700" />
    </>
  ),
  skull: (
    <>
      <path d="M12 3.500a7.500 7.500 0 0 0-4.500 13.500V20h9v-3A7.500 7.500 0 0 0 12 3.500Z" />
      <circle cx="9.200" cy="11.500" r="1.300" fill="currentColor" />
      <circle cx="14.800" cy="11.500" r="1.300" fill="currentColor" />
      <path d="M10.500 20v-2M13.500 20v-2" />
    </>
  ),
  swords: (
    <>
      <path d="M4 4l10 10M4 4v3.500M4 4h3.500M20 4 10 14M20 4v3.500M20 4h-3.500" />
      <path d="M6 15l3 3M4.500 19.500 7.500 16.500M18 15l-3 3M19.500 19.500l-3-3" />
    </>
  ),
  download: <path d="M12 4v11M8 11.500l4 3.500 4-3.500M5 19.500h14" />,
  upload: <path d="M12 15V4M8 7.500 12 4l4 3.500M5 19.500h14" />,
  spark: <path d="M12 3c.6 4.600 3.400 7.400 9 9-5.600 1.600-8.400 4.400-9 9-.6-4.600-3.400-7.400-9-9 5.600-1.600 8.400-4.400 9-9Z" />,
  layers: <path d="M12 4 3.500 8.500 12 13l8.500-4.500L12 4ZM3.500 13 12 17.500 20.500 13" />,
  shuffle: (
    <>
      <path d="M4 7h3.500c5 0 5 10 10 10H20M4 17h3.500c1.600 0 2.700-1 3.600-2.400M13.900 9.400C14.800 8 15.900 7 17.500 7H20" />
      <path d="M17.500 4.500 20 7l-2.500 2.500M17.500 14.500 20 17l-2.500 2.500" />
    </>
  ),
  edit: <path d="M4 20h4L19 9l-4-4L4 16v4ZM13.500 6.500l4 4" />,
  play: <path d="M7 4.500v15l12-7.500-12-7.500Z" />,
  flag: <path d="M5 21V4M5 4.500h12l-2.500 4 2.500 4H5" />,
  expand: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  rotate: <path d="M4 12a8 8 0 0 1 14-5.300L20 9M20 4v5h-5M20 12a8 8 0 0 1-8 8" />,
  link: (
    <>
      <path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1" />
    </>
  ),
  drop: <path d="M12 3.500s6 6.300 6 10.500a6 6 0 0 1-12 0c0-4.200 6-10.500 6-10.500Z" />,
  external: <path d="M14 4h6v6M20 4l-9 9M18 14v4.500a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 4 18.500v-11A1.500 1.500 0 0 1 5.500 6H10" />,
  copy: (
    <>
      <rect x="8.500" y="8.500" width="11" height="11" rx="2" />
      <path d="M15.500 8.500V6a1.500 1.500 0 0 0-1.500-1.500H6A1.500 1.500 0 0 0 4.500 6v8A1.500 1.500 0 0 0 6 15.500h2.500" />
    </>
  ),
  book: <path d="M5 4.500h10.500A2.500 2.500 0 0 1 18 7v12.500H7.500A2.500 2.500 0 0 1 5 17V4.500ZM5 17a2.500 2.500 0 0 1 2.500-2.500H18M9 8.500h5" />,
  bolt: <path d="M13.500 3 5 13.500h6l-1 7.500L19 10.500h-6l.5-7.500Z" />,
  globe: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.6 2.4 3.9 5.2 3.9 8.5s-1.300 6.100-3.900 8.500c-2.600-2.400-3.900-5.200-3.900-8.500S9.400 5.900 12 3.500Z" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.500 20.500a7.500 7.500 0 0 1 15 0" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10.500" width="14" height="10" rx="2.500" />
      <path d="M8 10.500V8a4 4 0 0 1 8 0v2.500" />
    </>
  ),
  logout: <path d="M14 4.500h3.500A1.500 1.500 0 0 1 19 6v12a1.500 1.500 0 0 1-1.500 1.500H14M10 8l-4 4 4 4M6 12h9" />,
  zoom: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20.500 20.500 16 16M11 8v6M8 11h6" />
    </>
  ),
  undo: <path d="M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11h-3" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.500" />
      <path d="M12 7.500V12l3 2" />
    </>
  ),
}

export type IconName = keyof typeof P

export function Icon({ name, size = 22, stroke = 1.8, className }: { name: string; size?: number; stroke?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {P[name]}
    </svg>
  )
}
