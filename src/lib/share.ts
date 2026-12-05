import LZString from 'lz-string'
import type { Tournament } from './tournament'

/** Empaqueta un torneo completo dentro de un enlace: quien lo abra lo ve y puede guardarlo en su Serio 2. */
export function tournamentLink(t: Tournament): string {
  const data = LZString.compressToEncodedURIComponent(JSON.stringify(t))
  const base = `${location.origin}${location.pathname}`
  return `${base}#/importar/${data}`
}

export function decodeTournament(data: string): Tournament | null {
  try {
    const json = LZString.decompressFromEncodedURIComponent(data)
    if (!json) return null
    const t = JSON.parse(json) as Tournament
    if (!t || typeof t.id !== 'string' || !Array.isArray(t.players) || !Array.isArray(t.rounds)) return null
    if (!['liga', 'suizo', 'eliminacion'].includes(t.format)) return null
    return t
  } catch {
    return null
  }
}
