import type { ThemeKey } from './themes'
import { shuffle, uid } from './util'

export type TFormat = 'liga' | 'suizo' | 'eliminacion'

export interface TPlayer {
  id: string
  name: string
  theme: ThemeKey
}

export interface TMatch {
  id: string
  a: string | null
  /** null = descanso (bye) para `a` */
  b: string | null
  wa: number
  wb: number
  done: boolean
}

export interface TRound {
  n: number
  matches: TMatch[]
}

export interface Tournament {
  id: string
  name: string
  format: TFormat
  bestOf: 1 | 3
  players: TPlayer[]
  rounds: TRound[]
  totalRounds: number
  createdAt: number
  finishedAt?: number
  championId?: string
}

export const FORMAT_INFO: Record<TFormat, { name: string; desc: string }> = {
  liga: { name: 'Liga', desc: 'Todos contra todos. Gana quien sume más puntos.' },
  suizo: { name: 'Suizo', desc: 'Rondas emparejadas por puntuación. Nadie queda eliminado.' },
  eliminacion: { name: 'Eliminatoria', desc: 'Cuadro directo: quien pierde, fuera.' },
}

const winsNeeded = (bestOf: 1 | 3) => (bestOf === 3 ? 2 : 1)

function mkMatch(a: string | null, b: string | null, bestOf: 1 | 3): TMatch {
  const bye = b === null
  return { id: uid(), a, b, wa: bye ? winsNeeded(bestOf) : 0, wb: 0, done: bye }
}

/* ---------- Liga (método del círculo) ---------- */
function roundRobin(ids: string[], bestOf: 1 | 3): TRound[] {
  const list: (string | null)[] = [...ids]
  if (list.length % 2 === 1) list.push(null)
  const n = list.length
  const rounds: TRound[] = []
  for (let r = 0; r < n - 1; r++) {
    const matches: TMatch[] = []
    for (let i = 0; i < n / 2; i++) {
      const x = list[i]
      const y = list[n - 1 - i]
      if (x === null && y === null) continue
      if (x === null) matches.push(mkMatch(y, null, bestOf))
      else if (y === null) matches.push(mkMatch(x, null, bestOf))
      else matches.push(r % 2 === 0 ? mkMatch(x, y, bestOf) : mkMatch(y, x, bestOf))
    }
    rounds.push({ n: r + 1, matches })
    // rota todos menos el primero
    list.splice(1, 0, list.pop()!)
  }
  return rounds
}

/* ---------- Clasificación ---------- */
export interface Standing {
  id: string
  name: string
  theme: ThemeKey
  played: number
  w: number
  d: number
  l: number
  points: number
  gw: number
  gl: number
  omw: number
  rank: number
}

export function standings(t: Tournament): Standing[] {
  const map = new Map<string, Standing & { opps: string[] }>()
  for (const p of t.players)
    map.set(p.id, { ...p, played: 0, w: 0, d: 0, l: 0, points: 0, gw: 0, gl: 0, omw: 0, rank: 0, opps: [] })

  for (const r of t.rounds)
    for (const m of r.matches) {
      if (!m.done || !m.a) continue
      const A = map.get(m.a)
      const B = m.b ? map.get(m.b) : undefined
      if (!A) continue
      if (!m.b) {
        A.played++
        A.w++
        A.points += 3
        A.gw += m.wa
        continue
      }
      if (!B) continue
      A.played++
      B.played++
      A.gw += m.wa
      A.gl += m.wb
      B.gw += m.wb
      B.gl += m.wa
      A.opps.push(B.id)
      B.opps.push(A.id)
      if (m.wa > m.wb) {
        A.w++
        A.points += 3
        B.l++
      } else if (m.wb > m.wa) {
        B.w++
        B.points += 3
        A.l++
      } else {
        A.d++
        B.d++
        A.points++
        B.points++
      }
    }

  const mwp = (s: Standing) => (s.played ? Math.max(1 / 3, s.points / (s.played * 3)) : 1 / 3)
  for (const s of map.values()) {
    s.omw = s.opps.length ? s.opps.reduce((acc, id) => acc + mwp(map.get(id)!), 0) / s.opps.length : 0
  }

  const list = [...map.values()].sort(
    (x, y) =>
      y.points - x.points ||
      y.omw - x.omw ||
      y.gw - y.gl - (x.gw - x.gl) ||
      y.gw - x.gw ||
      x.name.localeCompare(y.name),
  )
  return list.map(({ opps: _opps, ...s }, i) => ({ ...s, rank: i + 1 }))
}

/* ---------- Suizo ---------- */
function playedPairs(t: Tournament): Set<string> {
  const set = new Set<string>()
  for (const r of t.rounds) for (const m of r.matches) if (m.a && m.b) set.add([m.a, m.b].sort().join('|'))
  return set
}

function hadBye(t: Tournament): Set<string> {
  const set = new Set<string>()
  for (const r of t.rounds) for (const m of r.matches) if (m.a && !m.b) set.add(m.a)
  return set
}

function pairUp(ids: string[], played: Set<string>): [string, string][] | null {
  if (ids.length === 0) return []
  const [first, ...rest] = ids
  for (let i = 0; i < rest.length; i++) {
    const opp = rest[i]
    if (played.has([first, opp].sort().join('|'))) continue
    const sub = pairUp(
      rest.filter((_, j) => j !== i),
      played,
    )
    if (sub) return [[first, opp], ...sub]
  }
  return null
}

function swissRound(t: Tournament): TRound {
  const n = t.rounds.length + 1
  let order = n === 1 ? shuffle(t.players.map((p) => p.id)) : standings(t).map((s) => s.id)
  const matches: TMatch[] = []
  let byeId: string | null = null
  if (order.length % 2 === 1) {
    const byes = hadBye(t)
    byeId = [...order].reverse().find((id) => !byes.has(id)) ?? order[order.length - 1]
    order = order.filter((id) => id !== byeId)
  }
  const played = playedPairs(t)
  // intenta sin repetir enfrentamientos; si es imposible, permite repetir
  const pairs = pairUp(order, played) ?? pairUp(order, new Set()) ?? []
  for (const [a, b] of pairs) matches.push(mkMatch(a, b, t.bestOf))
  if (byeId) matches.push(mkMatch(byeId, null, t.bestOf))
  return { n, matches }
}

/* ---------- Eliminatoria ---------- */
function firstElimRound(ids: string[], bestOf: 1 | 3): TRound {
  const order = shuffle(ids)
  let size = 1
  while (size < order.length) size *= 2
  const byes = size - order.length
  // Reparte los descansos por el cuadro para que no se crucen entre sí en la siguiente ronda
  const slots: TMatch[] = []
  const byePlayers = order.slice(0, byes)
  const rest = order.slice(byes)
  const real: TMatch[] = []
  for (let i = 0; i < rest.length; i += 2) real.push(mkMatch(rest[i], rest[i + 1], bestOf))
  const byeMatches = byePlayers.map((id) => mkMatch(id, null, bestOf))
  while (real.length || byeMatches.length) {
    if (byeMatches.length) slots.push(byeMatches.shift()!)
    if (real.length) slots.push(real.shift()!)
  }
  return { n: 1, matches: slots }
}

export const matchWinner = (m: TMatch): string | null => {
  if (!m.done) return null
  if (!m.b) return m.a
  if (m.wa === m.wb) return null
  return m.wa > m.wb ? m.a : m.b
}

function nextElimRound(t: Tournament): TRound {
  const last = t.rounds[t.rounds.length - 1]
  const winners = last.matches.map(matchWinner).filter(Boolean) as string[]
  const matches: TMatch[] = []
  for (let i = 0; i < winners.length; i += 2) matches.push(mkMatch(winners[i], winners[i + 1] ?? null, t.bestOf))
  return { n: last.n + 1, matches }
}

/* ---------- API ---------- */
export function createTournament(name: string, format: TFormat, players: TPlayer[], bestOf: 1 | 3): Tournament {
  const ids = shuffle(players.map((p) => p.id))
  const base: Tournament = {
    id: uid(),
    name: name.trim() || 'Torneo sin nombre',
    format,
    bestOf,
    players,
    rounds: [],
    totalRounds: 0,
    createdAt: Date.now(),
  }
  if (format === 'liga') {
    base.rounds = roundRobin(ids, bestOf)
    base.totalRounds = base.rounds.length
  } else if (format === 'suizo') {
    base.totalRounds = Math.max(1, Math.min(Math.ceil(Math.log2(players.length)), players.length - 1 || 1))
    base.rounds = [swissRound(base)]
  } else {
    base.totalRounds = Math.max(1, Math.ceil(Math.log2(players.length)))
    base.rounds = [firstElimRound(ids, bestOf)]
  }
  return refreshStatus(base)
}

export const roundComplete = (r: TRound) => r.matches.every((m) => m.done)

export const canAdvance = (t: Tournament) =>
  t.format !== 'liga' &&
  t.rounds.length < t.totalRounds &&
  t.rounds.length > 0 &&
  roundComplete(t.rounds[t.rounds.length - 1])

export function advance(t: Tournament): Tournament {
  if (!canAdvance(t)) return t
  const next = t.format === 'suizo' ? swissRound(t) : nextElimRound(t)
  return refreshStatus({ ...t, rounds: [...t.rounds, next] })
}

/** Solo se pueden editar resultados de la última ronda en suizo/eliminatoria (las siguientes dependen de ella). */
export const roundEditable = (t: Tournament, roundN: number) => t.format === 'liga' || roundN === t.rounds.length

export function setResult(t: Tournament, matchId: string, wa: number, wb: number, done: boolean): Tournament {
  const rounds = t.rounds.map((r) => ({
    ...r,
    matches: r.matches.map((m) => (m.id === matchId && m.b ? { ...m, wa, wb, done } : m)),
  }))
  return refreshStatus({ ...t, rounds })
}

export function refreshStatus(t: Tournament): Tournament {
  const allDone = t.rounds.length >= t.totalRounds && t.rounds.every(roundComplete)
  if (!allDone) return { ...t, finishedAt: undefined, championId: undefined }
  let championId: string | undefined
  if (t.format === 'eliminacion') {
    const final = t.rounds[t.rounds.length - 1].matches[0]
    championId = (final && matchWinner(final)) ?? undefined
  } else {
    championId = standings(t)[0]?.id
  }
  return { ...t, finishedAt: t.finishedAt ?? Date.now(), championId }
}

export function roundName(t: Tournament, r: TRound): string {
  if (t.format !== 'eliminacion') return `Ronda ${r.n}`
  const left = t.totalRounds - r.n
  if (left === 0) return 'Final'
  if (left === 1) return 'Semifinales'
  if (left === 2) return 'Cuartos'
  if (left === 3) return 'Octavos'
  return `Ronda ${r.n}`
}

export const playerOf = (t: Tournament, id: string | null) => (id ? t.players.find((p) => p.id === id) : undefined)

export function progress(t: Tournament): number {
  const total =
    t.format === 'liga'
      ? t.rounds.reduce((a, r) => a + r.matches.length, 0)
      : Math.max(1, t.totalRounds) * Math.max(1, t.rounds[0]?.matches.length ?? 1)
  const done = t.rounds.reduce((a, r) => a + r.matches.filter((m) => m.done).length, 0)
  if (t.finishedAt) return 1
  return Math.min(0.97, done / Math.max(1, total))
}

export function standingsText(t: Tournament): string {
  const st = standings(t)
  const medal = ['🥇', '🥈', '🥉']
  const lines = st.map(
    (s, i) => `${medal[i] ?? `${i + 1}.`} ${s.name} — ${s.points} pts (${s.w}-${s.d}-${s.l})`,
  )
  const head = `🏆 ${t.name} · ${FORMAT_INFO[t.format].name}${t.finishedAt ? ' · Finalizado' : ` · Ronda ${t.rounds.length}/${t.totalRounds}`}`
  const champ = t.championId ? `\n👑 Campeón: ${playerOf(t, t.championId)?.name}` : ''
  return `${head}\n\n${lines.join('\n')}${champ}\n\n— Serio 2`
}
