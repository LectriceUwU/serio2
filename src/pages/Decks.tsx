import { motion } from 'motion/react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CardsTabs } from '../components/CardBits'
import { Icon } from '../components/Icon'
import { Empty, PageHead, Sheet, rise, stagger, toast } from '../components/ui'
import { cardsByNames, parseDeckList } from '../lib/scryfall'
import { eur } from '../lib/util'
import { deckCount, deckValue, useStore, type Deck } from '../store'

export const FORMATS = ['Commander', 'Standard', 'Modern', 'Pioneer', 'Legacy', 'Pauper', 'Casual']

export const deckCover = (d: Deck) => (d.cards.find((c) => c.board === 'cmd') ?? [...d.cards].sort((a, b) => (b.card.eur ?? 0) - (a.card.eur ?? 0))[0])?.card.art

/** Importa una lista en texto al mazo indicado. Devuelve cuántas cartas no se encontraron. */
export async function importList(deckId: string, text: string): Promise<{ added: number; missing: string[] }> {
  const lines = parseDeckList(text)
  if (!lines.length) return { added: 0, missing: [] }
  const { found, missing } = await cardsByNames(lines)
  const add = useStore.getState().addToDeck
  let added = 0
  for (const { line, card } of found) {
    add(deckId, card, line.qty, line.board)
    added += line.qty
  }
  return { added, missing }
}

function NewDeck({ open, onClose }: { open: boolean; onClose: () => void }) {
  const createDeck = useStore((s) => s.createDeck)
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [format, setFormat] = useState('Commander')
  const [list, setList] = useState('')
  const [busy, setBusy] = useState(false)

  const create = async () => {
    setBusy(true)
    const d = createDeck(name, format)
    if (list.trim()) {
      try {
        const { added, missing } = await importList(d.id, list)
        toast(missing.length ? `${added} cartas importadas · ${missing.length} sin encontrar` : `${added} cartas importadas`, missing.length ? 'info' : 'ok')
      } catch {
        toast('Mazo creado, pero la lista no se pudo importar', 'err')
      }
    }
    setBusy(false)
    setName('')
    setList('')
    onClose()
    navigate(`/mazos/${d.id}`)
  }

  return (
    <Sheet open={open} onClose={onClose} title="Nuevo mazo" tall>
      <span className="label">Nombre</span>
      <input className="input" placeholder="Dragones de Kaalia…" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
      <span className="label">Formato</span>
      <div className="chips">
        {FORMATS.map((f) => (
          <button key={f} className={`chip${format === f ? ' on' : ''}`} onClick={() => setFormat(f)}>
            {f}
          </button>
        ))}
      </div>
      <span className="label">Pegar lista (opcional)</span>
      <textarea
        className="input"
        placeholder={'1 Sol Ring\n4 Lightning Bolt\n\nSideboard\n2 Negate'}
        value={list}
        onChange={(e) => setList(e.target.value)}
        spellCheck={false}
      />
      <p className="muted small" style={{ marginTop: 6 }}>
        Acepta el formato de Moxfield, Archidekt, MTG Arena… con los nombres en inglés.
      </p>
      <button className="btn primary big block" style={{ marginTop: 18 }} onClick={create} disabled={busy}>
        {busy ? <span className="spinner" /> : <Icon name="layers" size={20} />} Crear mazo
      </button>
    </Sheet>
  )
}

export default function Decks() {
  const decks = useStore((s) => s.decks)
  const [open, setOpen] = useState(false)

  return (
    <>
      <PageHead
        title="Mazos"
        sub="Construye, importa y analiza"
        right={
          <button className="btn primary" onClick={() => setOpen(true)}>
            <Icon name="plus" size={18} /> Nuevo
          </button>
        }
      />
      <CardsTabs />

      {decks.length === 0 ? (
        <Empty icon="layers" title="Ningún mazo todavía" text="Crea un mazo vacío o pega una lista y Serio 2 buscará las cartas y su precio.">
          <button className="btn primary big" onClick={() => setOpen(true)}>
            <Icon name="plus" size={20} /> Crear mazo
          </button>
        </Empty>
      ) : (
        <motion.div className="deck-grid" variants={stagger} initial="hidden" animate="show">
          {decks.map((d) => {
            const cover = deckCover(d)
            return (
              <motion.div key={d.id} variants={rise} whileHover={{ y: -5 }} whileTap={{ scale: 0.97 }}>
                <Link to={`/mazos/${d.id}`} className="deck-card">
                  {cover ? <img src={cover} alt="" loading="lazy" /> : <span className="deck-card-blank" />}
                  <span className="deck-card-shade" />
                  <span className="deck-card-body">
                    <span className="chip">{d.format}</span>
                    <strong>{d.name}</strong>
                    <span className="muted small num">
                      {deckCount(d)} cartas · {eur(deckValue(d))}
                    </span>
                  </span>
                </Link>
              </motion.div>
            )
          })}
        </motion.div>
      )}

      <NewDeck open={open} onClose={() => setOpen(false)} />
    </>
  )
}
