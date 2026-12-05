import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import {
  FORMAT_INFO,
  canAdvance,
  matchWinner,
  playerOf,
  roundComplete,
  roundEditable,
  roundName,
  standings,
  type TMatch,
  type Tournament,
} from '../lib/tournament'
import { themeVars } from '../lib/themes'
import { Icon } from './Icon'
import { Avatar, Segmented, Sheet } from './ui'

/* ---------- Tarjeta de enfrentamiento ---------- */
function MatchCard({ t, m, onOpen, locked }: { t: Tournament; m: TMatch; onOpen?: () => void; locked: boolean }) {
  const a = playerOf(t, m.a)
  const b = playerOf(t, m.b)
  const win = matchWinner(m)
  const side = (p: typeof a, score: number, id: string | null) => (
    <div className={`m-side${m.done && win === id ? ' win' : ''}${m.done && win && win !== id ? ' lose' : ''}`} style={p ? themeVars(p.theme) : undefined}>
      {p ? <Avatar name={p.name} theme={p.theme} size={30} /> : <span className="avatar-ghost" />}
      <span className="m-name">{p?.name ?? 'Descanso'}</span>
      {m.b && (
        <motion.b key={`${score}-${m.done}`} className="m-score num" initial={{ scale: 1.5, opacity: 0.3 }} animate={{ scale: 1, opacity: 1 }}>
          {m.done ? score : '–'}
        </motion.b>
      )}
      {m.done && win === id && m.b && <Icon name="crown" size={15} className="m-crown" />}
    </div>
  )
  const interactive = !!onOpen && !!m.b && !locked
  return (
    <motion.button
      layout
      className={`match${m.done ? ' done' : ''}${!m.b ? ' bye' : ''}`}
      onClick={interactive ? onOpen : undefined}
      disabled={!interactive}
      whileTap={interactive ? { scale: 0.97 } : undefined}
    >
      {side(a, m.wa, m.a)}
      <span className="m-vs">{m.b ? 'VS' : 'BYE'}</span>
      {side(b, m.wb, m.b)}
    </motion.button>
  )
}

/* ---------- Hoja de resultado ---------- */
function ResultSheet({
  t,
  match,
  onClose,
  onSet,
}: {
  t: Tournament
  match: TMatch | null
  onClose: () => void
  onSet: (wa: number, wb: number, done: boolean) => void
}) {
  const a = match ? playerOf(t, match.a) : undefined
  const b = match ? playerOf(t, match.b) : undefined
  const drawOk = t.format !== 'eliminacion'
  const options: { label: string; wa: number; wb: number; who: 'a' | 'b' | 'd' }[] =
    t.bestOf === 3
      ? [
          { label: '2 – 0', wa: 2, wb: 0, who: 'a' },
          { label: '2 – 1', wa: 2, wb: 1, who: 'a' },
          ...(drawOk ? [{ label: '1 – 1', wa: 1, wb: 1, who: 'd' as const }] : []),
          { label: '1 – 2', wa: 1, wb: 2, who: 'b' },
          { label: '0 – 2', wa: 0, wb: 2, who: 'b' },
        ]
      : [
          { label: '1 – 0', wa: 1, wb: 0, who: 'a' },
          ...(drawOk ? [{ label: 'Empate', wa: 0, wb: 0, who: 'd' as const }] : []),
          { label: '0 – 1', wa: 0, wb: 1, who: 'b' },
        ]
  return (
    <Sheet open={!!match} onClose={onClose} title="Resultado">
      {match && a && b && (
        <>
          <div className="result-head">
            <div style={themeVars(a.theme)}>
              <Avatar name={a.name} theme={a.theme} size={56} />
              <strong>{a.name}</strong>
            </div>
            <span className="result-vs">VS</span>
            <div style={themeVars(b.theme)}>
              <Avatar name={b.name} theme={b.theme} size={56} />
              <strong>{b.name}</strong>
            </div>
          </div>
          <div className="result-opts">
            {options.map((o) => {
              const on = match.done && match.wa === o.wa && match.wb === o.wb
              return (
                <motion.button
                  key={o.label}
                  className={`result-opt who-${o.who}${on ? ' on' : ''}`}
                  style={o.who === 'a' ? themeVars(a.theme) : o.who === 'b' ? themeVars(b.theme) : undefined}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => {
                    onSet(o.wa, o.wb, true)
                    onClose()
                  }}
                >
                  <b className="num">{o.label}</b>
                  <span>{o.who === 'a' ? `Gana ${a.name}` : o.who === 'b' ? `Gana ${b.name}` : 'Empate'}</span>
                </motion.button>
              )
            })}
          </div>
          {match.done && (
            <button
              className="btn ghost block"
              style={{ marginTop: 14 }}
              onClick={() => {
                onSet(0, 0, false)
                onClose()
              }}
            >
              Borrar resultado
            </button>
          )}
        </>
      )}
    </Sheet>
  )
}

/* ---------- Clasificación ---------- */
export function StandingsTable({ t }: { t: Tournament }) {
  const st = useMemo(() => standings(t), [t])
  return (
    <div className="standings">
      <div className="st-row st-head">
        <span>#</span>
        <span>Jugador</span>
        <span>V-E-D</span>
        <span>Part.</span>
        <span>Pts</span>
      </div>
      {st.map((s, i) => (
        <motion.div
          layout
          key={s.id}
          className={`st-row${i === 0 && s.played > 0 ? ' first' : ''}`}
          style={themeVars(s.theme)}
          initial={{ opacity: 0, x: -14 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ type: 'spring', damping: 26, stiffness: 300, delay: i * 0.04 }}
        >
          <span className={`st-rank r${i + 1}`}>{i + 1}</span>
          <span className="st-player">
            <Avatar name={s.name} theme={s.theme} size={30} />
            <span>{s.name}</span>
            {t.championId === s.id && <Icon name="crown" size={16} className="m-crown" />}
          </span>
          <span className="num">
            {s.w}-{s.d}-{s.l}
          </span>
          <span className="num muted">
            {s.gw}-{s.gl}
          </span>
          <b className="num st-pts">{s.points}</b>
        </motion.div>
      ))}
      {t.format !== 'eliminacion' && <p className="muted small st-note">Victoria 3 pts · empate 1 pt. Desempate: rivales, diferencia de partidas.</p>}
    </div>
  )
}

/* ---------- Vista completa (rondas + clasificación) ---------- */
export function TournamentView({
  t,
  onResult,
  onAdvance,
}: {
  t: Tournament
  /** si falta, la vista es de solo lectura */
  onResult?: (matchId: string, wa: number, wb: number, done: boolean) => void
  onAdvance?: () => void
}) {
  const [tab, setTab] = useState<'rondas' | 'tabla'>('rondas')
  const firstOpen = t.rounds.findIndex((r) => !roundComplete(r))
  const [roundIdx, setRoundIdx] = useState(firstOpen < 0 ? t.rounds.length - 1 : firstOpen)
  const [editing, setEditing] = useState<string | null>(null)
  const round = t.rounds[Math.min(roundIdx, t.rounds.length - 1)]
  const match = t.rounds.flatMap((r) => r.matches).find((m) => m.id === editing) ?? null
  const isBracket = t.format === 'eliminacion'

  // al generar una ronda nueva, salta a ella
  useEffect(() => {
    if (t.format !== 'liga') setRoundIdx(t.rounds.length - 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.rounds.length])

  return (
    <>
      <Segmented
        full
        value={tab}
        onChange={setTab}
        options={[
          { value: 'rondas', label: isBracket ? 'Cuadro' : 'Rondas' },
          { value: 'tabla', label: 'Clasificación' },
        ]}
      />

      <AnimatePresence mode="wait">
        {tab === 'tabla' ? (
          <motion.div key="tabla" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ marginTop: 14 }}>
            <StandingsTable t={t} />
          </motion.div>
        ) : isBracket ? (
          <motion.div key="cuadro" className="bracket" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {Array.from({ length: t.totalRounds }, (_, i) => {
              const r = t.rounds[i]
              return (
                <div className="bracket-col" key={i}>
                  <span className="label">{roundName(t, { n: i + 1, matches: [] })}</span>
                  <div className="bracket-matches">
                    {r ? (
                      r.matches.map((m) => (
                        <MatchCard key={m.id} t={t} m={m} locked={!onResult || !roundEditable(t, r.n)} onOpen={() => setEditing(m.id)} />
                      ))
                    ) : (
                      <div className="match placeholder">Por decidir</div>
                    )}
                  </div>
                </div>
              )
            })}
          </motion.div>
        ) : (
          <motion.div key="rondas" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ marginTop: 14 }}>
            <div className="round-pills">
              {t.rounds.map((r, i) => (
                <button key={r.n} className={`chip${i === roundIdx ? ' on' : ''}`} onClick={() => setRoundIdx(i)}>
                  {roundComplete(r) && <Icon name="check" size={13} />} Ronda {r.n}
                </button>
              ))}
              {Array.from({ length: Math.max(0, t.totalRounds - t.rounds.length) }, (_, i) => (
                <span key={`p${i}`} className="chip" style={{ opacity: 0.35 }}>
                  Ronda {t.rounds.length + i + 1}
                </span>
              ))}
            </div>
            <AnimatePresence mode="wait">
              <motion.div
                key={round.n}
                className="match-list"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.2 }}
              >
                {round.matches.map((m) => (
                  <MatchCard key={m.id} t={t} m={m} locked={!onResult || !roundEditable(t, round.n)} onOpen={() => setEditing(m.id)} />
                ))}
                {onResult && !roundEditable(t, round.n) && (
                  <p className="muted small">Esta ronda ya está cerrada: la siguiente se emparejó con estos resultados.</p>
                )}
              </motion.div>
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {onAdvance && canAdvance(t) && tab === 'rondas' && (
          <motion.button
            className="btn primary big block"
            style={{ marginTop: 18 }}
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: 'spring', damping: 16, stiffness: 240 }}
            onClick={onAdvance}
          >
            <Icon name="bolt" size={20} /> Emparejar {isBracket ? 'siguiente fase' : `ronda ${t.rounds.length + 1}`}
          </motion.button>
        )}
      </AnimatePresence>

      {onResult && <ResultSheet t={t} match={match} onClose={() => setEditing(null)} onSet={(wa, wb, done) => match && onResult(match.id, wa, wb, done)} />}
    </>
  )
}

export function ChampionBanner({ t }: { t: Tournament }) {
  const champ = playerOf(t, t.championId ?? null)
  if (!champ) return null
  return (
    <motion.div
      className="champion iris"
      style={themeVars(champ.theme)}
      initial={{ opacity: 0, scale: 0.8, y: -20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', damping: 14, stiffness: 180 }}
    >
      <motion.span className="champion-crown" animate={{ y: [0, -6, 0], rotate: [-4, 4, -4] }} transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}>
        <Icon name="crown" size={40} stroke={1.5} />
      </motion.span>
      <div>
        <span className="champion-kicker">Campeón · {FORMAT_INFO[t.format].name}</span>
        <strong>{champ.name}</strong>
      </div>
      <Avatar name={champ.name} theme={champ.theme} size={52} />
    </motion.div>
  )
}
