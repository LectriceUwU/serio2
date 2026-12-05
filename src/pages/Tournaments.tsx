import { motion } from 'motion/react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { Avatar, Empty, PageHead, Segmented, Sheet, rise, stagger, toast } from '../components/ui'
import { FORMAT_INFO, playerOf, progress, type TFormat } from '../lib/tournament'
import { themeVars } from '../lib/themes'
import { fmtDate } from '../lib/util'
import { useStore } from '../store'

const FORMAT_ICON: Record<TFormat, string> = { liga: 'refresh', suizo: 'shuffle', eliminacion: 'bolt' }

function NewTournament({ open, onClose }: { open: boolean; onClose: () => void }) {
  const players = useStore((s) => s.players)
  const addPlayer = useStore((s) => s.addPlayer)
  const newTournament = useStore((s) => s.newTournament)
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [format, setFormat] = useState<TFormat>('liga')
  const [bestOf, setBestOf] = useState<1 | 3>(3)
  const [picked, setPicked] = useState<string[]>([])
  const [newName, setNewName] = useState('')

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const add = () => {
    if (!newName.trim()) return
    const p = addPlayer(newName)
    setPicked((x) => (x.includes(p.id) ? x : [...x, p.id]))
    setNewName('')
  }
  const create = () => {
    const chosen = players.filter((p) => picked.includes(p.id))
    if (chosen.length < 2) return toast('Hacen falta al menos 2 jugadores', 'err')
    const t = newTournament(name || `Torneo del ${fmtDate(Date.now())}`, format, chosen, bestOf)
    onClose()
    setName('')
    setPicked([])
    navigate(`/torneos/${t.id}`)
  }

  return (
    <Sheet open={open} onClose={onClose} title="Nuevo torneo" tall>
      <span className="label">Nombre</span>
      <input className="input" placeholder="Viernes de Commander…" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />

      <span className="label">Formato</span>
      <div className="format-grid">
        {(Object.keys(FORMAT_INFO) as TFormat[]).map((f) => (
          <button key={f} className={`format-card${format === f ? ' on' : ''}`} onClick={() => setFormat(f)}>
            <Icon name={FORMAT_ICON[f]} size={24} />
            <strong>{FORMAT_INFO[f].name}</strong>
            <span>{FORMAT_INFO[f].desc}</span>
          </button>
        ))}
      </div>

      <span className="label">Enfrentamientos</span>
      <Segmented<1 | 3>
        full
        value={bestOf}
        onChange={setBestOf}
        options={[
          { value: 3, label: 'Al mejor de 3' },
          { value: 1, label: 'A una partida' },
        ]}
      />

      <span className="label">Jugadores · {picked.length}</span>
      <div className="chips">
        {players.map((p) => (
          <button key={p.id} className={`chip${picked.includes(p.id) ? ' on' : ''}`} onClick={() => toggle(p.id)}>
            <Avatar name={p.name} theme={p.theme} size={20} /> {p.name}
          </button>
        ))}
      </div>
      <form
        className="row"
        style={{ marginTop: 10 }}
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <input className="input" placeholder="Añadir jugador…" value={newName} maxLength={18} onChange={(e) => setNewName(e.target.value)} />
        <button className="icon-btn" type="submit" aria-label="Añadir jugador">
          <Icon name="plus" />
        </button>
      </form>

      <button className="btn primary big block" style={{ marginTop: 22 }} onClick={create} disabled={picked.length < 2}>
        <Icon name="trophy" size={20} /> Crear torneo
      </button>
    </Sheet>
  )
}

export default function Tournaments() {
  const tournaments = useStore((s) => s.tournaments)
  const [open, setOpen] = useState(false)

  return (
    <>
      <PageHead
        title="Torneos"
        sub="Organiza, apunta y comparte"
        right={
          <button className="btn primary" onClick={() => setOpen(true)}>
            <Icon name="plus" size={18} /> Nuevo
          </button>
        }
      />

      {tournaments.length === 0 ? (
        <Empty icon="trophy" title="Aún no hay torneos" text="Crea el primero: elige formato, sienta a los jugadores y Serio 2 se encarga de los emparejamientos.">
          <button className="btn primary big" onClick={() => setOpen(true)}>
            <Icon name="plus" size={20} /> Crear torneo
          </button>
        </Empty>
      ) : (
        <motion.div className="t-list" variants={stagger} initial="hidden" animate="show">
          {tournaments.map((t) => {
            const champ = playerOf(t, t.championId ?? null)
            const pct = Math.round(progress(t) * 100)
            return (
              <motion.div key={t.id} variants={rise} whileTap={{ scale: 0.98 }}>
                <Link to={`/torneos/${t.id}`} className={`t-card${t.finishedAt ? ' done' : ' live iris'}`}>
                  <div className="t-card-top">
                    <span className="chip">
                      <Icon name={FORMAT_ICON[t.format]} size={14} /> {FORMAT_INFO[t.format].name}
                    </span>
                    {t.finishedAt ? (
                      <span className="chip gold">
                        <Icon name="check" size={14} /> Finalizado
                      </span>
                    ) : (
                      <span className="chip live-chip">
                        <i /> En juego
                      </span>
                    )}
                    <span className="grow" />
                    <span className="muted small">{fmtDate(t.createdAt)}</span>
                  </div>
                  <h3>{t.name}</h3>
                  <div className="t-card-bottom">
                    <div className="avatars">
                      {t.players.slice(0, 6).map((p) => (
                        <Avatar key={p.id} name={p.name} theme={p.theme} size={28} />
                      ))}
                      {t.players.length > 6 && <span className="avatar-more">+{t.players.length - 6}</span>}
                    </div>
                    <span className="grow" />
                    {champ ? (
                      <span className="t-champ" style={themeVars(champ.theme)}>
                        <Icon name="crown" size={16} /> {champ.name}
                      </span>
                    ) : (
                      <span className="muted small">
                        Ronda {t.rounds.length}/{t.totalRounds}
                      </span>
                    )}
                  </div>
                  <div className="t-bar">
                    <motion.i initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.9, delay: 0.2, ease: [0.16, 1, 0.3, 1] }} />
                  </div>
                </Link>
              </motion.div>
            )
          })}
        </motion.div>
      )}

      <NewTournament open={open} onClose={() => setOpen(false)} />
    </>
  )
}
