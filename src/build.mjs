import { createRequire } from 'node:module'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
const root = path.dirname(fileURLToPath(import.meta.url))
const deps = path.resolve(root, '../moonmere_three')
const require = createRequire(path.join(deps, 'package.json'))
const args = process.argv.slice(2)
const options = JSON.parse(await readFile(path.join(root, 'variants.json'), 'utf8'))
const flags = args.filter((a) => a.startsWith('--')).map((a) => a.slice(2))
if (flags.length > 1 || flags.some((k) => !Object.hasOwn(options, k))) throw Error('Choose one scene')
const mode = flags[0] || ''
const audio = args.find((a) => !a.startsWith('--'))
const [variant, title, seconds = 21, scene = mode] = options[mode] || ['intertidal', 'Intertidal · 岩岸潮池']
const compiled = await require('esbuild').build({
  define: { __MODE__: JSON.stringify(scene), __SECONDS__: String(seconds) },
  entryPoints: [path.join(root, 'scene.js')],
  nodePaths: [path.join(deps, 'node_modules')],
  bundle: true,
  minify: true,
  write: false,
  format: 'iife',
  legalComments: 'inline'
})
const license = await readFile(path.join(deps, 'node_modules/three/LICENSE'), 'utf8')
const folder = path.resolve(root, '../../output', variant)
await mkdir(folder, { recursive: true })
const sound = audio ? 'data:audio/mp4;base64,' + (await readFile(audio)).toString('base64') : ''
const html = (await readFile(path.join(root, 'page.html'), 'utf8'))
  .replace('Intertidal · 岩岸潮池', title)
  .replace('AUDIO_URI', sound)
  .replace(
    '/*SCRIPT*/',
    () => '/*\n' + license + '\n*/\n' + compiled.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
  )
await writeFile(path.join(folder, variant + '.html'), html)
