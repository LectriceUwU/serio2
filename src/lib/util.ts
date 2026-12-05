export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4)

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

export function haptic(pattern: number | number[] = 8) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* sin vibración */
  }
}

const eurFmt = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' })
export const eur = (n: number) => eurFmt.format(n)

const dateFmt = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' })
const dateTimeFmt = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
export const fmtDate = (t: number) => dateFmt.format(t)
export const fmtDateTime = (t: number) => dateTimeFmt.format(t)

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      ta.remove()
      return ok
    } catch {
      return false
    }
  }
}

/** Comparte con el diálogo nativo si existe; si no, copia al portapapeles. Devuelve cómo se resolvió. */
export async function shareOrCopy(data: { title?: string; text?: string; url?: string }): Promise<'shared' | 'copied' | 'failed'> {
  if (navigator.share) {
    try {
      await navigator.share(data)
      return 'shared'
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return 'shared'
    }
  }
  const ok = await copyText([data.text, data.url].filter(Boolean).join('\n'))
  return ok ? 'copied' : 'failed'
}
