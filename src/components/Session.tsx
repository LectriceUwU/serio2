import { motion } from 'motion/react'
import { useState } from 'react'
import { themeVars } from '../lib/themes'
import { haptic } from '../lib/util'
import { isAdminName, useStore } from '../store'
import { Icon } from './Icon'
import { Avatar, Sheet, toast } from './ui'

/** Jugador con la sesión iniciada en este dispositivo y si es administrador. */
export function useSession() {
  const player = useStore((s) => s.players.find((p) => p.id === s.session) ?? null)
  return { player, admin: isAdminName(player?.name) }
}

function LoginSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const players = useStore((s) => s.players)
  const login = useStore((s) => s.login)
  const logout = useStore((s) => s.logout)
  const { player, admin } = useSession()
  const [name, setName] = useState('')

  const enter = (n: string) => {
    const p = login(n)
    if (!p) return toast('Escribe tu nombre de jugador', 'err')
    haptic([10, 30, 10])
    toast(isAdminName(p.name) ? `Hola, ${p.name}. Modo administrador activo` : `Hola, ${p.name}`)
    setName('')
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={player ? 'Tu sesión' : 'Iniciar sesión'}>
      {player && (
        <div className="session-card" style={themeVars(player.theme)}>
          <Avatar name={player.name} theme={player.theme} size={54} />
          <div className="grow">
            <strong>{player.name}</strong>
            <span className="muted small">{admin ? 'Administrador · edita el Elo y elimina jugadores' : 'Sesión iniciada en este dispositivo'}</span>
          </div>
        </div>
      )}

      <span className="label">{player ? 'Cambiar de jugador' : 'Tu nombre de jugador'}</span>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          enter(name)
        }}
      >
        <input className="input" placeholder="Nombre o apodo" value={name} maxLength={18} autoCapitalize="words" onChange={(e) => setName(e.target.value)} />
        <button className="btn primary" type="submit">
          Entrar
        </button>
      </form>
      <p className="muted small" style={{ marginTop: 8 }}>
        Sin contraseña: basta con el nombre. Si no existe en el grupo, se crea.
      </p>

      {players.length > 0 && (
        <>
          <span className="label">O elige uno del grupo</span>
          <div className="chips">
            {players.map((p) => (
              <button key={p.id} className={`chip${player?.id === p.id ? ' on' : ''}`} onClick={() => enter(p.name)}>
                <Avatar name={p.name} theme={p.theme} size={20} /> {p.name}
              </button>
            ))}
          </div>
        </>
      )}

      {player && (
        <button
          className="btn ghost block"
          style={{ marginTop: 18 }}
          onClick={() => {
            logout()
            toast('Sesión cerrada', 'info')
            onClose()
          }}
        >
          <Icon name="logout" size={18} /> Cerrar sesión
        </button>
      )}
    </Sheet>
  )
}

/** Franja de sesión para la portada: saluda al jugador o invita a entrar. */
export function SessionBar() {
  const { player, admin } = useSession()
  const [open, setOpen] = useState(false)
  return (
    <>
      <motion.button
        className={`session-bar${player ? ' in' : ''}`}
        style={player ? themeVars(player.theme) : undefined}
        onClick={() => setOpen(true)}
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        whileTap={{ scale: 0.98 }}
      >
        {player ? <Avatar name={player.name} theme={player.theme} size={34} /> : <span className="session-ico"><Icon name="user" size={18} /></span>}
        <span className="grow session-text">
          <strong>{player ? `Hola, ${player.name}` : 'Iniciar sesión'}</strong>
          <span>{player ? (admin ? 'Administrador del grupo' : 'Toca para cambiar de jugador') : 'Solo tu nombre de jugador, sin contraseña'}</span>
        </span>
        {admin && (
          <span className="chip gold">
            <Icon name="crown" size={14} /> Admin
          </span>
        )}
        <Icon name="right" size={18} className="muted" />
      </motion.button>
      <LoginSheet open={open} onClose={() => setOpen(false)} />
    </>
  )
}
