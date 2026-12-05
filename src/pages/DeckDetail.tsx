import { motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ManaCost } from '../components/CardBits'
import { CardDetail } from '../components/CardDetail'
import { Icon } from '../components/Icon'
import { ConfirmButton, CountUp, Empty, Segmented, Sheet, Stepper, toast } from '../components/ui'
import { manaSymbols, searchCards, type CardLite } from '../lib/scryfall'
import { copyText, eur, haptic } from '../lib/util'
import { cardPrice, deckCount, deckValue, useStore, type Board, type Deck, type DeckCard } from '../store'
import { FORMATS, deckCover, importList } from './Decks'

const GROUPS = ['Criaturas', 'Planeswalkers', 'Instantáneos', 'Conjuros', 'Artefactos', 'Encantamientos', 'Batallas', 'Tierras', 'Otros'] as const

function groupOf(typeLine: string): (typeof GROUPS)[number] {
  const t = typeLine.split(' // ')[0]
  if (t.includes('Creature')) return 'Criaturas'
  if (t.includes('Land')) return 'Tierras'
  if (t.includes('Planeswalker')) return 'Planeswalkers'
  if (t.includes('Instant')) return 'Instantáneos'
  if (t.includes('Sorcery')) return 'Conjuros'
  if (t.includes('Artifact')) return 'Artefactos'
  if (t.includes('Enchantment')) return 'Encantamientos'
  if (t.includes('Battle')) return 'Batallas'
  return 'Otros'
}

const PIP: Record<string, string> = { W: '#f3e9bf', U: '#3fa9ff', B: '#8b7aa8', R: '#ff5a4a', G: '#3fe08f' }

function Stats({ deck }: { deck: Deck }) {
  const { curve, pips, lands } = useMemo(() => {
    const curve = Array(8).fill(0) as number[]
    const pips: Record<string, number> = { W: 0, U: 0, B: 0, R: 0, G: 0 }
    let lands = 0
    for (const c of deck.cards) {
      if (c.board === 'side') continue
      if (groupOf(c.card.typeLine) === 'Tierras') {
        lands += c.qty
        continue
      }
      curve[Math.min(7, Math.floor(c.card.cmc))] += c.qty
      for (const s of manaSymbols(c.card.manaCost)) for (const k of Object.keys(pips)) if (s.includes(k)) pips[k] += c.qty
    }
    return { curve, pips, lands }
  }, [deck])
  const max = Math.max(1, ...curve)
  const pipTotal = Object.values(pips).reduce((a, b) => a + b, 0)

  return (
    <div className="panel deck-stats">
      <span className="label">Curva de maná · {lands} tierras</span>
      <div className="curve">
        {curve.map((n, i) => (
          <div className="curve-col" key={i}>
            <span className="curve-n num">{n || ''}</span>
            <motion.i
              initial={{ height: 0 }}
              animate={{ height: `${(n / max) * 100}%` }}
              transition={{ type: 'spring', damping: 18, stiffness: 140, delay: i * 0.05 }}
            />
            <span className="curve-x num">{i === 7 ? '7+' : i}</span>
          </div>
        ))}
      </div>
      {pipTotal > 0 && (
        <>
          <span className="label">Colores</span>
          <div className="pip-bar">
            {Object.entries(pips)
              .filter(([, n]) => n > 0)
              .map(([k, n]) => (
                <motion.i key={k} style={{ background: PIP[k] }} initial={{ flexGrow: 0 }} animate={{ flexGrow: n }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }} title={`${k}: ${n}`} />
              ))}
          </div>
        </>
      )}
    </div>
  )
}

function QuickAdd({ deck, open, onClose }: { deck: Deck; open: boolean; onClose: () => void }) {
  const addToDeck = useStore((s) => s.addToDeck)
  const [q, setQ] = useState('')
  const [cards, setCards] = useState<CardLite[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!q.trim()) {
      setCards([])
      return
    }
    const ctrl = new AbortController()
    setLoading(true)
    const timer = setTimeout(() => {
      searchCards(q, { signal: ctrl.signal })
        .then((r) => {
          setCards(r.cards.slice(0, 30))
          setLoading(false)
        })
        .catch((e: Error) => {
          if (e.name !== 'AbortError') setLoading(false)
        })
    }, 350)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [q])

  const inDeck = (name: string) => deck.cards.filter((c) => c.card.name === name).reduce((a, c) => a + c.qty, 0)

  return (
    <Sheet open={open} onClose={onClose} title="Añadir cartas" tall>
      <div className={`search iris${loading ? ' busy' : ''}`} style={{ marginBottom: 12 }}>
        <Icon name="search" size={20} />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar carta…" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
        {loading && <span className="spinner" />}
      </div>
      <div className="list">
        {cards.map((c) => {
          const n = inDeck(c.name)
          const price = cardPrice(c)
          return (
            <div className="deck-row" key={c.id}>
              <img src={c.art} alt="" loading="lazy" />
              <span className="grow deck-row-text">
                <strong>{c.name}</strong>
                <span className="muted small">
                  {c.localName && c.localName !== c.name ? `${c.localName} · ` : ''}
                  {c.typeLine.split(' — ')[0]} {price != null && `· ${eur(price)}`}
                </span>
              </span>
              {n > 0 && <span className="chip on num">×{n}</span>}
              <button
                className="icon-btn"
                onClick={() => {
                  addToDeck(deck.id, c)
                  haptic(8)
                }}
                aria-label={`Añadir ${c.name}`}
              >
                <Icon name="plus" size={20} />
              </button>
            </div>
          )
        })}
        {!loading && q.trim() && cards.length === 0 && <p className="muted small">Sin resultados.</p>}
      </div>
    </Sheet>
  )
}

export default function DeckDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const deck = useStore((s) => s.decks.find((d) => d.id === id))
  const collection = useStore((s) => s.collection)
  const setDeckQty = useStore((s) => s.setDeckQty)
  const moveDeckCard = useStore((s) => s.moveDeckCard)
  const updateDeck = useStore((s) => s.updateDeck)
  const deleteDeck = useStore((s) => s.deleteDeck)
  const [adding, setAdding] = useState(false)
  const [menu, setMenu] = useState(false)
  const [importing, setImporting] = useState(false)
  const [listText, setListText] = useState('')
  const [busy, setBusy] = useState(false)
  const [sel, setSel] = useState<{ id: string; board: Board } | null>(null)
  const [detail, setDetail] = useState<CardLite | null>(null)

  const owned = useMemo(() => {
    const m = new Map<string, number>()
    for (const e of Object.values(collection)) m.set(e.card.name, (m.get(e.card.name) ?? 0) + e.qty + e.foil)
    return m
  }, [collection])

  const sections = useMemo(() => {
    if (!deck) return []
    const out: { title: string; cards: DeckCard[] }[] = []
    const cmd = deck.cards.filter((c) => c.board === 'cmd')
    if (cmd.length) out.push({ title: 'Comandante', cards: cmd })
    const main = deck.cards.filter((c) => c.board === 'main')
    for (const g of GROUPS) {
      const cards = main.filter((c) => groupOf(c.card.typeLine) === g).sort((a, b) => a.card.cmc - b.card.cmc || a.card.name.localeCompare(b.card.name))
      if (cards.length) out.push({ title: g, cards })
    }
    const side = deck.cards.filter((c) => c.board === 'side')
    if (side.length) out.push({ title: 'Banquillo', cards: side })
    return out
  }, [deck])

  const missing = useMemo(() => {
    if (!deck) return { n: 0, cost: 0 }
    const need = new Map<string, { qty: number; price: number }>()
    for (const c of deck.cards) {
      const cur = need.get(c.card.name) ?? { qty: 0, price: cardPrice(c.card) ?? 0 }
      need.set(c.card.name, { qty: cur.qty + c.qty, price: cur.price })
    }
    let n = 0
    let cost = 0
    for (const [name, v] of need) {
      const lack = Math.max(0, v.qty - (owned.get(name) ?? 0))
      n += lack
      cost += lack * v.price
    }
    return { n, cost }
  }, [deck, owned])

  if (!deck)
    return (
      <Empty icon="layers" title="Mazo no encontrado">
        <button className="btn" onClick={() => navigate('/mazos')}>
          Volver a mazos
        </button>
      </Empty>
    )

  const cover = deckCover(deck)
  const selCard = sel ? deck.cards.find((c) => c.card.id === sel.id && c.board === sel.board) : undefined

  const exportList = async () => {
    const fmt = (cs: DeckCard[]) => cs.map((c) => `${c.qty} ${c.card.name}`).join('\n')
    const cmd = deck.cards.filter((c) => c.board === 'cmd')
    const main = deck.cards.filter((c) => c.board === 'main')
    const side = deck.cards.filter((c) => c.board === 'side')
    const text = [cmd.length ? `Commander\n${fmt(cmd)}\n` : '', `Deck\n${fmt(main)}`, side.length ? `\nSideboard\n${fmt(side)}` : ''].join('\n').trim()
    toast((await copyText(text)) ? 'Lista copiada al portapapeles' : 'No se pudo copiar', 'info')
    setMenu(false)
  }

  const doImport = async () => {
    setBusy(true)
    try {
      const { added, missing } = await importList(deck.id, listText)
      toast(missing.length ? `${added} añadidas · sin encontrar: ${missing.slice(0, 3).join(', ')}${missing.length > 3 ? '…' : ''}` : `${added} cartas añadidas`, missing.length ? 'info' : 'ok')
      setListText('')
      setImporting(false)
    } catch {
      toast('No se pudo importar la lista', 'err')
    }
    setBusy(false)
  }

  return (
    <>
      <motion.header className="deck-hero" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}>
        {cover && <motion.img src={cover} alt="" initial={{ scale: 1.2 }} animate={{ scale: 1 }} transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }} />}
        <span className="deck-hero-shade" />
        <div className="deck-hero-top">
          <button className="icon-btn" onClick={() => navigate('/mazos')} aria-label="Volver">
            <Icon name="left" />
          </button>
          <button className="icon-btn" onClick={() => setMenu(true)} aria-label="Opciones del mazo">
            <Icon name="sliders" size={20} />
          </button>
        </div>
        <div className="deck-hero-body">
          <span className="chip">{deck.format}</span>
          <h1>{deck.name}</h1>
          <p className="num">
            <b>{deckCount(deck, 'main') + deckCount(deck, 'cmd')}</b> cartas
            {deckCount(deck, 'side') > 0 && ` + ${deckCount(deck, 'side')} banquillo`} ·{' '}
            <b className="grad-text">
              <CountUp value={deckValue(deck)} format={eur} />
            </b>
          </p>
        </div>
      </motion.header>

      <div className="row" style={{ margin: '14px 0' }}>
        <button className="btn primary grow" onClick={() => setAdding(true)}>
          <Icon name="plus" size={18} /> Añadir cartas
        </button>
        <button className="btn" onClick={() => setImporting(true)}>
          <Icon name="upload" size={18} /> Pegar lista
        </button>
      </div>

      {deck.cards.length === 0 ? (
        <Empty icon="cards" title="Mazo vacío" text="Añade cartas con el buscador o pega una lista completa." />
      ) : (
        <>
          <Stats deck={deck} />
          {missing.n > 0 ? (
            <p className="missing">
              <Icon name="cards" size={16} /> Te faltan <b>{missing.n}</b> cartas para montarlo · <b className="num">{eur(missing.cost)}</b>
            </p>
          ) : (
            <p className="missing ok">
              <Icon name="check" size={16} /> Tienes todas las cartas en tu colección
            </p>
          )}

          {sections.map((sec) => (
            <section key={sec.title} className="deck-section">
              <span className="label">
                {sec.title} · {sec.cards.reduce((a, c) => a + c.qty, 0)}
              </span>
              <div className="list">
                {sec.cards.map((c) => {
                  const have = owned.get(c.card.name) ?? 0
                  const price = cardPrice(c.card)
                  return (
                    <motion.button layout key={c.card.id + c.board} className="deck-row" onClick={() => setSel({ id: c.card.id, board: c.board })} whileTap={{ scale: 0.98 }}>
                      <img src={c.card.art} alt="" loading="lazy" />
                      <b className="deck-qty num">{c.qty}</b>
                      <span className="grow deck-row-text">
                        <strong>{c.card.name}</strong>
                        <span className="muted small num">
                          {price != null ? eur(price * c.qty) : '—'}
                          {have < c.qty && <em className="lack"> · faltan {c.qty - have}</em>}
                        </span>
                      </span>
                      <ManaCost cost={c.card.manaCost} size={15} />
                    </motion.button>
                  )
                })}
              </div>
            </section>
          ))}
        </>
      )}

      <QuickAdd deck={deck} open={adding} onClose={() => setAdding(false)} />

      {/* Carta dentro del mazo */}
      <Sheet open={!!selCard} onClose={() => setSel(null)} title={selCard?.card.name ?? ''}>
        {selCard && (
          <>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="muted">Copias</span>
              <Stepper
                value={selCard.qty}
                onChange={(v) => {
                  setDeckQty(deck.id, selCard.card.id, selCard.board, v)
                  if (v <= 0) setSel(null)
                }}
              />
            </div>
            <span className="label">Zona</span>
            <Segmented<Board>
              full
              value={selCard.board}
              onChange={(b) => {
                moveDeckCard(deck.id, selCard.card.id, selCard.board, b)
                setSel({ id: selCard.card.id, board: b })
              }}
              options={[
                { value: 'main', label: 'Principal' },
                { value: 'side', label: 'Banquillo' },
                { value: 'cmd', label: 'Comandante' },
              ]}
            />
            <div className="stack" style={{ marginTop: 16 }}>
              <button
                className="btn block"
                onClick={() => {
                  setDetail(selCard.card)
                  setSel(null)
                }}
              >
                <Icon name="cards" size={18} /> Ver carta y precios
              </button>
              <button
                className="btn danger block"
                onClick={() => {
                  setDeckQty(deck.id, selCard.card.id, selCard.board, 0)
                  setSel(null)
                }}
              >
                <Icon name="trash" size={18} /> Quitar del mazo
              </button>
            </div>
          </>
        )}
      </Sheet>

      {/* Opciones del mazo */}
      <Sheet open={menu} onClose={() => setMenu(false)} title="Opciones del mazo">
        <span className="label">Nombre</span>
        <input className="input" value={deck.name} maxLength={40} onChange={(e) => updateDeck(deck.id, { name: e.target.value })} />
        <span className="label">Formato</span>
        <div className="chips">
          {FORMATS.map((f) => (
            <button key={f} className={`chip${deck.format === f ? ' on' : ''}`} onClick={() => updateDeck(deck.id, { format: f })}>
              {f}
            </button>
          ))}
        </div>
        <div className="stack" style={{ marginTop: 18 }}>
          <button className="btn block" onClick={exportList}>
            <Icon name="copy" size={18} /> Copiar lista (para Moxfield, Arena…)
          </button>
          <ConfirmButton
            className="btn danger block"
            onConfirm={() => {
              deleteDeck(deck.id)
              navigate('/mazos')
            }}
          >
            <Icon name="trash" size={18} /> Borrar mazo
          </ConfirmButton>
        </div>
      </Sheet>

      {/* Pegar lista */}
      <Sheet open={importing} onClose={() => setImporting(false)} title="Pegar lista">
        <textarea className="input" placeholder={'1 Sol Ring\n4 Lightning Bolt\n\nSideboard\n2 Negate'} value={listText} onChange={(e) => setListText(e.target.value)} spellCheck={false} />
        <p className="muted small" style={{ marginTop: 6 }}>
          Una carta por línea, con la cantidad delante y el nombre en inglés. Se suman a las que ya hay.
        </p>
        <button className="btn primary block" style={{ marginTop: 14 }} onClick={doImport} disabled={busy || !listText.trim()}>
          {busy ? <span className="spinner" /> : <Icon name="upload" size={18} />} Importar
        </button>
      </Sheet>

      <CardDetail card={detail} onClose={() => setDetail(null)} />
    </>
  )
}
