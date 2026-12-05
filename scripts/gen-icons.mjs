// Genera los iconos PNG de la PWA a partir de un SVG propio (anillo de cinco colores + destello).
import sharp from 'sharp'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons')
mkdirSync(out, { recursive: true })

const COLORS = ['#ffd27a', '#3fa9ff', '#9a6bff', '#ff5a4a', '#3fe08f']

function arc(cx, cy, r, a0, a1) {
  const p = (a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)]
  const [x0, y0] = p(a0)
  const [x1, y1] = p(a1)
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`
}

function svg({ scale = 1, rounded = true } = {}) {
  const cx = 256
  const cy = 256
  const r = 150 * scale
  const gap = 0.2
  const seg = (Math.PI * 2) / 5
  const arcs = COLORS.map((c, i) => {
    const a0 = -Math.PI / 2 + i * seg + gap / 2
    const a1 = -Math.PI / 2 + (i + 1) * seg - gap / 2
    return `<path d="${arc(cx, cy, r, a0, a1)}" stroke="${c}" stroke-width="${34 * scale}" stroke-linecap="round" fill="none" filter="url(#glow)"/>`
  }).join('')
  const s = 92 * scale
  const k = 20 * scale
  const star = `M ${cx} ${cy - s} C ${cx + k * 0.4} ${cy - k} ${cx + k} ${cy - k * 0.4} ${cx + s} ${cy} C ${cx + k} ${cy + k * 0.4} ${cx + k * 0.4} ${cy + k} ${cx} ${cy + s} C ${cx - k * 0.4} ${cy + k} ${cx - k} ${cy + k * 0.4} ${cx - s} ${cy} C ${cx - k} ${cy - k * 0.4} ${cx - k * 0.4} ${cy - k} ${cx} ${cy - s} Z`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="38%" r="75%">
      <stop offset="0" stop-color="#2a1b52"/>
      <stop offset="0.55" stop-color="#0f0b22"/>
      <stop offset="1" stop-color="#06050c"/>
    </radialGradient>
    <linearGradient id="star" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff6dc"/>
      <stop offset="0.5" stop-color="#ffd27a"/>
      <stop offset="1" stop-color="#ff4fa3"/>
    </linearGradient>
    <filter id="glow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="${9 * scale}" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect width="512" height="512" rx="${rounded ? 112 : 0}" fill="url(#bg)"/>
  ${arcs}
  <path d="${star}" fill="url(#star)" filter="url(#glow)"/>
</svg>`
}

const full = svg()
const maskable = svg({ scale: 0.74, rounded: false })
const apple = svg({ scale: 0.9, rounded: false })

writeFileSync(join(out, 'icon.svg'), full)
await sharp(Buffer.from(full)).resize(192, 192).png().toFile(join(out, 'icon-192.png'))
await sharp(Buffer.from(full)).resize(512, 512).png().toFile(join(out, 'icon-512.png'))
await sharp(Buffer.from(maskable)).resize(512, 512).png().toFile(join(out, 'icon-maskable-512.png'))
await sharp(Buffer.from(apple)).resize(180, 180).png().toFile(join(out, 'apple-touch-icon.png'))
console.log('Iconos generados en', out)
