/* Publica Serio 2 en GitHub Pages.
   Compila la app y sube el contenido de dist/ a la rama `gh-pages` del remoto `origin`.
   Uso: npm run deploy */
import { execFileSync } from 'node:child_process'
import { existsSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const dist = join(root, 'dist')
const run = (cmd, args, cwd = root) => execFileSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' && cmd === 'npm' })
const out = (args, cwd = root) => execFileSync('git', args, { cwd }).toString().trim()

const remote = out(['remote', 'get-url', 'origin'])
const name = out(['config', 'user.name'])
const email = out(['config', 'user.email'])

run('npm', ['run', 'build'])

// GitHub Pages no debe pasar los archivos por Jekyll.
writeFileSync(join(dist, '.nojekyll'), '')

// dist/ se sube como un repositorio de un solo commit: la rama gh-pages solo guarda la última versión.
rmSync(join(dist, '.git'), { recursive: true, force: true })
run('git', ['init', '-q', '-b', 'gh-pages'], dist)
run('git', ['config', 'user.name', name], dist)
run('git', ['config', 'user.email', email], dist)
run('git', ['add', '-A'], dist)
run('git', ['commit', '-q', '-m', `Publicar ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`], dist)
run('git', ['push', '-f', remote, 'gh-pages'], dist)
rmSync(join(dist, '.git'), { recursive: true, force: true })

if (existsSync(dist)) console.log('\nPublicado. GitHub tarda un minuto en actualizar la página.')
