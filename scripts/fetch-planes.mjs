// Descarga de Scryfall todos los planos y fenómenos de Planechase y genera src/data/planes.json.
// Se usa el texto y la imagen en español cuando existe esa edición. Uso: npm run planes
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const API = 'https://api.scryfall.com/cards/search'
const HEADERS = { Accept: 'application/json', 'User-Agent': 'Serio2App/0.1' }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function all(params) {
  let url = `${API}?${new URLSearchParams(params)}`
  const out = []
  while (url) {
    const res = await fetch(url, { headers: HEADERS })
    if (res.status === 404) break
    if (!res.ok) throw new Error(`Scryfall ${res.status}`)
    const json = await res.json()
    out.push(...json.data)
    url = json.has_more ? json.next_page : null
    await sleep(150)
  }
  return out
}

const PACKS = [
  { id: 'pc1', name: 'Planechase', year: 2009, extra: false },
  { id: 'pc2', name: 'Planechase 2012', year: 2012, extra: false },
  { id: 'mom', name: 'La Marcha de las Máquinas', year: 2023, extra: false },
  { id: 'who', name: 'Doctor Who', year: 2023, extra: false },
  { id: 'sl', name: 'Secret Lair: Showcase Planes', year: 2025, extra: true },
  { id: 'unk', name: 'Unknown Event (cartas de prueba)', year: 2023, extra: true },
]

function packOf(c) {
  if (c.set === 'ohop' || c.set === 'dci') return 'pc1'
  if (c.set === 'opc2' || c.set === 'phop') return 'pc2'
  if (c.set === 'moc') return 'mom'
  if (c.set === 'who') return 'who'
  if (c.set === 'pssc') return 'sl'
  if (c.set === 'ounk') return 'unk'
  return (c.released_at ?? '') < '2012' ? 'pc1' : 'pc2'
}

const Q = '(t:plane or t:phenomenon)'
const english = await all({ q: `${Q} prefer:oldest`, unique: 'cards', order: 'name' })
const spanish = await all({ q: `${Q} lang:es`, unique: 'prints', include_multilingual: 'true' })

const es = new Map()
for (const c of spanish) if (c.oracle_id && c.image_uris && !es.has(c.oracle_id)) es.set(c.oracle_id, c)

const planes = english
  .filter((c) => c.image_uris)
  .map((c) => {
    const loc = es.get(c.oracle_id)
    const src = loc ?? c
    return {
      id: c.oracle_id ?? c.id,
      name: loc?.printed_name ?? c.name,
      nameEn: c.name,
      kind: /phenomenon/i.test(c.type_line) ? 'phenomenon' : 'plane',
      typeLine: loc?.printed_type_line ?? c.type_line,
      text: loc?.printed_text ?? c.oracle_text ?? '',
      img: src.image_uris.normal,
      imgLarge: src.image_uris.large,
      art: c.image_uris.art_crop,
      pack: packOf(c),
      es: !!loc,
    }
  })
  .sort((a, b) => a.name.localeCompare(b.name, 'es'))

const packs = PACKS.map((p) => ({
  ...p,
  planes: planes.filter((x) => x.pack === p.id && x.kind === 'plane').length,
  phenomena: planes.filter((x) => x.pack === p.id && x.kind === 'phenomenon').length,
})).filter((p) => p.planes + p.phenomena > 0)

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data')
mkdirSync(out, { recursive: true })
writeFileSync(join(out, 'planes.json'), JSON.stringify({ generated: new Date().toISOString().slice(0, 10), packs, planes }))
console.log(`${planes.length} cartas (${planes.filter((p) => p.es).length} en español)`)
for (const p of packs) console.log(` - ${p.name}: ${p.planes} planos, ${p.phenomena} fenómenos`)
