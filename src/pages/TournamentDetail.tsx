import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { ChampionBanner, TournamentView } from '../components/TournamentView'
import { ConfirmButton, Empty, PageHead, Sheet, toast } from '../components/ui'
import { fireConfetti } from '../lib/confetti'
import { tournamentLink } from '../lib/share'
import { FORMAT_INFO, standingsText } from '../lib/tournament'
import { copyText, haptic, shareOrCopy } from '../lib/util'
import { useStore } from '../store'

export default function TournamentDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const t = useStore((s) => s.tournaments.find((x) => x.id === id))
  const setMatchResult = useStore((s) => s.setMatchResult)
  const advanceTournament = useStore((s) => s.advanceTournament)
  const deleteTournament = useStore((s) => s.deleteTournament)
  const [share, setShare] = useState(false)
  const wasFinished = useRef(!!t?.finishedAt)

  // celebra en el momento en que se decide el campeón
  useEffect(() => {
    if (t?.finishedAt && !wasFinished.current) {
      haptic([30, 50, 30, 50, 80])
      fireConfetti()
      setTimeout(() => fireConfetti({ x: 0.2, y: 0.5, count: 80 }), 300)
      setTimeout(() => fireConfetti({ x: 0.8, y: 0.5, count: 80 }), 550)
    }
    wasFinished.current = !!t?.finishedAt
  }, [t?.finishedAt])

  if (!t)
    return (
      <Empty icon="trophy" title="Torneo no encontrado" text="Puede que se haya borrado.">
        <button className="btn" onClick={() => navigate('/torneos')}>
          Volver a torneos
        </button>
      </Empty>
    )

  const shareLink = async () => {
    const res = await shareOrCopy({ title: t.name, text: `${t.name} — resultados en Serio 2`, url: tournamentLink(t) })
    if (res === 'copied') toast('Enlace copiado')
    if (res === 'failed') toast('No se pudo compartir', 'err')
    setShare(false)
  }
  const shareText = async () => {
    const res = await shareOrCopy({ text: standingsText(t) })
    if (res === 'copied') toast('Clasificación copiada')
    if (res === 'failed') toast('No se pudo compartir', 'err')
    setShare(false)
  }

  return (
    <>
      <PageHead
        title={t.name}
        sub={`${FORMAT_INFO[t.format].name} · ${t.players.length} jugadores · ${t.bestOf === 3 ? 'al mejor de 3' : 'a una partida'}`}
        back={() => navigate('/torneos')}
        right={
          <button className="icon-btn" onClick={() => setShare(true)} aria-label="Compartir">
            <Icon name="share" size={20} />
          </button>
        }
      />
      <ChampionBanner t={t} />
      <TournamentView
        t={t}
        onResult={(mid, wa, wb, done) => {
          haptic(10)
          setMatchResult(t.id, mid, wa, wb, done)
        }}
        onAdvance={() => {
          haptic([10, 30, 10])
          advanceTournament(t.id)
          toast('Nueva ronda emparejada', 'info')
        }}
      />

      <Sheet open={share} onClose={() => setShare(false)} title="Compartir torneo">
        <div className="stack">
          <button className="btn primary block big" onClick={shareLink}>
            <Icon name="link" size={20} /> Enviar enlace con resultados
          </button>
          <p className="muted small">
            Quien abra el enlace ve rondas y clasificación tal como están ahora, y puede guardarse el torneo en su Serio 2. Vuelve a enviarlo cuando
            haya resultados nuevos.
          </p>
          <button className="btn block" onClick={shareText}>
            <Icon name="copy" size={18} /> Compartir clasificación como texto
          </button>
          <button
            className="btn block"
            onClick={async () => {
              toast((await copyText(tournamentLink(t))) ? 'Enlace copiado' : 'No se pudo copiar', 'info')
              setShare(false)
            }}
          >
            <Icon name="copy" size={18} /> Copiar enlace
          </button>
          <ConfirmButton
            className="btn danger block"
            onConfirm={() => {
              deleteTournament(t.id)
              navigate('/torneos')
            }}
          >
            <Icon name="trash" size={18} /> Borrar torneo
          </ConfirmButton>
        </div>
      </Sheet>
    </>
  )
}
