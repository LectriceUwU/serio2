export type ThemeKey = 'sol' | 'marea' | 'abismo' | 'ascua' | 'bosque' | 'eter' | 'rosa' | 'acero'

export interface Theme {
  key: ThemeKey
  name: string
  /** color claro (brillos, texto de acento) */
  a: string
  /** color medio */
  b: string
  /** color profundo */
  c: string
}

export const THEMES: Record<ThemeKey, Theme> = {
  sol: { key: 'sol', name: 'Sol', a: '#ffe08a', b: '#e59a1f', c: '#6b3a05' },
  marea: { key: 'marea', name: 'Marea', a: '#7cc4ff', b: '#2470ee', c: '#0a1f6b' },
  abismo: { key: 'abismo', name: 'Abismo', a: '#c3a3ff', b: '#6f3df0', c: '#200a52' },
  ascua: { key: 'ascua', name: 'Ascua', a: '#ffa07a', b: '#ee3f2c', c: '#5c0a12' },
  bosque: { key: 'bosque', name: 'Bosque', a: '#8df0b3', b: '#17a35f', c: '#053d27' },
  eter: { key: 'eter', name: 'Éter', a: '#8ff3ee', b: '#12a5b8', c: '#063a4d' },
  rosa: { key: 'rosa', name: 'Rosa', a: '#ffa3cf', b: '#e8338c', c: '#570b3a' },
  acero: { key: 'acero', name: 'Acero', a: '#dfe6f5', b: '#7c88a8', c: '#252b3f' },
}

export const THEME_KEYS = Object.keys(THEMES) as ThemeKey[]

export const themeVars = (key: ThemeKey) => {
  const t = THEMES[key] ?? THEMES.abismo
  return { '--ta': t.a, '--tb': t.b, '--tc': t.c } as React.CSSProperties
}

export const nextTheme = (key: ThemeKey): ThemeKey => THEME_KEYS[(THEME_KEYS.indexOf(key) + 1) % THEME_KEYS.length]
