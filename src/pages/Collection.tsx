import { motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CardTile, CardsTabs } from '../components/CardBits'
import { CardDetail } from '../components/CardDetail'
import { Icon } from '../components/Icon'
import { CountUp, Empty, PageHead, toast } from '../components/ui'
import { cardsByIds, type CardLite } from '../lib/scryfall'
import { eur } from '../lib/util'
import { entryValue, useStore } from '../store'

type Sort = 'valor' | 'nombre' | 'reciente'

export default function Collection() {
  const collection = useStore((s) => s.collection)
  const decks = useStore((s) => s.decks)
  const refreshPrices = useStore((s) => s.refreshPrices)
  const navigate = useNavigate()
  const [filter, setFilter] = useState('')
  const [sort, setSort] = useState<Sort>('valor')
  const [detail, setDetail] = useState<CardLite | null>(null)
  const [busy, setBusy] = useState(false)

  const entries = useMemo(() => Object.values(collection), [collection])
  const total = useMemo(() => entries.reduce((a, e) => a + entryValue(e), 0), [entries])
  const count = useMemo(() => entries.reduce((a, e) => a + e.qty + e.foil, 0), [entries])
  const top = useMemo(() => [...entries].sort((a, b) => entryValue(b) - entryValue(a))[0], [entries])

  const shown = useMemo(() => {
    const f = filter.trim().toLowerCase()
    const list = f
      ? entries.filter((e) => `${e.card.name} ${e.card.localName ?? ''} ${e.card.typeLine} ${e.card.setName}`.toLowerCase().includes(f))
      : [...entries]
    if (sort === 'valor') list.sort((a, b) => entryValue(b) - entryValue(a))
    else if (sort === 'nombre') list.sort((a, b) => a.card.name.localeCompare(b.card.name))
    else list.sort((a, b) => b.addedAt - a.addedAt)
    return list
  }, [entries, filter, sort])

  const refresh = async () => {
    setBusy(true)
    try {
      const ids = new Set<string>(entries.map((e) => e.card.id))
      for (const d of decks) for (const c of d.cards) ids.add(c.card.id)
      const fresh = await cardsByIds([...ids])
      refreshPrices(fresh)
      toast('Precios actualizados')
    } catch {
      toast('No se pudieron actualizar los precios', 'err')
    }
    setBusy(false)
  }

  return (
    <>
      <PageHead title="Colección" sub="Tu tesoro, carta a carta" />
      <CardsTabs />

      {entries.length === 0 ? (
        <Empty icon="cards" title="Tu colección está vacía" text="Busca una carta y usa los contadores «En tu colección» para apuntar las que tienes.">
          <button className="btn primary big" onClick={() => navigate('/cartas')}>
            <Icon name="search" size={20} /> Buscar cartas
          </button>
        </Empty>
      ) : (
        <>
          <motion.div className="vault iris" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
            <div className="vault-main">
              <span className="label">Valor estimado</span>
              <strong className="vault-value num grad-text">
                <CountUp value={total} format={eur} />
              </strong>
              <span className="muted small">
                {count} cartas · {entries.length} distintas
                {top && ` · joya: ${top.card.name}`}
              </span>
            </div>
            <button className="icon-btn" onClick={refresh} disabled={busy} aria-label="Actualizar precios" title="Actualizar precios">
              {busy ? <span className="spinner" /> : <Icon name="refresh" size={20} />}
            </button>
          </motion.div>

          <div className="filters">
            <input className="input" placeholder="Filtrar por nombre, tipo o edición…" value={filter} onChange={(e) => setFilter(e.target.value)} />
            <select className="input order" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Ordenar por">
              <option value="valor">Valor</option>
              <option value="nombre">Nombre</option>
              <option value="reciente">Recientes</option>
            </select>
          </div>

          {shown.length === 0 ? (
            <p className="muted" style={{ textAlign: 'center', padding: 30 }}>
              Nada coincide con «{filter}».
            </p>
          ) : (
            <div className="card-grid">
              {shown.map((e, i) => (
                <CardTile key={e.card.id} card={e.card} index={i % 24} qty={e.qty + e.foil} onClick={() => setDetail(e.card)} />
              ))}
            </div>
          )}
        </>
      )}

      <CardDetail card={detail} onClose={() => setDetail(null)} />
    </>
  )
}
