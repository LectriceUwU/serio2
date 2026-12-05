import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { Background } from './components/Background'
import { Icon } from './components/Icon'
import { Toasts } from './components/ui'
import Cards from './pages/Cards'
import Collection from './pages/Collection'
import DeckDetail from './pages/DeckDetail'
import Decks from './pages/Decks'
import Home from './pages/Home'
import ImportTournament from './pages/ImportTournament'
import Life from './pages/Life'
import Planes from './pages/Planes'
import Ranking from './pages/Ranking'
import TournamentDetail from './pages/TournamentDetail'
import Tournaments from './pages/Tournaments'
import { useStore } from './store'

const NAV = [
  { to: '/', icon: 'home', label: 'Inicio', match: (p: string) => p === '/' },
  { to: '/partida', icon: 'heart', label: 'Jugar', match: (p: string) => p.startsWith('/partida') || p.startsWith('/vidas') || p.startsWith('/planos') },
  { to: '/torneos', icon: 'trophy', label: 'Torneos', match: (p: string) => p.startsWith('/torneos') || p.startsWith('/importar') },
  {
    to: '/cartas',
    icon: 'cards',
    label: 'Cartas',
    match: (p: string) => p.startsWith('/cartas') || p.startsWith('/coleccion') || p.startsWith('/mazos'),
  },
  { to: '/ranking', icon: 'crown', label: 'Ranking', match: (p: string) => p.startsWith('/ranking') },
]

export default function App() {
  const location = useLocation()
  const path = location.pathname
  const inGame = useStore((s) => !!s.game) && (path.startsWith('/partida') || path.startsWith('/vidas'))
  const viewRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    viewRef.current?.scrollTo({ top: 0 })
  }, [path])

  return (
    <div className="app">
      <Background />
      <div ref={viewRef} className={`view${inGame ? ' bare' : ''}`}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={path}
            className={inGame ? 'page-bare' : 'page'}
            initial={{ opacity: 0, y: 16, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          >
            <Routes location={location}>
              <Route path="/" element={<Home />} />
              <Route path="/partida" element={<Life />} />
              <Route path="/vidas" element={<Life />} />
              <Route path="/planos" element={<Planes />} />
              <Route path="/torneos" element={<Tournaments />} />
              <Route path="/torneos/:id" element={<TournamentDetail />} />
              <Route path="/importar/:data" element={<ImportTournament />} />
              <Route path="/cartas" element={<Cards />} />
              <Route path="/coleccion" element={<Collection />} />
              <Route path="/mazos" element={<Decks />} />
              <Route path="/mazos/:id" element={<DeckDetail />} />
              <Route path="/ranking" element={<Ranking />} />
              <Route path="*" element={<Home />} />
            </Routes>
          </motion.div>
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {!inGame && (
          <div className="nav-wrap">
            <motion.nav
              className="nav"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.25 }}
              aria-label="Secciones"
            >
              {NAV.map((n) => {
                const on = n.match(path)
                return (
                  <NavLink key={n.to} to={n.to} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>
                    {on && <motion.span layoutId="nav-pill" className="nav-pill" transition={{ type: 'spring', damping: 28, stiffness: 380 }} />}
                    <Icon name={n.icon} size={22} />
                    <span>{n.label}</span>
                  </NavLink>
                )
              })}
            </motion.nav>
          </div>
        )}
      </AnimatePresence>
      <Toasts />
    </div>
  )
}
