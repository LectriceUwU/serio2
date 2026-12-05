import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { CardLite } from './lib/scryfall'
import { THEME_KEYS, type ThemeKey } from './lib/themes'
import { advance, createTournament, setResult, type TFormat, type TPlayer, type Tournament } from './lib/tournament'
import { uid } from './lib/util'

/* ---------- Tipos ---------- */
export interface Player {
  id: string
  name: string
  theme: ThemeKey
}

export interface Seat {
  id: string
  playerId?: string
  name: string
  theme: ThemeKey
  life: number
  poison: number
  /** daño de comandante recibido, por asiento de origen */
  cmd: Record<string, number>
}

export type Facing = 'mesa' | 'pantalla'

export interface Game {
  seats: Seat[]
  startLife: number
  startedAt: number
  /** si la partida cuenta para el ranking del grupo */
  ranked: boolean
}

/** Mazo de planos en juego (Planechase) */
export interface Planar {
  mode: 'clasico' | 'custom'
  /** ids por salir, en orden */
  deck: string[]
  current: string | null
  /** ids ya visitados, el más reciente al final */
  seen: string[]
  total: number
  /** tiradas del dado planar en el turno actual */
  rolls: number
  counters: number
}

export interface GameRecord {
  id: string
  date: number
  startLife: number
  players: { playerId?: string; name: string; theme: ThemeKey; life: number }[]
  /** índice del ganador dentro de `players` */
  winner: number
  /** false = amistosa: queda en el historial pero no mueve el ranking */
  ranked?: boolean
}

export interface CollectionEntry {
  card: CardLite
  qty: number
  foil: number
  addedAt: number
}

export type Board = 'main' | 'side' | 'cmd'

export interface DeckCard {
  card: CardLite
  qty: number
  board: Board
}

export interface Deck {
  id: string
  name: string
  format: string
  cards: DeckCard[]
  createdAt: number
  updatedAt: number
}

export interface SeatConfig {
  playerId?: string
  name: string
  theme: ThemeKey
}

interface State {
  players: Player[]
  game: Game | null
  facing: Facing
  history: GameRecord[]
  tournaments: Tournament[]
  collection: Record<string, CollectionEntry>
  decks: Deck[]
  /** id del jugador con la sesión iniciada en este dispositivo */
  session: string | null
  /** ajuste manual de Elo por jugador (lo fija el administrador) */
  eloAdjust: Record<string, number>
  planar: Planar | null
  planePhenomena: boolean
  customPlanes: string[]

  login: (name: string) => Player | null
  logout: () => void
  setEloAdjust: (playerId: string, delta: number | null) => void

  startPlanar: (ids: string[], mode: Planar['mode']) => void
  planeswalk: () => void
  planarBack: () => void
  planarRoll: (reset?: boolean) => void
  planarCounters: (delta: number) => void
  endPlanar: () => void
  setPlanePhenomena: (on: boolean) => void
  setCustomPlanes: (ids: string[]) => void

  addPlayer: (name: string, theme?: ThemeKey) => Player
  updatePlayer: (id: string, patch: Partial<Omit<Player, 'id'>>) => void
  removePlayer: (id: string) => void

  startGame: (seats: SeatConfig[], startLife: number, ranked: boolean) => void
  setRanked: (ranked: boolean) => void
  changeLife: (seatId: string, delta: number) => void
  changePoison: (seatId: string, delta: number) => void
  changeCmd: (seatId: string, fromSeatId: string, delta: number) => void
  patchSeat: (seatId: string, patch: Partial<Pick<Seat, 'name' | 'theme' | 'playerId'>>) => void
  resetGame: () => void
  endGame: (winnerSeatId: string | null) => void
  setFacing: (f: Facing) => void
  removeRecord: (id: string) => void

  newTournament: (name: string, format: TFormat, players: TPlayer[], bestOf: 1 | 3) => Tournament
  setMatchResult: (tid: string, matchId: string, wa: number, wb: number, done: boolean) => void
  advanceTournament: (tid: string) => void
  deleteTournament: (tid: string) => void
  importTournament: (t: Tournament) => void

  addToCollection: (card: CardLite, qty?: number, foil?: boolean) => void
  setCollectionQty: (id: string, qty: number, foil: number) => void
  refreshPrices: (cards: CardLite[]) => void

  createDeck: (name: string, format: string) => Deck
  updateDeck: (id: string, patch: Partial<Pick<Deck, 'name' | 'format'>>) => void
  deleteDeck: (id: string) => void
  addToDeck: (deckId: string, card: CardLite, qty?: number, board?: Board) => void
  setDeckQty: (deckId: string, cardId: string, board: Board, qty: number) => void
  moveDeckCard: (deckId: string, cardId: string, from: Board, to: Board) => void

  importBackup: (data: Partial<State>) => void
  wipe: () => void
}

const freshSeats = (seats: Seat[], startLife: number): Seat[] =>
  seats.map((s) => ({ ...s, life: startLife, poison: 0, cmd: {} }))

const mapSeat = (game: Game | null, seatId: string, fn: (s: Seat) => Seat): Game | null =>
  game ? { ...game, seats: game.seats.map((s) => (s.id === seatId ? fn(s) : s)) } : game

const touchDeck = (decks: Deck[], id: string, fn: (d: Deck) => Deck) =>
  decks.map((d) => (d.id === id ? { ...fn(d), updatedAt: Date.now() } : d))

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      players: [],
      game: null,
      facing: typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches ? 'mesa' : 'pantalla',
      history: [],
      tournaments: [],
      collection: {},
      decks: [],
      session: null,
      eloAdjust: {},
      planar: null,
      planePhenomena: true,
      customPlanes: [],

      login: (name) => {
        if (!name.trim()) return null
        const p = get().addPlayer(name)
        set({ session: p.id })
        return p
      },
      logout: () => set({ session: null }),
      setEloAdjust: (playerId, delta) =>
        set((s) => {
          const eloAdjust = { ...s.eloAdjust }
          if (delta === null || delta === 0) delete eloAdjust[playerId]
          else eloAdjust[playerId] = delta
          return { eloAdjust }
        }),

      startPlanar: (ids, mode) => {
        const deck = [...ids]
        for (let i = deck.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1))
          ;[deck[i], deck[j]] = [deck[j], deck[i]]
        }
        const current = deck.shift() ?? null
        set({ planar: { mode, deck, current, seen: [], total: ids.length, rolls: 0, counters: 0 } })
      },
      planeswalk: () =>
        set((s) => {
          const p = s.planar
          if (!p) return {}
          let deck = [...p.deck]
          let seen = p.current ? [...p.seen, p.current] : [...p.seen]
          if (deck.length === 0) {
            // mazo agotado: se barajan de nuevo los ya visitados (menos el actual)
            deck = seen.filter((id) => id !== p.current)
            for (let i = deck.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1))
              ;[deck[i], deck[j]] = [deck[j], deck[i]]
            }
            seen = p.current ? [p.current] : []
          }
          const current = deck.shift() ?? p.current
          return { planar: { ...p, deck, seen, current, counters: 0 } }
        }),
      planarBack: () =>
        set((s) => {
          const p = s.planar
          if (!p || p.seen.length === 0) return {}
          const seen = [...p.seen]
          const prev = seen.pop()!
          return { planar: { ...p, seen, deck: p.current ? [p.current, ...p.deck] : p.deck, current: prev, counters: 0 } }
        }),
      planarRoll: (reset) => set((s) => (s.planar ? { planar: { ...s.planar, rolls: reset ? 0 : s.planar.rolls + 1 } } : {})),
      planarCounters: (delta) =>
        set((s) => (s.planar ? { planar: { ...s.planar, counters: Math.max(0, s.planar.counters + delta) } } : {})),
      endPlanar: () => set({ planar: null }),
      setPlanePhenomena: (planePhenomena) => set({ planePhenomena }),
      setCustomPlanes: (customPlanes) => set({ customPlanes }),

      addPlayer: (name, theme) => {
        const existing = get().players.find((p) => p.name.toLowerCase() === name.trim().toLowerCase())
        if (existing) return existing
        const used = get().players.map((p) => p.theme)
        const free = THEME_KEYS.find((k) => !used.includes(k)) ?? THEME_KEYS[get().players.length % THEME_KEYS.length]
        const p: Player = { id: uid(), name: name.trim(), theme: theme ?? free }
        set((s) => ({ players: [...s.players, p] }))
        return p
      },
      updatePlayer: (id, patch) =>
        set((s) => ({ players: s.players.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
      removePlayer: (id) =>
        set((s) => {
          const eloAdjust = { ...s.eloAdjust }
          delete eloAdjust[id]
          return { players: s.players.filter((p) => p.id !== id), session: s.session === id ? null : s.session, eloAdjust }
        }),

      startGame: (seats, startLife, ranked) =>
        set({
          game: {
            startLife,
            ranked,
            startedAt: Date.now(),
            seats: seats.map((c) => ({ id: uid(), ...c, life: startLife, poison: 0, cmd: {} })),
          },
        }),
      changeLife: (seatId, delta) => set((s) => ({ game: mapSeat(s.game, seatId, (x) => ({ ...x, life: x.life + delta })) })),
      changePoison: (seatId, delta) =>
        set((s) => ({ game: mapSeat(s.game, seatId, (x) => ({ ...x, poison: Math.max(0, x.poison + delta) })) })),
      changeCmd: (seatId, from, delta) =>
        set((s) => ({
          game: mapSeat(s.game, seatId, (x) => {
            const cur = x.cmd[from] ?? 0
            const next = Math.max(0, cur + delta)
            // el daño de comandante también es daño: baja (o devuelve) la vida a la vez
            return { ...x, cmd: { ...x.cmd, [from]: next }, life: x.life - (next - cur) }
          }),
        })),
      setRanked: (ranked) => set((s) => (s.game ? { game: { ...s.game, ranked } } : {})),
      patchSeat: (seatId, patch) => set((s) => ({ game: mapSeat(s.game, seatId, (x) => ({ ...x, ...patch })) })),
      resetGame: () =>
        set((s) => (s.game ? { game: { ...s.game, startedAt: Date.now(), seats: freshSeats(s.game.seats, s.game.startLife) } } : {})),
      endGame: (winnerSeatId) =>
        set((s) => {
          if (!s.game) return {}
          const idx = s.game.seats.findIndex((x) => x.id === winnerSeatId)
          if (idx < 0) return { game: null }
          const rec: GameRecord = {
            id: uid(),
            date: Date.now(),
            startLife: s.game.startLife,
            players: s.game.seats.map((x) => ({ playerId: x.playerId, name: x.name, theme: x.theme, life: x.life })),
            winner: idx,
            ranked: !!s.game.ranked,
          }
          return { history: [rec, ...s.history].slice(0, 500) }
        }),
      setFacing: (facing) => set({ facing }),
      removeRecord: (id) => set((s) => ({ history: s.history.filter((r) => r.id !== id) })),

      newTournament: (name, format, players, bestOf) => {
        const t = createTournament(name, format, players, bestOf)
        set((s) => ({ tournaments: [t, ...s.tournaments] }))
        return t
      },
      setMatchResult: (tid, matchId, wa, wb, done) =>
        set((s) => ({ tournaments: s.tournaments.map((t) => (t.id === tid ? setResult(t, matchId, wa, wb, done) : t)) })),
      advanceTournament: (tid) => set((s) => ({ tournaments: s.tournaments.map((t) => (t.id === tid ? advance(t) : t)) })),
      deleteTournament: (tid) => set((s) => ({ tournaments: s.tournaments.filter((t) => t.id !== tid) })),
      importTournament: (t) =>
        set((s) => ({ tournaments: [t, ...s.tournaments.filter((x) => x.id !== t.id)] })),

      addToCollection: (card, qty = 1, foil = false) =>
        set((s) => {
          const cur = s.collection[card.id]
          const entry: CollectionEntry = cur
            ? { ...cur, card, qty: cur.qty + (foil ? 0 : qty), foil: cur.foil + (foil ? qty : 0) }
            : { card, qty: foil ? 0 : qty, foil: foil ? qty : 0, addedAt: Date.now() }
          return { collection: { ...s.collection, [card.id]: entry } }
        }),
      setCollectionQty: (id, qty, foil) =>
        set((s) => {
          const cur = s.collection[id]
          if (!cur) return {}
          const next = { ...s.collection }
          if (qty <= 0 && foil <= 0) delete next[id]
          else next[id] = { ...cur, qty: Math.max(0, qty), foil: Math.max(0, foil) }
          return { collection: next }
        }),
      refreshPrices: (cards) =>
        set((s) => {
          const byId = new Map(cards.map((c) => [c.id, c]))
          const collection = { ...s.collection }
          for (const id of Object.keys(collection)) {
            const c = byId.get(id)
            if (c) collection[id] = { ...collection[id], card: { ...c, localName: collection[id].card.localName } }
          }
          const decks = s.decks.map((d) => ({
            ...d,
            cards: d.cards.map((dc) => (byId.has(dc.card.id) ? { ...dc, card: { ...byId.get(dc.card.id)!, localName: dc.card.localName } } : dc)),
          }))
          return { collection, decks }
        }),

      createDeck: (name, format) => {
        const d: Deck = { id: uid(), name: name.trim() || 'Mazo sin nombre', format, cards: [], createdAt: Date.now(), updatedAt: Date.now() }
        set((s) => ({ decks: [d, ...s.decks] }))
        return d
      },
      updateDeck: (id, patch) => set((s) => ({ decks: touchDeck(s.decks, id, (d) => ({ ...d, ...patch })) })),
      deleteDeck: (id) => set((s) => ({ decks: s.decks.filter((d) => d.id !== id) })),
      addToDeck: (deckId, card, qty = 1, board = 'main') =>
        set((s) => ({
          decks: touchDeck(s.decks, deckId, (d) => {
            const i = d.cards.findIndex((c) => c.card.id === card.id && c.board === board)
            if (i >= 0) return { ...d, cards: d.cards.map((c, j) => (j === i ? { ...c, qty: c.qty + qty } : c)) }
            return { ...d, cards: [...d.cards, { card, qty, board }] }
          }),
        })),
      setDeckQty: (deckId, cardId, board, qty) =>
        set((s) => ({
          decks: touchDeck(s.decks, deckId, (d) => ({
            ...d,
            cards:
              qty <= 0
                ? d.cards.filter((c) => !(c.card.id === cardId && c.board === board))
                : d.cards.map((c) => (c.card.id === cardId && c.board === board ? { ...c, qty } : c)),
          })),
        })),
      moveDeckCard: (deckId, cardId, from, to) =>
        set((s) => ({
          decks: touchDeck(s.decks, deckId, (d) => {
            const src = d.cards.find((c) => c.card.id === cardId && c.board === from)
            if (!src || from === to) return d
            const rest = d.cards.filter((c) => c !== src)
            const dst = rest.find((c) => c.card.id === cardId && c.board === to)
            if (dst) return { ...d, cards: rest.map((c) => (c === dst ? { ...c, qty: c.qty + src.qty } : c)) }
            return { ...d, cards: [...rest, { ...src, board: to }] }
          }),
        })),

      importBackup: (data) =>
        set((s) => ({
          players: Array.isArray(data.players) ? data.players : s.players,
          history: Array.isArray(data.history) ? data.history : s.history,
          tournaments: Array.isArray(data.tournaments) ? data.tournaments : s.tournaments,
          collection: data.collection && typeof data.collection === 'object' ? data.collection : s.collection,
          decks: Array.isArray(data.decks) ? data.decks : s.decks,
          eloAdjust: data.eloAdjust && typeof data.eloAdjust === 'object' ? data.eloAdjust : s.eloAdjust,
        })),
      wipe: () =>
        set({ players: [], game: null, history: [], tournaments: [], collection: {}, decks: [], session: null, eloAdjust: {}, planar: null, customPlanes: [] }),
    }),
    {
      name: 'serio2',
      version: 1,
      partialize: (s) => ({
        players: s.players,
        game: s.game,
        facing: s.facing,
        history: s.history,
        tournaments: s.tournaments,
        collection: s.collection,
        decks: s.decks,
        session: s.session,
        eloAdjust: s.eloAdjust,
        planar: s.planar,
        planePhenomena: s.planePhenomena,
        customPlanes: s.customPlanes,
      }),
    },
  ),
)

/* ---------- Derivados ---------- */
export const isDead = (s: Seat) => s.life <= 0 || s.poison >= 10 || Object.values(s.cmd).some((v) => v >= 21)

export const entryValue = (e: CollectionEntry) =>
  e.qty * (e.card.eur ?? e.card.eurFoil ?? 0) + e.foil * (e.card.eurFoil ?? e.card.eur ?? 0)

export const cardPrice = (c: CardLite) => c.eur ?? c.eurFoil ?? null

export const deckValue = (d: Deck) => d.cards.reduce((a, c) => a + c.qty * (cardPrice(c.card) ?? 0), 0)

export const deckCount = (d: Deck, board?: Board) =>
  d.cards.filter((c) => !board || c.board === board).reduce((a, c) => a + c.qty, 0)

/** Nombre de sesión con permisos de administración (editar el Elo del grupo). */
export const ADMIN_NAME = 'lectrice'
export const isAdminName = (name?: string | null) => (name ?? '').trim().toLowerCase() === ADMIN_NAME

export interface RankRow {
  id: string
  name: string
  theme: ThemeKey
  /** Elo mostrado = calculado + ajuste manual */
  elo: number
  /** Elo que sale solo de los resultados */
  baseElo: number
  adjust: number
  played: number
  wins: number
  titles: number
}

/** Clasificación global del grupo: Elo sobre partidas libres y enfrentamientos de torneo, en orden cronológico. */
export function computeRanking(
  players: Player[],
  history: GameRecord[],
  tournaments: Tournament[],
  eloAdjust: Record<string, number> = {},
): RankRow[] {
  const rows = new Map<string, RankRow>()
  for (const p of players) rows.set(p.id, { ...p, elo: 1000, baseElo: 1000, adjust: 0, played: 0, wins: 0, titles: 0 })

  type Ev = { date: number; winner: string | null; a: string; b: string; k: number; draw?: boolean }
  const events: Ev[] = []
  const tallies: { date: number; ids: string[]; winner: string | null }[] = []

  for (const g of history) {
    if (g.ranked === false) continue
    const ids = g.players.map((p) => p.playerId).filter((id): id is string => !!id && rows.has(id))
    const w = g.players[g.winner]?.playerId
    if (ids.length < 2) continue
    tallies.push({ date: g.date, ids, winner: w && rows.has(w) ? w : null })
    if (!w || !rows.has(w)) continue
    const k = ids.length === 2 ? 32 : 16
    for (const id of ids) if (id !== w) events.push({ date: g.date, winner: w, a: w, b: id, k })
  }

  for (const t of tournaments) {
    t.rounds.forEach((r, ri) =>
      r.matches.forEach((m, mi) => {
        if (!m.done || !m.a || !m.b || !rows.has(m.a) || !rows.has(m.b)) return
        const date = t.createdAt + ri * 1000 + mi
        const winner = m.wa === m.wb ? null : m.wa > m.wb ? m.a : m.b
        tallies.push({ date, ids: [m.a, m.b], winner })
        events.push({ date, winner, a: m.a, b: m.b, k: 32, draw: winner === null })
      }),
    )
    if (t.championId && rows.has(t.championId)) rows.get(t.championId)!.titles++
  }

  for (const t of tallies) {
    for (const id of t.ids) rows.get(id)!.played++
    if (t.winner) rows.get(t.winner)!.wins++
  }

  events.sort((x, y) => x.date - y.date)
  for (const e of events) {
    const A = rows.get(e.a)!
    const B = rows.get(e.b)!
    const expA = 1 / (1 + 10 ** ((B.elo - A.elo) / 400))
    const scoreA = e.draw ? 0.5 : e.winner === e.a ? 1 : 0
    const d = e.k * (scoreA - expA)
    A.elo += d
    B.elo -= d
  }

  return [...rows.values()]
    .map((r) => {
      const baseElo = Math.round(r.elo)
      const adjust = eloAdjust[r.id] ?? 0
      return { ...r, baseElo, adjust, elo: baseElo + adjust }
    })
    .sort((x, y) => y.elo - x.elo || y.wins - x.wins || x.name.localeCompare(y.name))
}
