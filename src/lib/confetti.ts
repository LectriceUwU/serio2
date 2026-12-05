import { prefersReducedMotion } from './util'

const COLORS = ['#ffd27a', '#3fa9ff', '#9a6bff', '#ff5a4a', '#3fe08f', '#ff4fa3', '#ffffff']

/** Lanza una explosión de confeti a pantalla completa (se limpia sola). */
export function fireConfetti(opts: { x?: number; y?: number; count?: number } = {}) {
  if (prefersReducedMotion()) return
  const canvas = document.createElement('canvas')
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999'
  document.body.appendChild(canvas)
  const ctx = canvas.getContext('2d')!
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = window.innerWidth
  const h = window.innerHeight
  canvas.width = w * dpr
  canvas.height = h * dpr
  ctx.scale(dpr, dpr)

  const ox = (opts.x ?? 0.5) * w
  const oy = (opts.y ?? 0.45) * h
  const n = opts.count ?? 160
  const parts = Array.from({ length: n }, () => {
    const a = Math.random() * Math.PI * 2
    const v = 260 + Math.random() * 720
    return {
      x: ox,
      y: oy,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 320,
      w: 5 + Math.random() * 7,
      h: 8 + Math.random() * 10,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 14,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      tilt: Math.random() * Math.PI,
    }
  })

  const t0 = performance.now()
  let last = t0
  const DURATION = 3200
  const tick = (t: number) => {
    const dt = Math.min(0.04, (t - last) / 1000)
    last = t
    const life = (t - t0) / DURATION
    ctx.clearRect(0, 0, w, h)
    for (const p of parts) {
      p.vx *= 0.985
      p.vy = p.vy * 0.985 + 1300 * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.rot += p.vr * dt
      p.tilt += dt * 8
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rot)
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, life - 0.6) / 0.4)
      ctx.fillStyle = p.color
      ctx.fillRect(-p.w / 2, (-p.h / 2) * Math.abs(Math.cos(p.tilt)), p.w, p.h * Math.abs(Math.cos(p.tilt)))
      ctx.restore()
    }
    if (life < 1) requestAnimationFrame(tick)
    else canvas.remove()
  }
  requestAnimationFrame(tick)
}
