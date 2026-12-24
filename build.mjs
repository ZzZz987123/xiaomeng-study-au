import assert from 'node:assert/strict'
import { gzipSync, gunzipSync } from 'node:zlib'
import { build } from 'esbuild'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { icon, logo, plane, star } from './src/art.js'
import { persona } from './src/knowledge.js'
import { schoolCodes, snapshotDigest, registryBase64 } from './src/registry-data.js'
import { allRows, getProviders, meta } from './src/registry.js'
import { snapshotHash } from './scripts/pack-registry.mjs'

const read = (p) => readFileSync(p, 'utf8')
const size = (s) => Buffer.byteLength(s)
const options = {
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  minify: true,
  legalComments: 'inline',
  target: 'es2022',
  metafile: true,
  define: { 'process.env.NODE_ENV': '"production"' },
}
const isolatedData = {
  name: 'static-offline-data',
  setup(b) {
    b.onLoad({ filter: /[\\/]src[\\/]registry-data\.js$/ }, () => ({
      contents:
        'export const schoolCodes=' +
        JSON.stringify(schoolCodes) +
        ';export const registryBase64=()=>document.getElementById("cricos-gz").textContent',
    }))
    // The bootstrap owns the only inflater. No global variables or unsafe-eval.
    b.onLoad({ filter: /[\\/]src[\\/]codec\.js$/ }, () => ({
      contents: 'export const unpack=document.currentScript.unpack',
    }))
  },
}
const app = await build({ ...options, entryPoints: ['src/app.js'], plugins: [isolatedData] })
const boot = await build({ ...options, entryPoints: ['src/boot.js'] })
const inputs = [
  ...new Set(
    [app, boot].flatMap((b) => Object.keys(b.metafile.inputs).map((p) => p.replaceAll('\\', '/')))
  ),
]
const banned = inputs.filter((p) =>
  /(?:^|\/)node_modules\/(?:@langchain|zod|langsmith)(?:\/|$)/.test(p)
)
assert.deepEqual(banned, [], 'Server-only dependencies in browser')
assert.ok(inputs.includes('src/engine.js') && !inputs.includes('src/agent.js'))
const code = app.outputFiles[0].text
const bootCode = boot.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
const compressed = gzipSync(Buffer.from(code), { level: 9 })
const packet = registryBase64()
const bytes = Buffer.from(packet, 'base64'),
  decoded = gunzipSync(bytes)
assert.equal(JSON.parse(decoded).codes.length, meta.courseCount * 7)
assert.equal(
  snapshotHash([getProviders(), allRows()]),
  snapshotDigest,
  'Registry round trip failed'
)
assert.ok(!code.includes(packet.slice(0, 80)), 'Duplicate registry inside app')
const poster = readFileSync('src/koala.webp')
assert.equal(poster.subarray(8, 12).toString(), 'WEBP')
const tokens = {
  logo,
  plane,
  star,
  poster: 'data:image/webp;base64,' + poster.toString('base64'),
  intro: persona.intro,
  date: persona.updated.replaceAll('-', '.'),
}
const notices = [
  ...new Set(
    inputs.map((p) => p.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1]).filter(Boolean)
  ),
]
const licenses = notices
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
const attribution =
  'CRICOS · Australian Government Department of Education · ' +
  meta.edition +
  ' · CC BY 2.5 Australia · ' +
  meta.source +
  ' · filtered and reorganised. ASCED 2001 · Australian Bureau of Statistics · Chinese labels added.\nAustralia outlines: Made with Natural Earth. 1:10m Admin 1, 5.1.1, simplified.'
const licenseTag =
  '<template id="licenses">' +
  (licenses + '\n' + attribution).replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
  '</template>'
const blob = (id, b64) =>
  '<script type="application/octet-stream" id="' + id + '">' + b64 + '</script>'
const css = ['theme', 'interactions'].map((name) => read('src/' + name + '.css')).join('\n')
const html = read('src/shell.html')
  .replace(/§(\w+)/g, (_, key) => tokens[key] || icon(key, key === 'ArrowUp' ? 24 : 18))
  .replace('/*STYLE*/', () => css)
  .replace(
    '<!--PACKETS-->',
    () => blob('cricos-gz', packet) + blob('app-gz', compressed.toString('base64')) + licenseTag
  )
  .replace('/*CODE*/', () => bootCode)
assert.equal(html.split(packet).length, 2, 'The directory must be embedded exactly once')
assert.ok(html.includes("connect-src 'none'") && !/<script\s+[^>]*src\s*=/i.test(html))
assert.ok(html.includes('id="app-gz"'))
function breakdown(result) {
  const out = Object.values(result.metafile.outputs)[0]
  return Object.fromEntries(
    Object.entries(out.inputs)
      .filter(([, x]) => x.bytesInOutput)
      .map(([name, x]) => [name, x.bytesInOutput])
  )
}
const metrics = {
  htmlBytes: size(html),
  budgetBytes: 1024 * 1024,
  forbiddenBrowserImports: banned.length,
  app: { js: size(code), gz: compressed.length, base64: compressed.toString('base64').length },
  directory: {
    raw: decoded.length,
    gz: bytes.length,
    base64: packet.length,
    copies: 1,
    sha256: snapshotDigest,
  },
  poster: { bytes: poster.length, uri: size(tokens.poster) },
  bootstrap: size(bootCode),
  css: size(css),
  modules: notices,
  applicationInputs: breakdown(app),
  bootstrapInputs: breakdown(boot),
}
assert.ok(metrics.htmlBytes <= metrics.budgetBytes, 'Offline HTML exceeds 1 MiB')
assert.ok(metrics.poster.bytes <= 70000, 'Poster exceeds size budget')
assert.ok(metrics.directory.gz <= 350000, 'Directory exceeds size budget')
mkdirSync('dist', { recursive: true })
mkdirSync('work/v3', { recursive: true })
writeFileSync('dist/小梦.html', html)
writeFileSync('work/v3/build-metrics.json', JSON.stringify(metrics, null, 2))
console.log(
  'HTML bytes:',
  metrics.htmlBytes,
  '/',
  metrics.budgetBytes,
  'Forbidden browser imports:',
  banned.length
)
console.log('App: JS', metrics.app.js, 'gzip', metrics.app.gz, 'base64', metrics.app.base64)
console.log(
  'CRICOS: gzip',
  bytes.length,
  'base64',
  packet.length,
  'copies',
  1,
  'rows',
  allRows().length
)
console.log('Poster:', poster.length, 'bootstrap:', metrics.bootstrap, 'CSS:', metrics.css)
console.log('Module bytes: work/v3/build-metrics.json')
