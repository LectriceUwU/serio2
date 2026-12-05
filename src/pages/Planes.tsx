import { AnimatePresence, motion, useAnimationControls } from 'motion/react'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { ConfirmButton, PageHead, Sheet, Stepper, Toggle, rise, stagger, toast } from '../components/ui'
import raw from '../data/planes.json'
import { symbolUrl } from '../lib/scryfall'
import { haptic } from '../lib/util'
import { useStore } from '../store'

/* =========================================================
   Datos (generados con `npm run planes` desde Scryfall)
   ========================================================= */
interface PlaneCard {
  id: string
  name: string
  nameEn: string
  kind: 'plane' | 'phenomenon'
  typeLine: string
  text: string
  img: string
  imgLarge: string
  art: string
  pack: string
  es: boolean
}
interface Pack {
  id: string
  name: string
  year: number
  extra: boolean
  planes: number
  phenomena: number
}

const ALL = raw.planes as PlaneCard[]
const PACKS = raw.packs as Pack[]
const BY_ID = new Map(ALL.map((p) => [p.id, p]))
const CLASSIC_PACKS = new Set(PACKS.filter((p) => !p.extra).map((p) => p.id))
const CLASSIC = ALL.filter((p) => CLASSIC_PACKS.has(p.pack))
const CLASSIC_PLANES = CLASSIC.filter((p) => p.kind === 'plane').length
const CLASSIC_PHENOMENA = CLASSIC.length - CLASSIC_PLANES

const isChaosLine = (line: string) => /\{CHAOS\}|\bcaos\b|chaos ensues/i.test(line)

/* =========================================================
   Piezas
   ========================================================= */
function RulesText({ text, flash }: { text: string; flash?: boolean }) {
  return (
    <div className="rules">
      {text.split('\n').map((line, i) => {
        const chaos = isChaosLine(line)
        const parts = line.split(/(\{[^}]+\})/g)
        return (
          <p key={i} className={chaos ? `rule chaos${flash ? ' flash' : ''}` : 'rule'}>
            {chaos && <img className="rule-ico" src={symbolUrl('CHAOS')} alt="Caos" width={18} height={18} />}
            <span>
              {parts.map((part, j) =>
                /^\{[^}]+\}$/.test(part) ? (
                  <img key={j} className="sym" src={symbolUrl(part.slice(1, -1).replace('/', ''))} alt={part} width={15} height={15} />
                ) : (
                  <Fragment key={j}>{part}</Fragment>
                ),
              )}
            </span>
          </p>
        )
      })}
    </div>
  )
}

/** Las cartas de plano son apaisadas, pero la imagen llega girada: aquí se endereza. */
function PlaneImage({ plane }: { plane: PlaneCard }) {
  const [loaded, setLoaded] = useState(false)
  return (
    <span className={`plane-frame${loaded ? ' loaded' : ' skeleton'}`}>
      <img src={plane.img} alt={plane.name} draggable={false} onLoad={() => setLoaded(true)} />
    </span>
  )
}

function Zoom({ plane, onClose }: { plane: PlaneCard; onClose: () => void }) {
  return createPortal(
    <motion.div className="plane-zoom-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.img
        src={plane.imgLarge}
        alt={plane.name}
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.8, opacity: 0 }}
        transition={{ type: 'spring', damping: 22, stiffness: 240 }}
      />
      <p className="plane-zoom-hint">Gira el móvil para leerla en grande · toca para cerrar</p>
    </motion.div>,
    document.body,
  )
}

/* =========================================================
   Dado planar
   ========================================================= */
type Face = 'blank' | 'chaos' | 'pw'

function DieFace({ face }: { face: Face | null }) {
  if (face === 'chaos') return <img src={symbolUrl('CHAOS')} alt="Caos" />
  if (face === 'pw') return <img src={symbolUrl('PW')} alt="Planeswalker" />
  return <span className="die-blank" />
}

/* =========================================================
   Selección personalizada
   ========================================================= */
function CustomSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const saved = useStore((s) => s.customPlanes)
  const setCustomPlanes = useStore((s) => s.setCustomPlanes)
  const startPlanar = useStore((s) => s.startPlanar)
  const [sel, setSel] = useState<Set<string>>(() => new Set(saved))
  const [openPack, setOpenPack] = useState<string | null>(null)
  const [q, setQ] = useState('')

  useEffect(() => {
    if (open) setSel(new Set(useStore.getState().customPlanes))
  }, [open])

  const byPack = useMemo(() => {
    const m = new Map<string, PlaneCard[]>()
    for (const p of ALL) m.set(p.pack, [...(m.get(p.pack) ?? []), p])
    return m
  }, [])

  const found = useMemo(() => {
    const f = q.trim().toLowerCase()
    return f ? ALL.filter((p) => `${p.name} ${p.nameEn} ${p.typeLine}`.toLowerCase().includes(f)).slice(0, 60) : null
  }, [q])

  const toggle = (id: string) =>
    setSel((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  const togglePack = (id: string) =>
    setSel((s) => {
      const cards = byPack.get(id) ?? []
      const n = new Set(s)
      const all = cards.every((c) => n.has(c.id))
      for (const c of cards) {
        if (all) n.delete(c.id)
        else n.add(c.id)
      }
      return n
    })

  const planesSelected = [...sel].filter((id) => BY_ID.get(id)?.kind === 'plane').length
  const begin = () => {
    const ids = [...sel].filter((id) => BY_ID.has(id))
    if (planesSelected < 1) return toast('Elige al menos un plano', 'err')
    setCustomPlanes(ids)
    startPlanar(ids, 'custom')
    haptic([10, 40, 20])
    onClose()
  }

  const row = (p: PlaneCard) => {
    const on = sel.has(p.id)
    return (
      <button key={p.id} className={`pick-row${on ? ' on' : ''}`} onClick={() => toggle(p.id)} aria-pressed={on}>
        <img src={p.art} alt="" loading="lazy" />
        <span className="grow pick-text">
          <strong>{p.name}</strong>
          <span>{p.kind === 'phenomenon' ? 'Fenómeno' : p.typeLine.split('—')[1]?.trim() || 'Plano'}</span>
        </span>
        <span className="pick-check">{on && <Icon name="check" size={16} stroke={2.6} />}</span>
      </button>
    )
  }

  return (
    <Sheet open={open} onClose={onClose} title="Planos personalizados" tall>
      <div className="search" style={{ marginBottom: 12 }}>
        <Icon name="search" size={20} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar un plano…" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
        {q && (
          <button onClick={() => setQ('')} aria-label="Borrar búsqueda">
            <Icon name="x" size={18} />
          </button>
        )}
      </div>

      {found ? (
        <div className="pick-list">
          {found.length ? found.map(row) : <p className="muted small">Ningún plano coincide.</p>}
        </div>
      ) : (
        <div className="stack">
          {PACKS.map((pack) => {
            const cards = byPack.get(pack.id) ?? []
            const n = cards.filter((c) => sel.has(c.id)).length
            const state = n === 0 ? 'none' : n === cards.length ? 'all' : 'some'
            const expanded = openPack === pack.id
            return (
              <div className={`pack ${state}`} key={pack.id}>
                <div className="pack-head">
                  <button className="pack-check" onClick={() => togglePack(pack.id)} aria-label={`Seleccionar todo ${pack.name}`}>
                    {state === 'all' && <Icon name="check" size={18} stroke={2.6} />}
                    {state === 'some' && <Icon name="minus" size={18} stroke={2.6} />}
                  </button>
                  <button className="pack-title" onClick={() => setOpenPack(expanded ? null : pack.id)} aria-expanded={expanded}>
                    <span className="grow">
                      <strong>{pack.name}</strong>
                      <span>
                        {pack.year} · {pack.planes} planos
                        {pack.phenomena > 0 && ` · ${pack.phenomena} fenómenos`}
                        {pack.extra && ' · rarezas'}
                      </span>
                    </span>
                    <span className="pack-count num">
                      {n}/{cards.length}
                    </span>
                    <motion.span animate={{ rotate: expanded ? 90 : 0 }} style={{ display: 'grid' }}>
                      <Icon name="right" size={18} />
                    </motion.span>
                  </button>
                </div>
                <AnimatePresence initial={false}>
                  {expanded && (
                    <motion.div className="pick-list" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                      {cards.map(row)}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
        </div>
      )}

      <div className="pick-footer">
        <span className="grow">
          <strong className="num">{sel.size}</strong> <span className="muted small">seleccionados</span>
        </span>
        {sel.size > 0 && (
          <button className="btn ghost sm" onClick={() => setSel(new Set())}>
            Limpiar
          </button>
        )}
        <button className="btn primary" onClick={begin} disabled={planesSelected < 1}>
          <Icon name="play" size={18} /> Empezar viaje
        </button>
      </div>
    </Sheet>
  )
}

/* =========================================================
   Elección de modo
   ========================================================= */
function Modes() {
  const phenomena = useStore((s) => s.planePhenomena)
  const setPhenomena = useStore((s) => s.setPlanePhenomena)
  const startPlanar = useStore((s) => s.startPlanar)
  const customCount = useStore((s) => s.customPlanes.length)
  const [custom, setCustom] = useState(false)
  const locura = useAnimationControls()
  const arts = useMemo(() => {
    const pick = () => CLASSIC[Math.floor(Math.random() * CLASSIC.length)]?.art
    return [pick(), pick()]
  }, [])

  const startClassic = () => {
    const ids = CLASSIC.filter((p) => phenomena || p.kind === 'plane').map((p) => p.id)
    haptic([10, 40, 20])
    startPlanar(ids, 'clasico')
  }

  return (
    <>
      <PageHead title="Planos" sub="Planechase: viaja por el Multiverso" />
      <motion.div className="mode-list" variants={stagger} initial="hidden" animate="show">
        <motion.button variants={rise} className="mode-card iris" onClick={startClassic} whileTap={{ scale: 0.97 }}>
          {arts[0] && <img src={arts[0]} alt="" />}
          <span className="mode-shade" />
          <span className="mode-body">
            <span className="mode-ico">
              <Icon name="globe" size={26} />
            </span>
            <strong>Planos Clásicos</strong>
            <span className="mode-desc">Juega con todos los planos comunes en el mazo de planos.</span>
            <span className="chips">
              <span className="chip">{CLASSIC_PLANES} planos</span>
              {phenomena && <span className="chip">{CLASSIC_PHENOMENA} fenómenos</span>}
              <span className="chip gold">
                <Icon name="shuffle" size={14} /> Uno al azar
              </span>
            </span>
          </span>
        </motion.button>
        <motion.div variants={rise}>
          <Toggle
            checked={phenomena}
            onChange={setPhenomena}
            label="Incluir fenómenos"
            hint="Sucesos que se resuelven al aparecer y te hacen seguir viajando."
          />
        </motion.div>

        <motion.button variants={rise} className="mode-card custom" onClick={() => setCustom(true)} whileTap={{ scale: 0.97 }}>
          {arts[1] && <img src={arts[1]} alt="" />}
          <span className="mode-shade" />
          <span className="mode-body">
            <span className="mode-ico">
              <Icon name="sliders" size={26} />
            </span>
            <strong>Planos Personalizados</strong>
            <span className="mode-desc">Selecciona un grupo de planos para personalizar tu partida.</span>
            <span className="chips">
              <span className="chip">{customCount ? `${customCount} guardados de la última vez` : `${PACKS.length} packs · ${ALL.length} cartas`}</span>
            </span>
          </span>
        </motion.button>

        <motion.button
          variants={rise}
          className="mode-card locura"
          animate={locura}
          onClick={() => {
            haptic([20, 30, 20, 30, 40])
            locura.start({ x: [0, -10, 9, -7, 6, -3, 0], rotate: [0, -2, 2, -1.5, 1, 0], transition: { duration: 0.5 } })
            toast('LOCURA todavía está cerrada… pronto', 'info')
          }}
        >
          <span className="locura-bg" />
          <span className="mode-body">
            <span className="mode-ico">
              <Icon name="bolt" size={26} />
            </span>
            <strong className="locura-title" data-text="LOCURA">
              LOCURA
            </strong>
            <span className="mode-desc">Planos propios, nada oficiales, con una mecánica un pelín diferente.</span>
            <span className="chips">
              <span className="chip">
                <Icon name="lock" size={14} /> Próximamente
              </span>
            </span>
          </span>
        </motion.button>
      </motion.div>

      <CustomSheet open={custom} onClose={() => setCustom(false)} />
    </>
  )
}

/* =========================================================
   Mesa de planos
   ========================================================= */
function Table() {
  const planar = useStore((s) => s.planar)!
  const planeswalk = useStore((s) => s.planeswalk)
  const planarBack = useStore((s) => s.planarBack)
  const planarRoll = useStore((s) => s.planarRoll)
  const planarCounters = useStore((s) => s.planarCounters)
  const endPlanar = useStore((s) => s.endPlanar)
  const gameOn = useStore((s) => !!s.game)
  const navigate = useNavigate()
  const [zoom, setZoom] = useState(false)
  const [face, setFace] = useState<Face | null>(null)
  const [rolling, setRolling] = useState(false)
  const [chaos, setChaos] = useState(false)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const plane = planar.current ? BY_ID.get(planar.current) : undefined

  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout)
    },
    [],
  )
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms))

  const walk = () => {
    haptic([15, 40, 25])
    setFace(null)
    setChaos(false)
    planeswalk()
  }

  const roll = () => {
    if (rolling) return
    setRolling(true)
    setChaos(false)
    haptic(12)
    planarRoll()
    const r = Math.floor(Math.random() * 6)
    const result: Face = r === 0 ? 'pw' : r === 1 ? 'chaos' : 'blank'
    const spin: Face[] = ['blank', 'chaos', 'blank', 'pw', 'blank', 'blank', 'chaos', 'blank', 'pw']
    spin.forEach((f, i) => later(() => setFace(f), i * 75))
    later(
      () => {
        setFace(result)
        setRolling(false)
        if (result === 'chaos') {
          haptic([30, 40, 30])
          setChaos(true)
        } else if (result === 'pw') {
          haptic([20, 30, 60])
          later(walk, 1100)
        }
      },
      spin.length * 75 + 60,
    )
  }

  if (!plane)
    return (
      <>
        <PageHead title="Planos" />
        <p className="muted">No quedan planos en el mazo.</p>
        <button className="btn" style={{ marginTop: 12 }} onClick={endPlanar}>
          Elegir otro mazo
        </button>
      </>
    )

  const phenomenon = plane.kind === 'phenomenon'
  const label = face === 'chaos' ? '¡Caos!' : face === 'pw' ? '¡A viajar!' : face === 'blank' ? 'Nada' : 'Dado planar'

  return (
    <>
      <PageHead
        title="Planos"
        sub={`${planar.mode === 'clasico' ? 'Clásicos' : 'Personalizados'} · quedan ${planar.deck.length} de ${planar.total}`}
        right={
          gameOn ? (
            <button className="btn" onClick={() => navigate('/partida')}>
              <Icon name="heart" size={18} /> Partida
            </button>
          ) : undefined
        }
      />

      <div className="plane-stage">
        <AnimatePresence mode="wait">
          <motion.div
            key={plane.id}
            className="plane-wrap"
            initial={{ opacity: 0, scale: 0.4, rotateY: -100, filter: 'blur(14px) brightness(3)' }}
            animate={{ opacity: 1, scale: 1, rotateY: 0, filter: 'blur(0px) brightness(1)' }}
            exit={{ opacity: 0, scale: 1.5, rotateY: 60, filter: 'blur(18px) brightness(2.5)' }}
            transition={{ type: 'spring', damping: 17, stiffness: 150 }}
          >
            <span className="plane-portal" />
            <button className={`plane-card iris${phenomenon ? ' phenomenon' : ''}`} onClick={() => setZoom(true)} aria-label={`Ampliar ${plane.name}`}>
              <PlaneImage plane={plane} />
              <span className="plane-zoom-btn">
                <Icon name="zoom" size={17} />
              </span>
            </button>
          </motion.div>
        </AnimatePresence>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={plane.id}
          className={`plane-info panel${chaos ? ' chaos-on' : ''}`}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ delay: 0.12 }}
        >
          <span className={`chip${phenomenon ? ' gold' : ''}`}>
            <Icon name={phenomenon ? 'bolt' : 'globe'} size={14} /> {plane.typeLine}
          </span>
          <h2>{plane.name}</h2>
          {plane.nameEn !== plane.name && <p className="muted small">{plane.nameEn}</p>}
          <RulesText text={plane.text} flash={chaos} />
          {phenomenon && <p className="phenomenon-note">Fenómeno: resuélvelo y vuelve a viajar.</p>}
        </motion.div>
      </AnimatePresence>

      <div className="plane-controls">
        <button className={`planar-die${rolling ? ' rolling' : ''}${face ? ` ${face}` : ''}`} onClick={roll} disabled={rolling} aria-label="Lanzar el dado planar">
          <motion.span
            key={`${face}-${rolling}`}
            className="planar-die-face"
            initial={{ rotate: rolling ? -90 : 0, scale: rolling ? 0.7 : 1.35 }}
            animate={{ rotate: 0, scale: 1 }}
            transition={{ type: 'spring', damping: 12, stiffness: 260 }}
          >
            <DieFace face={face} />
          </motion.span>
        </button>
        <div className="grow plane-side">
          <strong className={`die-label ${face ?? ''}`}>{label}</strong>
          <span className="muted small">
            {planar.rolls === 0 ? 'La primera tirada del turno es gratis' : (
              <>
                Siguiente tirada: <img className="sym" src={symbolUrl(String(Math.min(planar.rolls, 20)))} alt={`{${planar.rolls}}`} width={15} height={15} />
              </>
            )}
          </span>
          {planar.rolls > 0 && (
            <button className="btn sm" onClick={() => planarRoll(true)}>
              <Icon name="refresh" size={15} /> Nuevo turno
            </button>
          )}
        </div>
      </div>

      <button className="btn primary big block" onClick={walk}>
        <Icon name="spark" size={20} /> {phenomenon ? 'Resolver y seguir viajando' : 'Caminar por los planos'}
      </button>

      <div className="plane-extra">
        <div className="row">
          <span className="muted small">Contadores</span>
          <Stepper value={planar.counters} onChange={(v) => planarCounters(v - planar.counters)} />
        </div>
        <button className="btn sm" onClick={planarBack} disabled={planar.seen.length === 0}>
          <Icon name="undo" size={15} /> Plano anterior
        </button>
      </div>

      <ConfirmButton className="btn ghost block" onConfirm={endPlanar}>
        <Icon name="x" size={18} /> Terminar viaje
      </ConfirmButton>

      <AnimatePresence>{zoom && <Zoom plane={plane} onClose={() => setZoom(false)} />}</AnimatePresence>
    </>
  )
}

export default function Planes() {
  const active = useStore((s) => !!s.planar)
  return active ? <Table /> : <Modes />
}
