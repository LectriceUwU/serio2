import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { Icon } from '../components/Icon'
import { useSession } from '../components/Session'
import { Avatar, ConfirmButton, CountUp, Empty, PageHead, Segmented, Sheet, ThemePicker, rise, stagger, toast } from '../components/ui'
import { themeVars, type ThemeKey } from '../lib/themes'
import { fmtDateTime } from '../lib/util'
import { computeRanking, useStore, type Player, type RankRow } from '../store'

/** Hoja del administrador para fijar el Elo de un jugador. */
function EloSheet({ row, onClose }: { row: RankRow; onClose: () => void }) {
  const setEloAdjust = useStore((s) => s.setEloAdjust)
  const [value, setValue] = useState(String(row.elo))
  const n = Math.round(Number(value))
  const valid = value.trim() !== '' && Number.isFinite(n) && n >= 0 && n <= 9999
  const bump = (d: number) => setValue(String(Math.max(0, (valid ? n : row.elo) + d)))

  return (
    <>
      <div className="session-card" style={themeVars(row.theme)}>
        <Avatar name={row.name} theme={row.theme} size={54} />
        <div className="grow">
          <strong>{row.name}</strong>
          <span className="muted small num">
            Por resultados: {row.baseElo}
            {row.adjust !== 0 && ` · ajuste ${row.adjust > 0 ? '+' : ''}${row.adjust}`}
          </span>
        </div>
      </div>
      <span className="label">Nuevo Elo</span>
      <input className="input elo-input num" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))} />
      <div className="elo-bumps">
        {[-25, -5, 5, 25].map((d) => (
          <button key={d} className="chip" onClick={() => bump(d)}>
            {d > 0 ? '+' : '−'}
            {Math.abs(d)}
          </button>
        ))}
      </div>
      <p className="muted small" style={{ marginTop: 10 }}>
        Las próximas partidas y torneos seguirán sumando o restando a partir de este valor.
      </p>
      <div className="stack" style={{ marginTop: 16 }}>
        <button
          className="btn primary block"
          disabled={!valid}
          onClick={() => {
            setEloAdjust(row.id, n - row.baseElo)
            toast(`Elo de ${row.name}: ${n}`)
            onClose()
          }}
        >
          <Icon name="check" size={18} /> Guardar Elo
        </button>
        {row.adjust !== 0 && (
          <button
            className="btn ghost block"
            onClick={() => {
              setEloAdjust(row.id, null)
              toast('Ajuste quitado', 'info')
              onClose()
            }}
          >
            <Icon name="undo" size={18} /> Volver al Elo por resultados ({row.baseElo})
          </button>
        )}
      </div>
    </>
  )
}

type Tab = 'ranking' | 'grupo' | 'historial'

function Podium({ rows }: { rows: RankRow[] }) {
  // orden visual: 2º · 1º · 3º
  const order = [rows[1], rows[0], rows[2]]
  const heights = [96, 132, 72]
  const place = [2, 1, 3]
  return (
    <div className="podium">
      {order.map((r, i) =>
        r ? (
          <div className={`podium-col p${place[i]}`} key={r.id} style={themeVars(r.theme)}>
            <motion.div
              className="podium-who"
              initial={{ opacity: 0, y: 30, scale: 0.6 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', damping: 13, stiffness: 200, delay: 0.5 + (3 - place[i]) * 0.18 }}
            >
              {place[i] === 1 && (
                <motion.span className="podium-crown" animate={{ y: [0, -5, 0], rotate: [-5, 5, -5] }} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}>
                  <Icon name="crown" size={30} />
                </motion.span>
              )}
              <Avatar name={r.name} theme={r.theme} size={place[i] === 1 ? 68 : 52} />
              <strong>{r.name}</strong>
              <span className="num podium-elo">
                <CountUp value={r.elo} />
              </span>
            </motion.div>
            <motion.div
              className="podium-bar"
              initial={{ height: 0 }}
              animate={{ height: heights[i] }}
              transition={{ type: 'spring', damping: 18, stiffness: 120, delay: 0.15 + (3 - place[i]) * 0.15 }}
            >
              <span>{place[i]}</span>
            </motion.div>
          </div>
        ) : (
          <div className="podium-col" key={`e${i}`} />
        ),
      )}
    </div>
  )
}

function PlayerSheet({ player, onClose }: { player: Player | 'new' | null; onClose: () => void }) {
  const addPlayer = useStore((s) => s.addPlayer)
  const updatePlayer = useStore((s) => s.updatePlayer)
  const removePlayer = useStore((s) => s.removePlayer)
  const { admin } = useSession()
  const isNew = player === 'new'
  const p = player && player !== 'new' ? player : null
  const [name, setName] = useState(p?.name ?? '')
  const [theme, setTheme] = useState<ThemeKey>(p?.theme ?? 'abismo')

  const save = () => {
    if (!name.trim()) return toast('Ponle un nombre', 'err')
    if (p) updatePlayer(p.id, { name: name.trim(), theme })
    else addPlayer(name, theme)
    onClose()
  }
  return (
    <>
      <span className="label">Nombre</span>
      <input className="input" autoFocus={isNew} value={name} maxLength={18} placeholder="Nombre o apodo" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
      <span className="label">Color</span>
      <ThemePicker value={theme} onChange={setTheme} />
      <div className="stack" style={{ marginTop: 20 }}>
        <button className="btn primary block" onClick={save}>
          <Icon name="check" size={18} /> Guardar
        </button>
        {p && admin && (
          <ConfirmButton
            className="btn danger block"
            onConfirm={() => {
              removePlayer(p.id)
              toast(`${p.name} eliminado del grupo`, 'info')
              onClose()
            }}
          >
            <Icon name="trash" size={18} /> Eliminar jugador
          </ConfirmButton>
        )}
        {p && !admin && (
          <p className="muted small" style={{ textAlign: 'center' }}>
            <Icon name="lock" size={13} /> Solo el administrador puede eliminar jugadores.
          </p>
        )}
      </div>
    </>
  )
}

export default function Ranking() {
  const players = useStore((s) => s.players)
  const history = useStore((s) => s.history)
  const tournaments = useStore((s) => s.tournaments)
  const removeRecord = useStore((s) => s.removeRecord)
  const eloAdjust = useStore((s) => s.eloAdjust)
  const { admin } = useSession()
  const [tab, setTab] = useState<Tab>('ranking')
  const [editing, setEditing] = useState<Player | 'new' | null>(null)
  const [eloOf, setEloOf] = useState<string | null>(null)

  const rows = useMemo(() => computeRanking(players, history, tournaments, eloAdjust), [players, history, tournaments, eloAdjust])
  const eloRow = rows.find((r) => r.id === eloOf)
  const anyPlayed = rows.some((r) => r.played > 0)

  return (
    <>
      <PageHead
        title="Ranking"
        sub="La gloria (y la vergüenza) del grupo"
        right={
          <button className="btn primary" onClick={() => setEditing('new')}>
            <Icon name="plus" size={18} /> Jugador
          </button>
        }
      />
      <Segmented<Tab>
        full
        value={tab}
        onChange={setTab}
        options={[
          { value: 'ranking', label: 'Clasificación' },
          { value: 'grupo', label: `Grupo · ${players.length}` },
          { value: 'historial', label: 'Partidas' },
        ]}
      />

      <AnimatePresence mode="wait">
        {tab === 'ranking' && (
          <motion.div key="r" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {players.length === 0 ? (
              <Empty icon="crown" title="Nadie en la sala" text="Añade a los jugadores del grupo y juega: las partidas y torneos irán moviendo la clasificación.">
                <button className="btn primary big" onClick={() => setEditing('new')}>
                  <Icon name="plus" size={20} /> Añadir jugador
                </button>
              </Empty>
            ) : (
              <>
                {anyPlayed && rows.length >= 2 && <Podium rows={rows} />}
                {admin && (
                  <p className="admin-hint">
                    <Icon name="crown" size={15} /> Modo administrador: toca un jugador para editar su Elo.
                  </p>
                )}
                <motion.div className="standings" variants={stagger} initial="hidden" animate="show" style={{ marginTop: 16 }}>
                  <div className="st-row rk st-head">
                    <span>#</span>
                    <span>Jugador</span>
                    <span>PJ</span>
                    <span>V</span>
                    <span>%</span>
                    <span>Elo</span>
                  </div>
                  {rows.map((r, i) => (
                    <motion.div
                      key={r.id}
                      variants={rise}
                      className={`st-row rk${i === 0 && anyPlayed ? ' first' : ''}${admin ? ' editable' : ''}`}
                      style={themeVars(r.theme)}
                      role={admin ? 'button' : undefined}
                      tabIndex={admin ? 0 : undefined}
                      aria-label={admin ? `Editar Elo de ${r.name}` : undefined}
                      onClick={admin ? () => setEloOf(r.id) : undefined}
                      onKeyDown={admin ? (e) => e.key === 'Enter' && setEloOf(r.id) : undefined}
                    >
                      <span className={`st-rank r${i + 1}`}>{i + 1}</span>
                      <span className="st-player">
                        <Avatar name={r.name} theme={r.theme} size={30} />
                        <span>{r.name}</span>
                        {r.titles > 0 && (
                          <span className="titles">
                            <Icon name="trophy" size={13} />
                            {r.titles}
                          </span>
                        )}
                      </span>
                      <span className="num muted">{r.played}</span>
                      <span className="num">{r.wins}</span>
                      <span className="num muted">{r.played ? Math.round((r.wins / r.played) * 100) : 0}</span>
                      <b className="num st-pts">
                        {r.elo}
                        {r.adjust !== 0 && <i className="adj" title="Elo ajustado a mano">*</i>}
                      </b>
                    </motion.div>
                  ))}
                  <p className="muted small st-note">
                    Elo del grupo: todos empiezan en 1000. Cuentan las partidas marcadas «para el ranking» y los enfrentamientos de torneo. El asterisco indica un Elo ajustado a mano.
                  </p>
                </motion.div>
              </>
            )}
          </motion.div>
        )}

        {tab === 'grupo' && (
          <motion.div key="g" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ marginTop: 14 }}>
            {players.length === 0 ? (
              <Empty icon="users" title="El grupo está vacío" text="Añade a tus amigos para sentarlos rápido en partidas y torneos." />
            ) : (
              <motion.div className="list" variants={stagger} initial="hidden" animate="show">
                {admin && (
                  <p className="admin-hint">
                    <Icon name="crown" size={15} /> Modo administrador: toca un jugador para editarlo o eliminarlo.
                  </p>
                )}
                {players.map((p) => (
                  <motion.button key={p.id} variants={rise} className="list-item" onClick={() => setEditing(p)} whileTap={{ scale: 0.98 }}>
                    <Avatar name={p.name} theme={p.theme} size={42} />
                    <strong className="grow">{p.name}</strong>
                    <Icon name="edit" size={18} className="muted" />
                  </motion.button>
                ))}
              </motion.div>
            )}
          </motion.div>
        )}

        {tab === 'historial' && (
          <motion.div key="h" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ marginTop: 14 }}>
            {history.length === 0 ? (
              <Empty icon="clock" title="Sin partidas registradas" text="Al terminar una partida, marca quién ha ganado y aparecerá aquí." />
            ) : (
              <div className="list">
                {history.map((g) => {
                  const w = g.players[g.winner]
                  return (
                    <div className="list-item" key={g.id}>
                      <Avatar name={w?.name ?? '?'} theme={w?.theme ?? 'acero'} size={40} />
                      <span className="grow">
                        <strong>
                          <Icon name="crown" size={14} className="m-crown" /> {w?.name}
                        </strong>
                        <br />
                        <span className="muted small">
                          vs {g.players.filter((_, i) => i !== g.winner).map((p) => p.name).join(', ')} · {fmtDateTime(g.date)}
                        </span>
                      </span>
                      <span className={`chip tag${g.ranked === false ? '' : ' gold'}`}>{g.ranked === false ? 'Amistosa' : 'Ranking'}</span>
                      <ConfirmButton className="btn sm ghost" onConfirm={() => removeRecord(g.id)}>
                        <Icon name="trash" size={15} />
                      </ConfirmButton>
                    </div>
                  )
                })}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Nuevo jugador' : 'Editar jugador'}>
        {editing && <PlayerSheet key={editing === 'new' ? 'new' : editing.id} player={editing} onClose={() => setEditing(null)} />}
      </Sheet>

      <Sheet open={!!eloRow && admin} onClose={() => setEloOf(null)} title="Editar Elo">
        {eloRow && <EloSheet key={eloRow.id} row={eloRow} onClose={() => setEloOf(null)} />}
      </Sheet>
    </>
  )
}
