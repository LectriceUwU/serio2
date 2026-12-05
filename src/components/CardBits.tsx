import { motion } from 'motion/react'
import { useRef, useState, type CSSProperties } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { manaSymbols, symbolUrl, type CardLite } from '../lib/scryfall'
import { eur } from '../lib/util'
import { cardPrice } from '../store'
import { Segmented } from './ui'

export function ManaCost({ cost, size = 16 }: { cost: string; size?: number }) {
  const syms = manaSymbols(cost)
  if (!syms.length) return null
  return (
    <span className="mana" aria-label={cost}>
      {syms.map((s, i) => (
        <img key={i} src={symbolUrl(s)} alt={s} width={size} height={size} loading="lazy" />
      ))}
    </span>
  )
}

export function CardImg({ card, small }: { card: CardLite; small?: boolean }) {
  const [loaded, setLoaded] = useState(false)
  return (
    <span className={`card-img${loaded ? ' loaded' : ' skeleton'}`}>
      <img src={small ? card.imgSmall : card.img} alt={card.name} loading="lazy" draggable={false} onLoad={() => setLoaded(true)} />
    </span>
  )
}

export function CardTile({ card, onClick, qty, index = 0 }: { card: CardLite; onClick: () => void; qty?: number; index?: number }) {
  const price = cardPrice(card)
  return (
    <motion.button
      className="card-tile"
      onClick={onClick}
      initial={{ opacity: 0, y: 24, rotateX: 18, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
      transition={{ type: 'spring', damping: 22, stiffness: 260, delay: Math.min(index, 14) * 0.035 }}
      whileHover={{ y: -6, scale: 1.03 }}
      whileTap={{ scale: 0.95 }}
    >
      <CardImg card={card} />
      <span className="card-shine" />
      {qty != null && qty > 0 && <span className="qty-tag num">×{qty}</span>}
      <span className={`price-tag num${price == null ? ' none' : price >= 20 ? ' hot' : ''}`}>{price == null ? '—' : eur(price)}</span>
    </motion.button>
  )
}

/** Carta en 3D que se inclina con el dedo o el ratón y refleja como un foil. */
export function TiltCard({ card, foil = true }: { card: CardLite; foil?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [live, setLive] = useState(false)

  const move = (e: React.PointerEvent) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    const py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))
    el.style.setProperty('--rx', `${(0.5 - py) * 26}deg`)
    el.style.setProperty('--ry', `${(px - 0.5) * 30}deg`)
    el.style.setProperty('--mx', `${px * 100}%`)
    el.style.setProperty('--my', `${py * 100}%`)
    if (!live) setLive(true)
  }
  const leave = () => setLive(false)

  return (
    <div className="tilt" onPointerMove={move} onPointerLeave={leave} onPointerUp={leave} onPointerCancel={leave}>
      <div ref={ref} className={`tilt-inner${live ? ' live' : ''}`} style={{ '--rx': '0deg', '--ry': '0deg', '--mx': '50%', '--my': '50%' } as CSSProperties}>
        <CardImg card={card} />
        {foil && <span className="tilt-foil" />}
        <span className="tilt-glare" />
      </div>
    </div>
  )
}

export function CardsTabs() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const value = pathname.startsWith('/coleccion') ? '/coleccion' : pathname.startsWith('/mazos') ? '/mazos' : '/cartas'
  return (
    <div style={{ marginBottom: 16 }}>
      <Segmented
        full
        value={value}
        onChange={(v) => navigate(v)}
        options={[
          { value: '/cartas', label: 'Buscar' },
          { value: '/coleccion', label: 'Colección' },
          { value: '/mazos', label: 'Mazos' },
        ]}
      />
    </div>
  )
}
