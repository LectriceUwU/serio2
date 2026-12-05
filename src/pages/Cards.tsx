import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { CardTile, CardsTabs } from '../components/CardBits'
import { CardDetail } from '../components/CardDetail'
import { Icon } from '../components/Icon'
import { Empty, PageHead, toast } from '../components/ui'
import { fetchPage, randomCard, searchCards, symbolUrl, type CardLite, type SearchResult, type SortKey } from '../lib/scryfall'
import { useStore } from '../store'

const COLORS = ['W', 'U', 'B', 'R', 'G', 'C']
const COLOR_NAME: Record<string, string> = { W: 'Blanco', U: 'Azul', B: 'Negro', R: 'Rojo', G: 'Verde', C: 'Incoloro' }
const SUGGESTIONS = ['Rayo', 'Sol Ring', 'Contrahechizo', 't:dragon', 'Black Lotus', 't:planeswalker c:g', 'Ira de Dios']

// recuerda la última búsqueda al cambiar de pestaña
const memo: { q: string; colors: string[]; order: SortKey; result: SearchResult | null } = { q: '', colors: [], order: 'name', result: null }

export default function Cards() {
  const [q, setQ] = useState(memo.q)
  const [colors, setColors] = useState<string[]>(memo.colors)
  const [order, setOrder] = useState<SortKey>(memo.order)
  const [result, setResult] = useState<SearchResult | null>(memo.result)
  const [loading, setLoading] = useState(false)
  const [more, setMore] = useState(false)
  const [error, setError] = useState('')
  const [detail, setDetail] = useState<CardLite | null>(null)
  const collection = useStore((s) => s.collection)
  const first = useRef(true)

  useEffect(() => {
    // primera pasada con resultados memorizados: no repitas la petición
    if (first.current) {
      first.current = false
      if (memo.result) return
    }
    memo.q = q
    memo.colors = colors
    memo.order = order
    if (!q.trim() && !colors.length) {
      setResult(null)
      memo.result = null
      setError('')
      setLoading(false)
      return
    }
    const ctrl = new AbortController()
    setLoading(true)
    setError('')
    const timer = setTimeout(() => {
      searchCards(q, { colors, order, signal: ctrl.signal })
        .then((r) => {
          setResult(r)
          memo.result = r
          setLoading(false)
        })
        .catch((e: Error) => {
          if (e.name === 'AbortError') return
          setError(navigator.onLine ? 'No se ha podido consultar Scryfall. Inténtalo de nuevo.' : 'Sin conexión: no se pueden buscar cartas ahora.')
          setLoading(false)
        })
    }, 380)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [q, colors, order])

  const loadMore = async () => {
    if (!result?.next) return
    setMore(true)
    try {
      const page = await fetchPage(result.next)
      const merged = { cards: [...result.cards, ...page.cards], total: result.total, next: page.next }
      setResult(merged)
      memo.result = merged
    } catch {
      toast('No se pudo cargar más', 'err')
    }
    setMore(false)
  }

  const lucky = async () => {
    try {
      const c = await randomCard('game:paper -is:funny')
      if (c) setDetail(c)
    } catch {
      toast('Sin conexión con Scryfall', 'err')
    }
  }

  // incoloro es excluyente: una carta no puede ser incolora y de un color a la vez
  const toggleColor = (c: string) =>
    setColors((cs) => {
      if (cs.includes(c)) return cs.filter((x) => x !== c)
      if (c === 'C') return ['C']
      return [...cs.filter((x) => x !== 'C'), c]
    })

  return (
    <>
      <PageHead
        title="Cartas"
        sub="Todas las cartas de Magic, con su precio"
        right={
          <button className="icon-btn" onClick={lucky} aria-label="Carta aleatoria" title="Carta aleatoria">
            <Icon name="shuffle" size={20} />
          </button>
        }
      />
      <CardsTabs />

      <div className={`search iris${loading ? ' busy' : ''}`}>
        <Icon name="search" size={20} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Nombre de la carta (español o inglés)…"
          enterKeyHint="search"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        {loading ? (
          <span className="spinner" />
        ) : (
          q && (
            <button onClick={() => setQ('')} aria-label="Borrar búsqueda">
              <Icon name="x" size={18} />
            </button>
          )
        )}
      </div>

      <div className="filters">
        <div className="color-filter">
          {COLORS.map((c) => (
            <button key={c} className={`pip${colors.includes(c) ? ' on' : ''}`} onClick={() => toggleColor(c)} aria-pressed={colors.includes(c)} aria-label={COLOR_NAME[c]} title={COLOR_NAME[c]}>
              <img src={symbolUrl(c)} alt="" width={24} height={24} />
            </button>
          ))}
        </div>
        <select className="input order" value={order} onChange={(e) => setOrder(e.target.value as SortKey)} aria-label="Ordenar por">
          <option value="name">Nombre</option>
          <option value="eur">Precio ↓</option>
          <option value="edhrec">Popularidad</option>
          <option value="released">Más recientes</option>
          <option value="cmc">Coste de maná</option>
        </select>
      </div>

      {error ? (
        <Empty icon="bolt" title="Algo ha fallado" text={error} />
      ) : !result && !loading ? (
        <Empty icon="search" title="¿Qué carta buscas?" text="Escribe un nombre o usa la sintaxis de Scryfall (t:dragon, c:ub, o:volar…).">
          <div className="chips" style={{ justifyContent: 'center' }}>
            {SUGGESTIONS.map((s) => (
              <button key={s} className="chip" onClick={() => setQ(s)}>
                {s}
              </button>
            ))}
          </div>
        </Empty>
      ) : !result ? (
        <div className="card-grid">
          {Array.from({ length: 8 }, (_, i) => (
            <span key={i} className="card-tile ghost skeleton" />
          ))}
        </div>
      ) : result.cards.length === 0 ? (
        <Empty icon="search" title="Sin resultados" text="Prueba con otro nombre, en inglés, o quita filtros de color." />
      ) : (
        <>
          <p className="muted small result-count">
            {result.total} {result.total === 1 ? 'carta' : 'cartas'}
          </p>
          <div className="card-grid">
            {result.cards.map((c, i) => {
              const own = collection[c.id]
              return <CardTile key={c.id} card={c} index={i % 24} qty={own ? own.qty + own.foil : undefined} onClick={() => setDetail(c)} />
            })}
          </div>
          <AnimatePresence>
            {result.next && (
              <motion.button className="btn block" style={{ marginTop: 18 }} onClick={loadMore} disabled={more} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                {more ? <span className="spinner" /> : <Icon name="plus" size={18} />} Cargar más
              </motion.button>
            )}
          </AnimatePresence>
        </>
      )}

      <CardDetail card={detail} onClose={() => setDetail(null)} />
    </>
  )
}
