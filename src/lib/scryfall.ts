/* Cliente mínimo de la API pública de Scryfall (https://scryfall.com/docs/api).
   Precios en EUR: tendencia de Cardmarket que publica Scryfall (se actualiza una vez al día). */

const API = 'https://api.scryfall.com'

export interface CardLite {
  id: string
  oracleId?: string
  name: string
  /** nombre impreso en otro idioma, si la búsqueda lo encontró así */
  localName?: string
  set: string
  setName: string
  cn: string
  rarity: string
  typeLine: string
  manaCost: string
  cmc: number
  colors: string[]
  identity: string[]
  oracle: string
  img: string
  imgSmall: string
  art: string
  artist?: string
  eur: number | null
  eurFoil: number | null
  usd: number | null
  legal?: Record<string, string>
  cardmarket?: string
  scryfall?: string
  pricedAt: number
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = any

const num = (v: unknown) => (v == null || v === '' ? null : Number(v))

export function toLite(c: Raw): CardLite {
  const face = c.image_uris ? c : (c.card_faces?.[0] ?? c)
  const faces: Raw[] = c.card_faces ?? []
  const imgs = face.image_uris ?? {}
  const oracle =
    c.oracle_text ?? faces.map((f) => `${f.name}\n${f.oracle_text ?? ''}`).join('\n\n— // —\n\n')
  const KEEP = ['standard', 'pioneer', 'modern', 'legacy', 'vintage', 'commander', 'pauper']
  const legal: Record<string, string> = {}
  for (const k of KEEP) if (c.legalities?.[k]) legal[k] = c.legalities[k]
  return {
    id: c.id,
    oracleId: c.oracle_id ?? faces[0]?.oracle_id,
    name: c.name,
    localName: c.printed_name ?? faces[0]?.printed_name,
    set: c.set,
    setName: c.set_name,
    cn: c.collector_number,
    rarity: c.rarity,
    typeLine: c.type_line ?? faces[0]?.type_line ?? '',
    manaCost: c.mana_cost ?? faces[0]?.mana_cost ?? '',
    cmc: c.cmc ?? 0,
    colors: c.colors ?? faces[0]?.colors ?? [],
    identity: c.color_identity ?? [],
    oracle,
    img: imgs.normal ?? imgs.large ?? '',
    imgSmall: imgs.small ?? imgs.normal ?? '',
    art: imgs.art_crop ?? imgs.normal ?? '',
    artist: c.artist,
    eur: num(c.prices?.eur),
    eurFoil: num(c.prices?.eur_foil),
    usd: num(c.prices?.usd),
    legal,
    cardmarket: c.purchase_uris?.cardmarket,
    scryfall: c.scryfall_uri,
    pricedAt: Date.now(),
  }
}

// Scryfall pide ir con calma: una petición cada ~100 ms como máximo.
let queue: Promise<unknown> = Promise.resolve()
function throttled<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn)
  queue = run.then(
    () => new Promise((r) => setTimeout(r, 110)),
    () => new Promise((r) => setTimeout(r, 110)),
  )
  return run
}

async function get(url: string, signal?: AbortSignal): Promise<Raw | null> {
  return throttled(async () => {
    const res = await fetch(url, { signal, headers: { Accept: 'application/json' } })
    if (res.status === 404) return null
    if (!res.ok) throw new Error(`Scryfall respondió ${res.status}`)
    return res.json()
  })
}

async function post(url: string, body: unknown, signal?: AbortSignal): Promise<Raw> {
  return throttled(async () => {
    const res = await fetch(url, {
      method: 'POST',
      signal,
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!res.ok) throw new Error(`Scryfall respondió ${res.status}`)
    return res.json()
  })
}

export type SortKey = 'name' | 'eur' | 'edhrec' | 'released' | 'cmc'

export interface SearchResult {
  cards: CardLite[]
  total: number
  next: string | null
}

const EMPTY: SearchResult = { cards: [], total: 0, next: null }

function buildQuery(text: string, colors: string[]) {
  let q = text.trim()
  if (colors.includes('C')) q += ' c:c'
  else if (colors.length) q += ` c>=${colors.join('').toLowerCase()}`
  return q.trim()
}

/** Búsqueda principal. Si no hay resultados en inglés, reintenta buscando por nombre impreso en español. */
export async function searchCards(
  text: string,
  opts: { colors?: string[]; order?: SortKey; signal?: AbortSignal } = {},
): Promise<SearchResult> {
  const q = buildQuery(text, opts.colors ?? [])
  if (!q) return EMPTY
  const order = opts.order ?? 'name'
  const dir = order === 'eur' || order === 'released' ? 'desc' : 'auto'
  const base = `${API}/cards/search?order=${order}&dir=${dir}&q=`
  const first = await get(base + encodeURIComponent(q), opts.signal)
  if (first?.data?.length) return { cards: first.data.map(toLite), total: first.total_cards ?? first.data.length, next: first.next_page ?? null }

  // Respaldo en español: localiza la carta por su nombre impreso y recupera la edición con precio.
  const es = await get(base + encodeURIComponent(`${q} lang:es`) + '&include_multilingual=true', opts.signal)
  if (!es?.data?.length) return EMPTY
  const local = new Map<string, string>()
  for (const c of es.data as Raw[]) {
    const oid = c.oracle_id ?? c.card_faces?.[0]?.oracle_id
    if (oid && !local.has(oid)) local.set(oid, c.printed_name ?? c.card_faces?.[0]?.printed_name ?? c.name)
  }
  const ids = [...local.keys()].slice(0, 75)
  const col = await post(`${API}/cards/collection`, { identifiers: ids.map((oracle_id) => ({ oracle_id })) }, opts.signal)
  const cards: CardLite[] = (col.data as Raw[]).map((c) => ({ ...toLite(c), localName: local.get(c.oracle_id) }))
  return { cards, total: cards.length, next: null }
}

export async function fetchPage(url: string, signal?: AbortSignal): Promise<SearchResult> {
  const res = await get(url, signal)
  if (!res?.data) return EMPTY
  return { cards: res.data.map(toLite), total: res.total_cards ?? 0, next: res.next_page ?? null }
}

export async function randomCard(query = ''): Promise<CardLite | null> {
  const res = await get(`${API}/cards/random${query ? `?q=${encodeURIComponent(query)}` : ''}`)
  return res ? toLite(res) : null
}

/** Otras ediciones de la misma carta, ordenadas de más reciente a más antigua. */
export async function printings(card: CardLite, signal?: AbortSignal): Promise<CardLite[]> {
  if (!card.oracleId) return []
  const res = await get(
    `${API}/cards/search?order=released&unique=prints&q=${encodeURIComponent(`oracleid:${card.oracleId} game:paper`)}`,
    signal,
  )
  return res?.data ? (res.data as Raw[]).map(toLite) : []
}

/** Recupera cartas por id de Scryfall (para refrescar precios). */
export async function cardsByIds(ids: string[]): Promise<CardLite[]> {
  const out: CardLite[] = []
  for (let i = 0; i < ids.length; i += 75) {
    const res = await post(`${API}/cards/collection`, { identifiers: ids.slice(i, i + 75).map((id) => ({ id })) })
    out.push(...(res.data as Raw[]).map(toLite))
  }
  return out
}

export interface ParsedLine {
  qty: number
  name: string
  board: 'main' | 'side'
}

/** Interpreta una lista de mazo en texto ("4 Lightning Bolt", "1x Sol Ring (C21) 263", "Sideboard"...). */
export function parseDeckList(text: string): ParsedLine[] {
  const out: ParsedLine[] = []
  let board: 'main' | 'side' = 'main'
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    if (/^(sideboard|banquillo|side)\b:?$/i.test(line)) {
      board = 'side'
      continue
    }
    if (/^(deck|mazo|main|mainboard|commander|comandante|companion)\b:?$/i.test(line)) {
      board = 'main'
      continue
    }
    if (line.startsWith('//') || line.startsWith('#')) continue
    const m = line.match(/^(?:SB:\s*)?(\d+)\s*x?\s+(.+)$/i)
    const qty = m ? parseInt(m[1], 10) : 1
    let name = (m ? m[2] : line).trim()
    name = name.replace(/\s+\([A-Za-z0-9]{2,6}\)(\s+\S+)?\s*(\*F\*)?$/, '').trim()
    if (!name) continue
    out.push({ qty, name, board: /^SB:/i.test(line) ? 'side' : board })
  }
  return out
}

export async function cardsByNames(lines: ParsedLine[]): Promise<{ found: { line: ParsedLine; card: CardLite }[]; missing: string[] }> {
  const found: { line: ParsedLine; card: CardLite }[] = []
  const missing: string[] = []
  for (let i = 0; i < lines.length; i += 75) {
    const chunk = lines.slice(i, i + 75)
    const res = await post(`${API}/cards/collection`, { identifiers: chunk.map((l) => ({ name: l.name.split(' // ')[0] })) })
    const cards: CardLite[] = (res.data as Raw[]).map(toLite)
    const byName = new Map<string, CardLite>()
    for (const c of cards) {
      byName.set(c.name.toLowerCase(), c)
      byName.set(c.name.split(' // ')[0].toLowerCase(), c)
    }
    for (const line of chunk) {
      const card = byName.get(line.name.toLowerCase()) ?? byName.get(line.name.split(' // ')[0].toLowerCase())
      if (card) found.push({ line, card })
      else missing.push(line.name)
    }
  }
  return { found, missing }
}

/** Convierte "{2}{U}{U}" en la lista de símbolos ["2","U","U"]. */
export function manaSymbols(cost: string): string[] {
  return [...cost.matchAll(/\{([^}]+)\}/g)].map((m) => m[1].replace('/', ''))
}

export const symbolUrl = (sym: string) => `https://svgs.scryfall.io/card-symbols/${encodeURIComponent(sym)}.svg`

export const RARITY_ES: Record<string, string> = {
  common: 'Común',
  uncommon: 'Infrecuente',
  rare: 'Rara',
  mythic: 'Mítica',
  special: 'Especial',
  bonus: 'Bonus',
}

export const LEGAL_ES: Record<string, string> = {
  standard: 'Standard',
  pioneer: 'Pioneer',
  modern: 'Modern',
  legacy: 'Legacy',
  vintage: 'Vintage',
  commander: 'Commander',
  pauper: 'Pauper',
}
