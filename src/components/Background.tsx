import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../lib/util'

const COLORS = ['#ffd27a', '#3fa9ff', '#9a6bff', '#ff5a4a', '#3fe08f', '#ff4fa3']

function sprite(color: string) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, '#ffffff')
  grad.addColorStop(0.12, color)
  grad.addColorStop(0.4, color + '55')
  grad.addColorStop(1, color + '00')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  return c
}

interface Mote {
  x: number
  y: number
  r: number
  vx: number
  vy: number
  s: HTMLCanvasElement
  ph: number
  sp: number
}

/** Fondo vivo: aurora en CSS + motas de maná flotando en un canvas. */
export function Background() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const sprites = COLORS.map(sprite)
    const still = prefersReducedMotion()
    let w = 0
    let h = 0
    let motes: Mote[] = []
    let raf = 0
    let last = performance.now()

    const spawn = (anywhere: boolean): Mote => ({
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : h + 20,
      r: 3 + Math.random() * 11,
      vx: (Math.random() - 0.5) * 8,
      vy: -(4 + Math.random() * 16),
      s: sprites[Math.floor(Math.random() * sprites.length)],
      ph: Math.random() * Math.PI * 2,
      sp: 0.4 + Math.random() * 1.2,
    })

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const n = Math.round(Math.min(70, Math.max(26, (w * h) / 16000)))
      motes = Array.from({ length: n }, () => spawn(true))
      if (still) draw(0)
    }

    const draw = (dt: number) => {
      ctx.clearRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'lighter'
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i]
        m.ph += dt * m.sp
        m.x += (m.vx + Math.sin(m.ph) * 6) * dt
        m.y += m.vy * dt
        if (m.y < -30 || m.x < -30 || m.x > w + 30) motes[i] = spawn(false)
        ctx.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(m.ph * 1.7))
        ctx.drawImage(m.s, m.x - m.r, m.y - m.r, m.r * 2, m.r * 2)
      }
      ctx.globalAlpha = 1
    }

    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000)
      last = t
      draw(dt)
      raf = requestAnimationFrame(loop)
    }
    const start = () => {
      if (still || raf) return
      last = performance.now()
      raf = requestAnimationFrame(loop)
    }
    const stop = () => {
      cancelAnimationFrame(raf)
      raf = 0
    }
    const onVis = () => (document.hidden ? stop() : start())

    resize()
    start()
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      stop()
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  return (
    <div className="bg" aria-hidden="true">
      <div className="bg-aurora a1" />
      <div className="bg-aurora a2" />
      <div className="bg-aurora a3" />
      <canvas ref={ref} className="bg-canvas" />
      <div className="bg-vignette" />
    </div>
  )
}
