import { gzipSync } from 'node:zlib'
import { build } from 'esbuild'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { icon, logo, plane, star } from './src/art.js'
import { persona } from './src/knowledge.js'
const read = (p) => readFileSync(p, 'utf8')
const bundle = await build({
  entryPoints: ['src/app.js'],
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  minify: true,
  legalComments: 'inline',
  target: 'es2022',
  define: { 'process.env.NODE_ENV': '"production"' },
  metafile: true,
})
const banned = Object.keys(bundle.metafile.inputs).filter((p) =>
  /(?:^|\/)node_modules\/(?:@langchain|zod|langsmith)(?:\/|$)/.test(p.replaceAll('\\', '/'))
)
if (banned.length) throw new Error('Server-only imports in browser: ' + banned.join(', '))
if (!Object.keys(bundle.metafile.inputs).includes('src/engine.js'))
  throw new Error('Missing synchronous engine')
console.log('Forbidden browser imports:', banned.length)
const code = bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
// The small inflater is bundled locally. The browser never requests a CDN or API.
const packed = gzipSync(Buffer.from(code), { level: 9 }).toString('base64')
const boot = await build({
  stdin: {
    contents:
      "import {gunzipSync,strFromU8} from 'three/addons/libs/fflate.module.js';const s=document.createElement('script');s.textContent=strFromU8(gunzipSync(Uint8Array.from(atob('" +
      packed +
      "'),c=>c.charCodeAt(0))));document.body.appendChild(s);s.remove()",
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  minify: true,
  format: 'iife',
  platform: 'browser',
  legalComments: 'inline',
})
const poster = 'data:image/png;base64,' + readFileSync('src/koala.png').toString('base64')
const tokens = {
  logo,
  plane,
  star,
  poster,
  intro: persona.intro,
  date: persona.updated.replaceAll('-', '.'),
}
const html = read('src/shell.html')
  .replace(/§(\w+)/g, (_, key) => tokens[key] || icon(key, key === 'ArrowUp' ? 24 : 18))
  .replace('/*STYLE*/', () => read('src/theme.css'))
  .replace('/*CODE*/', () => boot.outputFiles[0].text)
const notices = new Set()
for (const path of Object.keys(bundle.metafile.inputs)) {
  const name = path.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1]
  if (!name || notices.has(name)) continue
  notices.add(name)
}
const licenses = [...notices]
  .map((name) => {
    const path = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'LICENSE.MD', 'LICENCE']
      .map((n) => 'node_modules/' + name + '/' + n)
      .find(existsSync)
    return (
      name +
      '\n' +
      (path ? read(path) : JSON.parse(read('node_modules/' + name + '/package.json')).license)
    )
  })
  .join('\n\n')
mkdirSync('dist', { recursive: true })
const finalHtml = html.replace(
  '</body>',
  () =>
    '<template id="licenses">' +
    licenses.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
    '</template></body>'
)
writeFileSync('dist/小梦.html', finalHtml)
console.log('HTML bytes:', Buffer.byteLength(finalHtml), ' modules:', notices.size)
