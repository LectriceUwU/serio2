import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CardDetail } from '../components/CardDetail'
import { Icon } from '../components/Icon'
import { Logo } from '../components/Logo'
import { SessionBar } from '../components/Session'
import { ConfirmButton, CountUp, Sheet, rise, stagger, toast } from '../components/ui'
import { isIOS, promptInstall, useInstall } from '../lib/install'
import { randomCard, type CardLite } from '../lib/scryfall'
import { eur } from '../lib/util'
import { computeRanking, entryValue, useStore } from '../store'

function Tile({
  to,
  icon,
  title,
  children,
  tone,
  wide,
}: {
  to: string
  icon: string
  title: string
  children: ReactNode
  tone: string
  wide?: boolean
}) {
  return (
    <motion.div variants={rise} className={`tile-wrap${wide ? ' wide' : ''}`} whileTap={{ scale: 0.97 }}>
      <Link to={to} className={`tile tone-${tone}`}>
        <span className="tile-glow" />
        <span className="tile-icon">
          <Icon name={icon} size={wide ? 30 : 24} />
        </span>
        <span className="tile-deco">
          <Icon name={icon} size={150} stroke={0.7} />
        </span>
        <span className="tile-body">
          <span className="tile-title">{title}</span>
          <span className="tile-sub">{children}</span>
        </span>
        <span className="tile-go">
          <Icon name="right" size={18} />
        </span>
      </Link>
    </motion.div>
  )
}

const COTD_KEY = 'serio2-carta-del-dia'

function useCardOfTheDay() {
  const [card, setCard] = useState<CardLite | null>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(COTD_KEY) ?? 'null')
      return raw && raw.day === new Date().toDateString() ? (raw.card as CardLite) : null
    } catch {
      return null
    }
  })
  useEffect(() => {
    if (card) return
    let alive = true
    randomCard('game:paper -is:funny -t:basic r>=rare is:highres')
      .then((c) => {
        if (!alive || !c) return
        setCard(c)
        localStorage.setItem(COTD_KEY, JSON.stringify({ day: new Date().toDateString(), card: c }))
      })
      .catch(() => {
        /* sin conexión: simplemente no se muestra */
      })
    return () => {
      alive = false
    }
  }, [card])
  return card
}

function Settings({ open, onClose }: { open: boolean; onClose: () => void }) {
  const install = useInstall()
  const fileRef = useRef<HTMLInputElement>(null)
  const importBackup = useStore((s) => s.importBackup)
  const wipe = useStore((s) => s.wipe)

  const exportBackup = () => {
    const s = useStore.getState()
    const data = { app: 'serio2', version: 1, date: new Date().toISOString(), players: s.players, history: s.history, tournaments: s.tournaments, collection: s.collection, decks: s.decks }
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `serio2-copia-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    toast('Copia de seguridad descargada')
  }

  const onFile = async (f: File | undefined) => {
    if (!f) return
    try {
      const data = JSON.parse(await f.text())
      if (data?.app !== 'serio2') throw new Error('formato')
      importBackup(data)
      toast('Copia restaurada')
      onClose()
    } catch {
      toast('Ese archivo no es una copia de Serio 2', 'err')
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Ajustes">
      <span className="label">Instalar como app</span>
      {install.installed ? (
        <p className="muted small">Serio 2 ya está instalada en este dispositivo.</p>
      ) : install.event ? (
        <button
          className="btn primary block"
          onClick={async () => {
            if (await promptInstall()) toast('¡Instalada!')
          }}
        >
          <Icon name="download" size={18} /> Instalar Serio 2
        </button>
      ) : (
        <p className="muted small">
          {isIOS()
            ? 'En iPhone o iPad: abre esta página en Safari, toca Compartir y elige «Añadir a pantalla de inicio».'
            : 'En Android o en ordenador: abre el menú del navegador y elige «Instalar aplicación» o «Añadir a pantalla de inicio». Requiere que la app esté publicada con HTTPS.'}
        </p>
      )}

      <span className="label">Tus datos</span>
      <p className="muted small" style={{ marginBottom: 10 }}>
        Todo se guarda en este dispositivo. Haz una copia para pasarla a otro móvil o no perder nada.
      </p>
      <div className="stack">
        <button className="btn block" onClick={exportBackup}>
          <Icon name="download" size={18} /> Descargar copia de seguridad
        </button>
        <button className="btn block" onClick={() => fileRef.current?.click()}>
          <Icon name="upload" size={18} /> Restaurar una copia
        </button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        <ConfirmButton
          className="btn danger block"
          onConfirm={() => {
            wipe()
            toast('Datos borrados', 'info')
            onClose()
          }}
        >
          <Icon name="trash" size={18} /> Borrar todos los datos
        </ConfirmButton>
      </div>

      <span className="label">Acerca de</span>
      <p className="muted small">
        Serio 2 · v0.1. Datos e imágenes de cartas por cortesía de Scryfall; precios en euros según la tendencia de Cardmarket. Proyecto de fans no
        oficial: Magic: The Gathering es una marca de Wizards of the Coast, que no avala ni patrocina esta aplicación.
      </p>
    </Sheet>
  )
}

export default function Home() {
  const game = useStore((s) => s.game)
  const players = useStore((s) => s.players)
  const history = useStore((s) => s.history)
  const tournaments = useStore((s) => s.tournaments)
  const collection = useStore((s) => s.collection)
  const decks = useStore((s) => s.decks)
  const eloAdjust = useStore((s) => s.eloAdjust)
  const planar = useStore((s) => s.planar)
  const [settings, setSettings] = useState(false)
  const [detail, setDetail] = useState<CardLite | null>(null)
  const cotd = useCardOfTheDay()

  const value = useMemo(() => Object.values(collection).reduce((a, e) => a + entryValue(e), 0), [collection])
  const cardCount = useMemo(() => Object.values(collection).reduce((a, e) => a + e.qty + e.foil, 0), [collection])
  const leader = useMemo(() => computeRanking(players, history, tournaments, eloAdjust).find((r) => r.played > 0), [players, history, tournaments, eloAdjust])
  const live = tournaments.find((t) => !t.finishedAt)

  return (
    <>
      <motion.header className="hero" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        <Logo size={76} />
        <div className="hero-text">
          <h1 className="wordmark">
            <span className="grad-text">SERIO</span> <em>2</em>
          </h1>
          <p>El grimorio del grupo</p>
        </div>
        <button className="icon-btn" onClick={() => setSettings(true)} aria-label="Ajustes">
          <Icon name="sliders" size={20} />
        </button>
      </motion.header>

      <SessionBar />

      <motion.section className="bento" variants={stagger} initial="hidden" animate="show">
        <Tile to="/partida" icon="heart" title={game ? 'Partida en curso' : 'Jugar Partida'} tone="life" wide>
          {game ? `${game.seats.length} jugadores · toca para volver a la mesa` : 'Vidas para 2 a 6 jugadores en un solo móvil'}
        </Tile>
        <Tile to={live ? `/torneos/${live.id}` : '/torneos'} icon="trophy" title="Torneos" tone="gold">
          {live ? `En juego: ${live.name}` : tournaments.length ? `${tournaments.length} disputados` : 'Liga, suizo o eliminatoria'}
        </Tile>
        <Tile to="/ranking" icon="crown" title="Ranking" tone="pink">
          {leader ? `Líder: ${leader.name} · ${leader.elo}` : 'La clasificación del grupo'}
        </Tile>
        <Tile to="/cartas" icon="search" title="Buscar cartas" tone="blue">
          Todas las cartas, con precio
        </Tile>
        <Tile to="/coleccion" icon="cards" title="Colección" tone="green">
          {cardCount ? (
            <>
              {cardCount} cartas · <CountUp value={value} format={eur} />
            </>
          ) : decks.length ? (
            `Tus cartas y ${decks.length} ${decks.length === 1 ? 'mazo' : 'mazos'}`
          ) : (
            'Tus cartas, tus mazos y lo que valen'
          )}
        </Tile>
        <Tile to="/planos" icon="globe" title="Planos" tone="violet" wide>
          {planar ? 'Viaje en curso · toca para volver al plano actual' : 'Planechase: viaja por el Multiverso'}
        </Tile>
      </motion.section>

      {cotd && (
        <motion.button
          className="cotd iris"
          onClick={() => setDetail(cotd)}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45, duration: 0.6 }}
          whileTap={{ scale: 0.98 }}
        >
          <img src={cotd.art} alt="" loading="lazy" />
          <span className="cotd-shade" />
          <span className="cotd-text">
            <span className="cotd-kicker">
              <Icon name="spark" size={13} /> Carta del día
            </span>
            <strong>{cotd.name}</strong>
            <span className="muted small">
              {cotd.setName}
              {cotd.eur != null && ` · ${eur(cotd.eur)}`}
              {cotd.artist && ` · Ilus. ${cotd.artist}`}
            </span>
          </span>
        </motion.button>
      )}

      <Settings open={settings} onClose={() => setSettings(false)} />
      <CardDetail card={detail} onClose={() => setDetail(null)} />
    </>
  )
}
