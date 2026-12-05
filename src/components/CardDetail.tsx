import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { LEGAL_ES, RARITY_ES, printings, type CardLite } from '../lib/scryfall'
import { eur, haptic } from '../lib/util'
import { cardPrice, useStore } from '../store'
import { CardImg, ManaCost, TiltCard } from './CardBits'
import { Icon } from './Icon'
import { Sheet, Stepper, toast } from './ui'

const usd = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'USD' })

function Body({ initial }: { initial: CardLite }) {
  const [card, setCard] = useState(initial)
  const [prints, setPrints] = useState<CardLite[] | null>(null)
  const [pickDeck, setPickDeck] = useState(false)
  const entry = useStore((s) => s.collection[card.id])
  const decks = useStore((s) => s.decks)
  const addToCollection = useStore((s) => s.addToCollection)
  const setCollectionQty = useStore((s) => s.setCollectionQty)
  const addToDeck = useStore((s) => s.addToDeck)
  const createDeck = useStore((s) => s.createDeck)

  useEffect(() => {
    const ctrl = new AbortController()
    printings(initial, ctrl.signal)
      .then((p) => setPrints(p))
      .catch(() => setPrints([]))
    return () => ctrl.abort()
  }, [initial])

  const setQty = (qty: number, foil: number) => {
    haptic(8)
    if (!entry) {
      if (qty > 0) addToCollection(card, qty, false)
      if (foil > 0) addToCollection(card, foil, true)
    } else setCollectionQty(card.id, qty, foil)
  }

  const toDeck = (deckId: string, name: string) => {
    addToDeck(deckId, card)
    haptic(10)
    toast(`Añadida a ${name}`)
    setPickDeck(false)
  }

  return (
    <div className="detail">
      <motion.div className="detail-card" initial={{ opacity: 0, scale: 0.8, rotateY: -30 }} animate={{ opacity: 1, scale: 1, rotateY: 0 }} transition={{ type: 'spring', damping: 16, stiffness: 160 }}>
        <TiltCard key={card.id} card={card} />
      </motion.div>

      <div className="detail-title">
        <h3>{card.name}</h3>
        <ManaCost cost={card.manaCost} size={18} />
      </div>
      {card.localName && card.localName !== card.name && <p className="muted">{card.localName}</p>}
      <p className="muted small">
        {card.typeLine} · {card.setName} · {RARITY_ES[card.rarity] ?? card.rarity} · #{card.cn}
      </p>

      <div className="prices">
        <div className={`price-box${card.eur != null ? ' main' : ''}`}>
          <span>Normal</span>
          <b className="num">{card.eur != null ? eur(card.eur) : '—'}</b>
        </div>
        <div className="price-box foil">
          <span>Foil</span>
          <b className="num">{card.eurFoil != null ? eur(card.eurFoil) : '—'}</b>
        </div>
        <div className="price-box">
          <span>USD</span>
          <b className="num">{card.usd != null ? usd.format(card.usd) : '—'}</b>
        </div>
      </div>
      <p className="muted small" style={{ marginTop: 6 }}>
        Precio de tendencia en Cardmarket según Scryfall (actualización diaria).
      </p>

      <span className="label">En tu colección</span>
      <div className="own-row">
        <div>
          <span className="muted small">Normal</span>
          <Stepper value={entry?.qty ?? 0} onChange={(v) => setQty(v, entry?.foil ?? 0)} />
        </div>
        <div>
          <span className="muted small">Foil</span>
          <Stepper value={entry?.foil ?? 0} onChange={(v) => setQty(entry?.qty ?? 0, v)} />
        </div>
      </div>

      <span className="label">Mazos</span>
      {pickDeck ? (
        <div className="chips">
          {decks.map((d) => (
            <button key={d.id} className="chip" onClick={() => toDeck(d.id, d.name)}>
              <Icon name="layers" size={14} /> {d.name}
            </button>
          ))}
          <button
            className="chip gold"
            onClick={() => {
              const d = createDeck(`Mazo de ${card.name.split(',')[0]}`, 'Commander')
              toDeck(d.id, d.name)
            }}
          >
            <Icon name="plus" size={14} /> Mazo nuevo
          </button>
        </div>
      ) : (
        <button className="btn block" onClick={() => setPickDeck(true)}>
          <Icon name="layers" size={18} /> Añadir a un mazo
        </button>
      )}

      {card.oracle && (
        <>
          <span className="label">Texto</span>
          <p className="oracle">{card.oracle}</p>
        </>
      )}

      {card.legal && Object.keys(card.legal).length > 0 && (
        <>
          <span className="label">Legalidad</span>
          <div className="chips">
            {Object.entries(card.legal).map(([k, v]) => (
              <span key={k} className={`chip legal ${v}`}>
                {LEGAL_ES[k] ?? k}
              </span>
            ))}
          </div>
        </>
      )}

      <span className="label">Ediciones{prints ? ` · ${prints.length}` : ''}</span>
      {prints === null ? (
        <div className="prints">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="print skeleton" />
          ))}
        </div>
      ) : prints.length === 0 ? (
        <p className="muted small">No se han podido cargar otras ediciones.</p>
      ) : (
        <div className="prints">
          {prints.map((p) => {
            const price = cardPrice(p)
            return (
              <button key={p.id} className={`print${p.id === card.id ? ' on' : ''}`} onClick={() => setCard({ ...p, localName: card.localName })}>
                <CardImg card={p} small />
                <span className="print-set">{p.set.toUpperCase()}</span>
                <span className="print-price num">{price != null ? eur(price) : '—'}</span>
              </button>
            )
          })}
        </div>
      )}

      <div className="row wrap" style={{ marginTop: 18 }}>
        {card.cardmarket && (
          <a className="btn grow" href={card.cardmarket} target="_blank" rel="noreferrer noopener">
            <Icon name="external" size={17} /> Cardmarket
          </a>
        )}
        {card.scryfall && (
          <a className="btn grow" href={card.scryfall} target="_blank" rel="noreferrer noopener">
            <Icon name="external" size={17} /> Scryfall
          </a>
        )}
      </div>
    </div>
  )
}

export function CardDetail({ card, onClose }: { card: CardLite | null; onClose: () => void }) {
  // conserva la última carta para que la hoja pueda animar su salida
  const [last, setLast] = useState(card)
  useEffect(() => {
    if (card) setLast(card)
  }, [card])
  const shown = card ?? last
  return (
    <Sheet open={!!card} onClose={onClose} title={shown?.name ?? ''} tall>
      {shown && <Body key={shown.id} initial={shown} />}
    </Sheet>
  )
}
