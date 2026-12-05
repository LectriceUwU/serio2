import { useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { ChampionBanner, TournamentView } from '../components/TournamentView'
import { Empty, PageHead, toast } from '../components/ui'
import { decodeTournament } from '../lib/share'
import { FORMAT_INFO } from '../lib/tournament'
import { useStore } from '../store'

/** Vista de un torneo recibido por enlace: solo lectura, con opción de guardarlo. */
export default function ImportTournament() {
  const { data } = useParams()
  const navigate = useNavigate()
  const t = useMemo(() => (data ? decodeTournament(data) : null), [data])
  const importTournament = useStore((s) => s.importTournament)
  const exists = useStore((s) => !!t && s.tournaments.some((x) => x.id === t.id))

  if (!t)
    return (
      <Empty icon="link" title="Enlace no válido" text="El enlace está incompleto o dañado. Pide que te lo envíen otra vez.">
        <button className="btn" onClick={() => navigate('/torneos')}>
          Ir a torneos
        </button>
      </Empty>
    )

  return (
    <>
      <PageHead title={t.name} sub={`Compartido contigo · ${FORMAT_INFO[t.format].name} · ${t.players.length} jugadores`} />
      <button
        className="btn primary block"
        style={{ marginBottom: 16 }}
        onClick={() => {
          importTournament(t)
          toast(exists ? 'Torneo actualizado' : 'Torneo guardado')
          navigate(`/torneos/${t.id}`, { replace: true })
        }}
      >
        <Icon name="download" size={18} /> {exists ? 'Actualizar mi copia con estos resultados' : 'Guardar en mi Serio 2'}
      </button>
      <ChampionBanner t={t} />
      <TournamentView t={t} />
    </>
  )
}
