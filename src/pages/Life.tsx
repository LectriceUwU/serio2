import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { Logo } from '../components/Logo'
import { Avatar, ConfirmButton, PageHead, Segmented, Sheet, ThemePicker, Toggle, rise, stagger, toast } from '../components/ui'
import { fireConfetti } from '../lib/confetti'
import { THEME_KEYS, nextTheme, themeVars, type ThemeKey } from '../lib/themes'
import { haptic } from '../lib/util'
import { isDead, useStore, type Facing, type Seat, type SeatConfig } from '../store'

/* =========================================================
   Preparación de la partida
   ========================================================= */
function Setup() {
  const players = useStore((s) => s.players)
  const addPlayer = useStore((s) => s.addPlayer)
  const startGame = useStore((s) => s.startGame)
  const facing = useStore((s) => s.facing)
  const setFacing = useStore((s) => s.setFacing)
  const session = useStore((s) => s.players.find((p) => p.id === s.session))
  const [count, setCount] = useState(players.length >= 4 ? 4 : 2)
  const [life, setLife] = useState(20)
  const [ranked, setRanked] = useState(false)
  const [seats, setSeats] = useState<SeatConfig[]>(() =>
    Array.from({ length: 6 }, (_, i) =>
      // quien tiene la sesión iniciada se sienta en el primer asiento
      i === 0 && session ? { playerId: session.id, name: session.name, theme: session.theme } : { name: '', theme: THEME_KEYS[i] },
    ),
  )

  const patch = (i: number, p: Partial<SeatConfig>) => setSeats((s) => s.map((x, j) => (j === i ? { ...x, ...p } : x)))

  const togglePlayer = (id: string) => {
    const p = players.find((x) => x.id === id)
    if (!p) return
    const at = seats.findIndex((s, i) => i < count && s.playerId === id)
    if (at >= 0) return patch(at, { playerId: undefined, name: '', theme: THEME_KEYS[at] })
    const free = seats.findIndex((s, i) => i < count && !s.playerId && !s.name.trim())
    if (free < 0) return toast('La mesa está llena', 'info')
    patch(free, { playerId: p.id, name: p.name, theme: p.theme })
  }

  const begin = () => {
    const cfg: SeatConfig[] = seats.slice(0, count).map((s, i) => {
      const name = s.name.trim()
      if (s.playerId) return { ...s, name: name || `Jugador ${i + 1}` }
      if (name) {
        const p = addPlayer(name, s.theme)
        return { playerId: p.id, name: p.name, theme: s.theme }
      }
      return { name: `Jugador ${i + 1}`, theme: s.theme }
    })
    haptic([10, 40, 20])
    startGame(cfg, life, ranked)
  }

  return (
    <>
      <PageHead title="Jugar Partida" sub="Prepara la mesa y a jugar" />
      <motion.div variants={stagger} initial="hidden" animate="show" className="stack" style={{ gap: 14 }}>
        <motion.div variants={rise} className="chips">
          <button
            className="chip gold"
            onClick={() => {
              setCount(2)
              setLife(20)
            }}
          >
            <Icon name="swords" size={15} /> Duelo · 20
          </button>
          <button
            className="chip gold"
            onClick={() => {
              setCount(4)
              setLife(40)
            }}
          >
            <Icon name="crown" size={15} /> Commander · 40
          </button>
          <button
            className="chip gold"
            onClick={() => {
              setCount(4)
              setLife(30)
            }}
          >
            <Icon name="users" size={15} /> Gigante de dos cabezas · 30
          </button>
        </motion.div>

        <motion.div variants={rise} className="panel">
          <span className="label">Jugadores</span>
          <Segmented full value={count} onChange={setCount} options={[2, 3, 4, 5, 6].map((n) => ({ value: n, label: n }))} />
          <span className="label">Vida inicial</span>
          <Segmented full value={life} onChange={setLife} options={[20, 25, 30, 40].map((n) => ({ value: n, label: n }))} />
          <span className="label">Orientación</span>
          <Segmented<Facing>
            full
            value={facing}
            onChange={setFacing}
            options={[
              { value: 'mesa', label: 'Mesa (cada uno en su lado)' },
              { value: 'pantalla', label: 'Pantalla' },
            ]}
          />
        </motion.div>

        <motion.div variants={rise} className="panel">
          <span className="label">¿Quién se sienta?</span>
          {players.length > 0 && (
            <div className="chips" style={{ marginBottom: 12 }}>
              {players.map((p) => {
                const on = seats.some((s, i) => i < count && s.playerId === p.id)
                return (
                  <button key={p.id} className={`chip${on ? ' on' : ''}`} onClick={() => togglePlayer(p.id)}>
                    <Avatar name={p.name} theme={p.theme} size={20} /> {p.name}
                  </button>
                )
              })}
            </div>
          )}
          <div className="stack">
            <AnimatePresence initial={false}>
              {seats.slice(0, count).map((s, i) => (
                <motion.div
                  key={i}
                  className="row"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                >
                  <button
                    className="swatch"
                    style={themeVars(s.theme)}
                    onClick={() => patch(i, { theme: nextTheme(s.theme) })}
                    aria-label="Cambiar color"
                  />
                  <input
                    className="input"
                    placeholder={`Jugador ${i + 1}`}
                    value={s.name}
                    maxLength={18}
                    onChange={(e) => patch(i, { name: e.target.value, playerId: undefined })}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
          <p className="muted small" style={{ marginTop: 10 }}>
            Los nombres que escribas se guardan en el grupo.
          </p>
        </motion.div>

        <motion.div variants={rise}>
          <Toggle
            checked={ranked}
            onChange={setRanked}
            label="Cuenta para el ranking"
            hint={ranked ? 'El resultado moverá el Elo de los jugadores del grupo.' : 'Partida amistosa: se guarda en el historial, pero no toca el ranking.'}
          />
        </motion.div>

        <motion.button variants={rise} className="btn primary big block" onClick={begin} whileTap={{ scale: 0.96 }}>
          <Icon name="play" size={20} /> Empezar partida
        </motion.button>
      </motion.div>
    </>
  )
}

/* =========================================================
   Distribución de la mesa
   ========================================================= */
type Rot = 0 | 90 | -90 | 180
interface Layout {
  cols: number
  rows: string
  cells: { span: number; rot: Rot }[]
  orbY: string
}

function computeLayout(n: number, facing: Facing, landscape: boolean): Layout {
  const c = (rot: Rot, span = 1) => ({ rot, span })
  if (facing === 'pantalla') {
    if (landscape) {
      if (n === 2) return { cols: 2, rows: '1fr', cells: [c(0), c(0)], orbY: '50%' }
      if (n === 3) return { cols: 3, rows: '1fr', cells: [c(0), c(0), c(0)], orbY: '50%' }
      if (n === 4) return { cols: 2, rows: '1fr 1fr', cells: [c(0), c(0), c(0), c(0)], orbY: '50%' }
      if (n === 5) return { cols: 6, rows: '1fr 1fr', cells: [c(0, 2), c(0, 2), c(0, 2), c(0, 3), c(0, 3)], orbY: '50%' }
      return { cols: 3, rows: '1fr 1fr', cells: Array.from({ length: 6 }, () => c(0)), orbY: '50%' }
    }
    if (n === 2) return { cols: 1, rows: '1fr 1fr', cells: [c(0), c(0)], orbY: '50%' }
    const rows = Math.ceil(n / 2)
    return {
      cols: 2,
      rows: `repeat(${rows}, 1fr)`,
      cells: Array.from({ length: n }, (_, i) => c(0, n % 2 === 1 && i === n - 1 ? 2 : 1)),
      orbY: n === 3 ? '50%' : n === 5 ? '33.3%' : '50%',
    }
  }
  if (landscape) {
    if (n === 2) return { cols: 2, rows: '1fr', cells: [c(90), c(-90)], orbY: '50%' }
    if (n === 3) return { cols: 2, rows: '1fr 1fr', cells: [c(180), c(180), c(0, 2)], orbY: '50%' }
    if (n === 4) return { cols: 2, rows: '1fr 1fr', cells: [c(180), c(180), c(0), c(0)], orbY: '50%' }
    if (n === 5) return { cols: 6, rows: '1fr 1fr', cells: [c(180, 2), c(180, 2), c(180, 2), c(0, 3), c(0, 3)], orbY: '50%' }
    return { cols: 3, rows: '1fr 1fr', cells: [c(180), c(180), c(180), c(0), c(0), c(0)], orbY: '50%' }
  }
  if (n === 2) return { cols: 1, rows: '1fr 1fr', cells: [c(180), c(0)], orbY: '50%' }
  if (n === 3) return { cols: 2, rows: '1.35fr 1fr', cells: [c(90), c(-90), c(0, 2)], orbY: '57.4%' }
  if (n === 4) return { cols: 2, rows: '1fr 1fr', cells: [c(90), c(-90), c(90), c(-90)], orbY: '50%' }
  if (n === 5) return { cols: 2, rows: '1fr 1fr 0.75fr', cells: [c(90), c(-90), c(90), c(-90), c(0, 2)], orbY: '36.4%' }
  return { cols: 2, rows: '1fr 1fr 1fr', cells: [c(90), c(-90), c(90), c(-90), c(90), c(-90)], orbY: '50%' }
}

function useMediaQuery(q: string) {
  const [on, setOn] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const fn = () => setOn(m.matches)
    m.addEventListener('change', fn)
    return () => m.removeEventListener('change', fn)
  }, [q])
  return on
}

/* =========================================================
   Panel de un jugador
   ========================================================= */
function SeatPanel({
  seat,
  others,
  rot,
  span,
  highlight,
  starter,
  onEdit,
}: {
  seat: Seat
  others: Seat[]
  rot: Rot
  span: number
  highlight: boolean
  starter: boolean
  onEdit: () => void
}) {
  const changeLife = useStore((s) => s.changeLife)
  const changePoison = useStore((s) => s.changePoison)
  const changeCmd = useStore((s) => s.changeCmd)
  const [delta, setDelta] = useState(0)
  const [flash, setFlash] = useState({ k: 0, dir: 1 })
  const [counters, setCounters] = useState(false)
  const deltaTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const hold = useRef<{ t?: ReturnType<typeof setTimeout>; i?: ReturnType<typeof setInterval> }>({})
  const dead = isDead(seat)
  const low = !dead && seat.life <= 5
  const cmdMax = Math.max(0, ...Object.values(seat.cmd))

  const bump = useCallback(
    (d: number) => {
      changeLife(seat.id, d)
      haptic(d < 0 ? 12 : 7)
      setDelta((x) => x + d)
      setFlash((f) => ({ k: f.k + 1, dir: d }))
      clearTimeout(deltaTimer.current)
      deltaTimer.current = setTimeout(() => setDelta(0), 1700)
    },
    [changeLife, seat.id],
  )

  const release = useCallback(() => {
    clearTimeout(hold.current.t)
    clearInterval(hold.current.i)
  }, [])
  useEffect(() => () => {
    release()
    clearTimeout(deltaTimer.current)
  }, [release])

  const press = (d: number) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return
      release()
      bump(d)
      hold.current.t = setTimeout(() => {
        hold.current.i = setInterval(() => bump(d), 85)
      }, 420)
    },
    onPointerUp: release,
    onPointerLeave: release,
    onPointerCancel: release,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  })

  const side = rot === 90 || rot === -90
  return (
    <div
      className={`seat-cell${dead ? ' dead' : ''}${highlight ? ' hl' : ''}${low ? ' low' : ''}`}
      style={{ gridColumn: `span ${span}`, ...themeVars(seat.theme) }}
    >
      <div className={`seat${side ? ' side' : ''}`} style={{ '--rot': `${rot}deg` } as CSSProperties}>
        <div className="seat-bg" />
        <motion.div
          key={flash.k}
          className={`seat-flash ${flash.dir > 0 ? 'up' : 'down'}`}
          initial={{ opacity: flash.k ? 0.55 : 0 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 0.55 }}
        />
        <button className="seat-half minus" aria-label={`Restar vida a ${seat.name}`} {...press(-1)}>
          <Icon name="minus" size={30} stroke={2.4} />
        </button>
        <button className="seat-half plus" aria-label={`Sumar vida a ${seat.name}`} {...press(1)}>
          <Icon name="plus" size={30} stroke={2.4} />
        </button>

        <div className="seat-center">
          <button className="seat-name" onClick={onEdit}>
            {seat.name}
          </button>
          <div className="seat-life-wrap">
            <AnimatePresence>
              {delta !== 0 && (
                <motion.span
                  className={`seat-delta ${delta > 0 ? 'up' : 'down'}`}
                  initial={{ opacity: 0, y: 10, scale: 0.6 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -18, scale: 0.8 }}
                  transition={{ type: 'spring', damping: 18, stiffness: 400 }}
                >
                  {delta > 0 ? '+' : '−'}
                  {Math.abs(delta)}
                </motion.span>
              )}
            </AnimatePresence>
            <motion.span
              key={seat.life}
              className="seat-life num"
              initial={{ scale: 1.16, y: flash.dir > 0 ? 6 : -6 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: 'spring', damping: 14, stiffness: 420 }}
            >
              {seat.life}
            </motion.span>
          </div>
          <div className="seat-chips">
            <button className={`seat-chip${seat.poison ? ' on' : ''}`} onClick={() => setCounters(true)} aria-label="Veneno">
              <Icon name="drop" size={15} /> {seat.poison}
            </button>
            <button className={`seat-chip${cmdMax ? ' on' : ''}`} onClick={() => setCounters(true)} aria-label="Daño de comandante">
              <Icon name="swords" size={15} /> {cmdMax}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {dead && (
            <motion.div
              className="seat-dead"
              initial={{ opacity: 0, scale: 1.6, rotate: -12 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', damping: 14, stiffness: 220 }}
            >
              <Icon name="skull" size={54} stroke={1.4} />
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {starter && (
            <motion.div
              className="seat-starter"
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ type: 'spring', damping: 12, stiffness: 240 }}
            >
              <Icon name="spark" size={22} /> ¡Empiezas tú!
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {counters && (
            <motion.div
              className="seat-overlay"
              initial={{ opacity: 0, y: '100%' }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 340 }}
            >
              <div className="seat-counters">
                <div className="counter">
                  <span className="counter-label">
                    <Icon name="drop" size={14} /> Veneno
                  </span>
                  <div className="counter-ctl">
                    <button onClick={() => changePoison(seat.id, -1)} aria-label="Menos veneno">
                      <Icon name="minus" size={18} />
                    </button>
                    <b className={seat.poison >= 10 ? 'lethal' : ''}>{seat.poison}</b>
                    <button onClick={() => changePoison(seat.id, 1)} aria-label="Más veneno">
                      <Icon name="plus" size={18} />
                    </button>
                  </div>
                </div>
                {others.map((o) => {
                  const v = seat.cmd[o.id] ?? 0
                  return (
                    <div className="counter" key={o.id} style={themeVars(o.theme)}>
                      <span className="counter-label">
                        <i className="dot" /> Cmd · {o.name}
                      </span>
                      <div className="counter-ctl">
                        <button onClick={() => changeCmd(seat.id, o.id, -1)} aria-label="Menos daño">
                          <Icon name="minus" size={18} />
                        </button>
                        <b className={v >= 21 ? 'lethal' : ''}>{v}</b>
                        <button onClick={() => changeCmd(seat.id, o.id, 1)} aria-label="Más daño">
                          <Icon name="plus" size={18} />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
              <button className="seat-overlay-close" onClick={() => setCounters(false)} aria-label="Cerrar contadores">
                <Icon name="check" size={22} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

/* =========================================================
   Dados y moneda
   ========================================================= */
type Tool = 'd20' | 'd6' | 'coin'

function ToolOverlay({ tool, onClose }: { tool: Tool; onClose: () => void }) {
  const [roll, setRoll] = useState(0)
  const [shown, setShown] = useState<number | string>('')
  const [settled, setSettled] = useState(false)
  const sides = tool === 'd20' ? 20 : 6

  useEffect(() => {
    setSettled(false)
    haptic(15)
    if (tool === 'coin') {
      const res = Math.random() < 0.5 ? 'Cara' : 'Cruz'
      setShown(res)
      const t = setTimeout(() => {
        setSettled(true)
        haptic([20, 30, 20])
      }, 1100)
      return () => clearTimeout(t)
    }
    const final = 1 + Math.floor(Math.random() * sides)
    let n = 0
    const i = setInterval(() => {
      n++
      if (n >= 14) {
        clearInterval(i)
        setShown(final)
        setSettled(true)
        haptic([20, 30, 20])
        if (tool === 'd20' && final === 20) fireConfetti({ count: 90 })
      } else setShown(1 + Math.floor(Math.random() * sides))
    }, 65)
    return () => clearInterval(i)
  }, [roll, tool, sides])

  return createPortal(
    <motion.div className="tool-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setRoll((r) => r + 1)}>
      {tool === 'coin' ? (
        <div className="coin-stage">
          <motion.div
            key={roll}
            className="coin"
            initial={{ rotateX: 0, y: 0 }}
            animate={{ rotateX: shown === 'Cara' ? 1800 : 1980, y: [0, -160, 0] }}
            transition={{ duration: 1.1, ease: [0.2, 0.7, 0.3, 1] }}
          >
            <div className="coin-face front">
              <Icon name="crown" size={70} stroke={1.4} />
            </div>
            <div className="coin-face back">
              <Icon name="skull" size={70} stroke={1.4} />
            </div>
          </motion.div>
        </div>
      ) : (
        <motion.div
          key={roll}
          className={`die ${tool}${settled && tool === 'd20' && shown === 20 ? ' crit' : ''}${settled && tool === 'd20' && shown === 1 ? ' fumble' : ''}`}
          initial={{ rotate: -200, scale: 0.3 }}
          animate={{ rotate: 0, scale: 1 }}
          transition={{ type: 'spring', damping: 11, stiffness: 120 }}
        >
          <svg viewBox="0 0 200 200" className="die-shape" aria-hidden="true">
            {tool === 'd20' ? (
              <>
                <polygon points="100,6 181,53 181,147 100,194 19,147 19,53" />
                <polygon className="inner" points="100,44 152,134 48,134" />
                <path className="inner" d="M100 6v38M181 53l-29 81M19 53l29 81M100 194l-52-60M100 194l52-60M19 53l81-9M181 53l-81-9M19 147l29-13M181 147l-29-13" />
              </>
            ) : (
              <rect x="22" y="22" width="156" height="156" rx="30" />
            )}
          </svg>
          <motion.span key={String(shown)} className="die-num num" initial={{ scale: settled ? 1.7 : 0.9, opacity: 0.5 }} animate={{ scale: 1, opacity: 1 }}>
            {shown}
          </motion.span>
        </motion.div>
      )}
      <motion.p key={`${roll}-${settled}`} className="tool-result" initial={{ opacity: 0, y: 10 }} animate={{ opacity: settled ? 1 : 0, y: 0 }}>
        {tool === 'coin' ? shown : tool === 'd20' && shown === 20 ? '¡Crítico!' : tool === 'd20' && shown === 1 ? 'Pifia…' : tool.toUpperCase()}
      </motion.p>
      <p className="tool-hint">Toca para volver a lanzar</p>
      <button
        className="btn"
        onClick={(e) => {
          e.stopPropagation()
          onClose()
        }}
      >
        <Icon name="x" size={18} /> Cerrar
      </button>
    </motion.div>,
    document.body,
  )
}

/* =========================================================
   Mesa
   ========================================================= */
function Board() {
  const game = useStore((s) => s.game)!
  const facing = useStore((s) => s.facing)
  const setFacing = useStore((s) => s.setFacing)
  const resetGame = useStore((s) => s.resetGame)
  const endGame = useStore((s) => s.endGame)
  const patchSeat = useStore((s) => s.patchSeat)
  const setRanked = useStore((s) => s.setRanked)
  const players = useStore((s) => s.players)
  const navigate = useNavigate()
  const landscape = useMediaQuery('(orientation: landscape)')
  const [menu, setMenu] = useState(false)
  const [tool, setTool] = useState<Tool | null>(null)
  const [pick, setPick] = useState<{ idx: number; final: boolean } | null>(null)
  const [askWinner, setAskWinner] = useState(false)
  const [winner, setWinner] = useState<Seat | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [dismissed, setDismissed] = useState(false)

  const n = game.seats.length
  const layout = useMemo(() => computeLayout(n, facing, landscape), [n, facing, landscape])
  const alive = game.seats.filter((s) => !isDead(s))
  const lastStanding = n > 1 && alive.length === 1 ? alive[0] : null
  const editSeat = game.seats.find((s) => s.id === editing)

  useEffect(() => {
    if (!lastStanding) setDismissed(false)
  }, [lastStanding])

  // Mantén la pantalla encendida durante la partida
  useEffect(() => {
    type Lock = { release: () => Promise<void> }
    let lock: Lock | null = null
    const wl = (navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<Lock> } }).wakeLock
    const request = async () => {
      try {
        lock = (await wl?.request('screen')) ?? null
      } catch {
        /* no disponible */
      }
    }
    const onVis = () => document.visibilityState === 'visible' && request()
    request()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      lock?.release().catch(() => {})
    }
  }, [])

  const pickStarter = () => {
    setMenu(false)
    const target = Math.floor(Math.random() * n)
    const steps = n * 3 + target + 1
    let i = 0
    const tick = () => {
      const idx = i % n
      const final = i === steps - 1
      setPick({ idx, final })
      haptic(final ? [30, 40, 60] : 5)
      i++
      if (final) {
        setTimeout(() => setPick(null), 3200)
        return
      }
      const p = i / steps
      setTimeout(tick, 70 + p * p * 330)
    }
    setTimeout(tick, 350)
  }

  const declare = (seat: Seat) => {
    endGame(seat.id)
    setAskWinner(false)
    setMenu(false)
    setWinner(seat)
    haptic([30, 50, 30, 50, 80])
    fireConfetti()
    setTimeout(() => fireConfetti({ x: 0.25, y: 0.6, count: 90 }), 350)
    setTimeout(() => fireConfetti({ x: 0.75, y: 0.6, count: 90 }), 650)
  }

  const toggleFullscreen = () => {
    const el = document.documentElement
    if (document.fullscreenElement) document.exitFullscreen?.()
    else el.requestFullscreen?.().catch(() => toast('Pantalla completa no disponible aquí', 'info'))
    setMenu(false)
  }

  const openTool = (t: Tool) => {
    setMenu(false)
    setTimeout(() => setTool(t), 180)
  }

  return (
    <div className="board" style={{ gridTemplateColumns: `repeat(${layout.cols}, 1fr)`, gridTemplateRows: layout.rows }}>
      {game.seats.map((seat, i) => (
        <SeatPanel
          key={seat.id}
          seat={seat}
          others={game.seats.filter((s) => s.id !== seat.id)}
          rot={layout.cells[i].rot}
          span={layout.cells[i].span}
          highlight={pick?.idx === i}
          starter={!!pick?.final && pick.idx === i}
          onEdit={() => setEditing(seat.id)}
        />
      ))}

      <div className="orb-anchor" style={{ top: layout.orbY }}>
        <motion.button className="orb" onClick={() => setMenu(true)} whileTap={{ scale: 0.86 }} aria-label="Menú de la mesa">
          <Logo size={44} />
        </motion.button>
        <AnimatePresence>
          {lastStanding && !winner && !dismissed && (
            <motion.div
              className="orb-win"
              style={themeVars(lastStanding.theme)}
              initial={{ opacity: 0, scale: 0.5, y: 0 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.5 }}
              transition={{ type: 'spring', damping: 16, stiffness: 260 }}
            >
              <button onClick={() => declare(lastStanding)}>
                <Icon name="crown" size={17} /> Gana {lastStanding.name}
              </button>
              <button className="orb-win-x" onClick={() => setDismissed(true)} aria-label="Descartar">
                <Icon name="x" size={15} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Menú de la mesa */}
      <Sheet open={menu} onClose={() => setMenu(false)} title="Mesa">
        <div className="menu-grid">
          <button className="menu-tile t-gold" onClick={pickStarter}>
            <Icon name="shuffle" size={26} />
            ¿Quién empieza?
          </button>
          <button className="menu-tile t-violet" onClick={() => openTool('d20')}>
            <Icon name="dice" size={26} />
            Dado D20
          </button>
          <button className="menu-tile t-blue" onClick={() => openTool('d6')}>
            <Icon name="dice" size={26} />
            Dado D6
          </button>
          <button className="menu-tile t-pink" onClick={() => openTool('coin')}>
            <Icon name="coin" size={26} />
            Moneda
          </button>
          <button
            className="menu-tile t-green"
            onClick={() => {
              setMenu(false)
              setAskWinner(true)
            }}
          >
            <Icon name="flag" size={26} />
            Terminar partida
          </button>
          <button className="menu-tile t-cyan" onClick={() => navigate('/planos')}>
            <Icon name="globe" size={26} />
            Planos
          </button>
        </div>
        <div style={{ marginTop: 12 }}>
          <Toggle
            checked={!!game.ranked}
            onChange={setRanked}
            label="Cuenta para el ranking"
            hint={game.ranked ? 'El resultado moverá el Elo del grupo.' : 'Partida amistosa.'}
          />
        </div>
        <span className="label">Orientación</span>
        <Segmented<Facing>
          full
          value={facing}
          onChange={setFacing}
          options={[
            { value: 'mesa', label: 'Mesa' },
            { value: 'pantalla', label: 'Pantalla' },
          ]}
        />
        <div className="stack" style={{ marginTop: 16 }}>
          <ConfirmButton
            className="btn block"
            onConfirm={() => {
              resetGame()
              setMenu(false)
              toast('Vidas reiniciadas', 'info')
            }}
          >
            <Icon name="refresh" size={18} /> Reiniciar vidas
          </ConfirmButton>
          <button className="btn block" onClick={toggleFullscreen}>
            <Icon name="expand" size={18} /> Pantalla completa
          </button>
          <button className="btn block" onClick={() => navigate('/')}>
            <Icon name="home" size={18} /> Ir al inicio (la partida se guarda)
          </button>
          <ConfirmButton className="btn danger block" onConfirm={() => endGame(null)}>
            <Icon name="trash" size={18} /> Descartar partida
          </ConfirmButton>
        </div>
      </Sheet>

      {/* ¿Quién ha ganado? */}
      <Sheet open={askWinner} onClose={() => setAskWinner(false)} title="¿Quién ha ganado?">
        <div style={{ marginBottom: 12 }}>
          <Toggle
            checked={!!game.ranked}
            onChange={setRanked}
            label="Cuenta para el ranking"
            hint={game.ranked ? 'El resultado moverá el Elo del grupo.' : 'Partida amistosa: no toca el ranking.'}
          />
        </div>
        <div className="list">
          {[...game.seats]
            .sort((a, b) => Number(isDead(a)) - Number(isDead(b)) || b.life - a.life)
            .map((s) => (
              <button key={s.id} className="list-item" onClick={() => declare(s)}>
                <Avatar name={s.name} theme={s.theme} size={40} />
                <span className="grow">
                  <strong>{s.name}</strong>
                  <br />
                  <span className="muted small">{isDead(s) ? 'Derrotado' : `${s.life} vidas`}</span>
                </span>
                <Icon name="crown" size={20} />
              </button>
            ))}
        </div>
        <button className="btn ghost block" style={{ marginTop: 14 }} onClick={() => endGame(null)}>
          Salir sin registrar resultado
        </button>
      </Sheet>

      {/* Editar asiento */}
      <Sheet open={!!editSeat} onClose={() => setEditing(null)} title="Jugador">
        {editSeat && (
          <>
            <span className="label">Nombre</span>
            <input
              className="input"
              value={editSeat.name}
              maxLength={18}
              onChange={(e) => patchSeat(editSeat.id, { name: e.target.value, playerId: undefined })}
            />
            <span className="label">Color</span>
            <ThemePicker value={editSeat.theme} onChange={(theme: ThemeKey) => patchSeat(editSeat.id, { theme })} />
            {players.length > 0 && (
              <>
                <span className="label">Del grupo</span>
                <div className="chips">
                  {players.map((p) => (
                    <button
                      key={p.id}
                      className={`chip${editSeat.playerId === p.id ? ' on' : ''}`}
                      onClick={() => patchSeat(editSeat.id, { playerId: p.id, name: p.name, theme: p.theme })}
                    >
                      <Avatar name={p.name} theme={p.theme} size={20} /> {p.name}
                    </button>
                  ))}
                </div>
              </>
            )}
            <button className="btn primary block" style={{ marginTop: 18 }} onClick={() => setEditing(null)}>
              Hecho
            </button>
          </>
        )}
      </Sheet>

      <AnimatePresence>{tool && <ToolOverlay tool={tool} onClose={() => setTool(null)} />}</AnimatePresence>

      {/* Victoria */}
      {createPortal(
        <AnimatePresence>
          {winner && (
            <motion.div className="victory" style={themeVars(winner.theme)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="victory-rays" />
              <motion.div
                className="victory-crown"
                initial={{ y: -120, opacity: 0, rotate: -25 }}
                animate={{ y: 0, opacity: 1, rotate: 0 }}
                transition={{ type: 'spring', damping: 10, stiffness: 140, delay: 0.15 }}
              >
                <Icon name="crown" size={92} stroke={1.3} />
              </motion.div>
              <motion.p className="victory-kicker" initial={{ opacity: 0, letterSpacing: '0.1em' }} animate={{ opacity: 1, letterSpacing: '0.5em' }} transition={{ delay: 0.3, duration: 0.9 }}>
                {game.ranked ? 'VICTORIA' : 'VICTORIA AMISTOSA'}
              </motion.p>
              <motion.h2
                className="victory-name"
                initial={{ scale: 0.3, opacity: 0, filter: 'blur(14px)' }}
                animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }}
                transition={{ type: 'spring', damping: 12, stiffness: 130, delay: 0.35 }}
              >
                {winner.name}
              </motion.h2>
              <motion.div className="victory-actions" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }}>
                <button
                  className="btn primary big"
                  onClick={() => {
                    resetGame()
                    setWinner(null)
                  }}
                >
                  <Icon name="refresh" size={20} /> Revancha
                </button>
                <button
                  className="btn big"
                  onClick={() => {
                    endGame(null)
                    navigate('/ranking')
                  }}
                >
                  <Icon name="crown" size={20} /> Ver ranking
                </button>
                <button className="btn ghost" onClick={() => endGame(null)}>
                  Nueva mesa
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  )
}

export default function Life() {
  const active = useStore((s) => !!s.game)
  return active ? <Board /> : <Setup />
}
