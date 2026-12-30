import { build } from 'esbuild'
import { readFileSync as read, writeFileSync as write, copyFileSync as copy, mkdirSync } from 'node:fs'
const portable = process.argv.includes('--portable')
const extension = process.argv.includes('--extension')
const dir = process.env.KNIGHTLY_SITE
  ? 'dist/client'
  : portable
    ? 'portable'
    : extension
      ? 'extension'
      : 'dist'
mkdirSync(dir, { recursive: true })
const engine = 'node_modules/stockfish/bin/stockfish-19-'
const files = {
  lite: engine + 'lite-single.wasm',
  max: engine + 'single.wasm',
  model: 'node_modules/maia3-js/models/maia3_5m.onnx',
  ort: 'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm',
}
let fullParts = 0
for (const [key, path] of Object.entries(files)) {
  if (extension && ['lite', 'max'].includes(key)) continue
  if (!portable && !extension && key === 'max') {
    const blob = read(path)
    fullParts = Math.ceil(blob.length / 8388608)
    for (let i = 0; i < fullParts; i++)
      write(dir + '/sf19-full-' + i + '.bin', blob.subarray(i * 8388608, (i + 1) * 8388608))
  } else if (!portable) copy(path, dir + '/' + (key === 'lite' ? 'sf19-lite' : key) + '.bin')
  else {
    // Classic scripts also load under file://. Chunk the binary to bound decoding memory.
    const binary = read(path),
      pieces = []
    for (let i = 0; i < binary.length; i += 786432)
      pieces.push(
        'window.knightBytes("' + key + '","' + binary.subarray(i, i + 786432).toString('base64') + '");',
      )
    write(dir + '/' + key + '.js', pieces.join('\n'))
  }
}
for (const file of ['index.html', 'knight.svg']) copy(file, dir + '/' + file)
for (const name of ['manrope', 'inter'])
  copy(
    'node_modules/@fontsource-variable/' + name + '/files/' + name + '-latin-wght-normal.woff2',
    dir + '/' + name + '.woff2',
  )
await build({
  loader: { '.wav': 'dataurl' },
  entryPoints: ['src/app.tsx'],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  jsx: 'automatic',
  minify: true,
  define: {
    __HOSTED_SITE__: String(!!process.env.KNIGHTLY_SITE),
    __OPENINGS__: JSON.stringify(
      Array.from('abcde').flatMap((group) =>
        read('data/' + group + '.tsv', 'utf8')
          .trim()
          .split(/\r?\n/)
          .slice(1)
          .map((line) => line.split('\t')),
      ),
    ),
    __PORTABLE__: String(portable),
    __EXTENSION__: String(extension),
    'import.meta.url': 'location.href',
    __FULL_PARTS__: String(fullParts),
    __STOCKFISH__: JSON.stringify([
      read(engine + 'lite-single.js', 'utf8'),
      read(engine + 'single.js', 'utf8'),
    ]),
    'process.env.NODE_ENV': '"production"',
  },
  alias: { 'onnxruntime-web': 'onnxruntime-web/wasm' },
  external: ['./inter.woff2', './manrope.woff2'],
  logOverride: { 'empty-import-meta': 'silent' },
  outfile: dir + '/app.js',
})
const deps = [
  'react',
  'react-dom',
  'scheduler',
  'chess.js',
  'maia3-js',
  'lucide-react',
  '@fontsource-variable/inter',
  '@fontsource-variable/manrope',
]
write(
  dir + '/NOTICES.txt',
  [
    'Knightly is licensed under the GNU GPL v3. See the accompanying source distribution for source and build instructions.',
    'Additional training positions from the Lichess puzzle database (CC0), https://database.lichess.org/. Master positions from games recorded by PGN Mentor, https://www.pgnmentor.com/players/Carlsen.zip.\n' +
    'Stockfish.js 19.0.2, copyright the Stockfish developers and Chess.com, LLC. GNU GPL v3. Complete upstream source and build tools at https://github.com/nmrugg/stockfish.js/tree/v19.0.2\n' +
      read('LICENSE', 'utf8'),
    'Anonymous game moves and ratings from January 2013 and tactics from the Lichess puzzle database, CC0. https://database.lichess.org/',
    'Openings from Lichess, CC0. https://github.com/lichess-org/chess-openings',
    'Maia 3 5M ONNX from maia3-js. Original Maia3 project https://github.com/CSSLab/maia3, AGPL v3. Weights conversion https://huggingface.co/cemoss17/maia3-onnx\n' +
      read('data/maia3-agpl.txt', 'utf8'),
    'ONNX Runtime Web\n' +
      read('data/onnxruntime.txt', 'utf8') +
      '\n' +
      read('node_modules/jose/LICENSE.md', 'utf8'),
    ...deps.map((pkg) => pkg + '\n' + read('node_modules/' + pkg + '/LICENSE', 'utf8')),
  ].join('\n\n'),
)
if (process.env.KNIGHTLY_SITE) {
  for (const name of ['robots.txt','sitemap.xml','sw.js', 'manifest.webmanifest', 'knight-192.png', 'knight-512.png'])
    copy('app-assets/' + name, dir + '/' + name)
  mkdirSync(dir+'/about',{recursive:true})
  for(const file of ['privacy.html','terms.html'])copy('app-assets/'+file,dir+'/'+file)
  copy('app-assets/about.html',dir+'/about/index.html')
  const version = read('src/install.ts', 'utf8').match(/const version\s*=\s*['"]([^'"]+)/)[1]
  write(dir + '/version.json', JSON.stringify({ version }))
  write(
    dir + '/index.html',
    read('index.html', 'utf8')
    .replace('<title>Knightly · Chess by Ilya</title>',`<title>Knightly Chess by Ilya | Play Online, Practice with Maia 3 &amp; Review Games</title>
    <link rel="canonical" href="https://velvety-travesseiro-05ab24.netlify.app/" />
    <meta property="og:title" content="Knightly Chess by Ilya" />
    <meta property="og:description" content="Play chess online, study openings with Maia 3 and review your moves with Stockfish." />
    <meta property="og:image" content="https://velvety-travesseiro-05ab24.netlify.app/knight-512.png" />
    <meta property="og:url" content="https://velvety-travesseiro-05ab24.netlify.app/" />
    <meta property="og:type" content="website" />
    <script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite","name":"Knightly Chess","alternateName":"Knightly","url":"https://velvety-travesseiro-05ab24.netlify.app/"}</script>`)
    .replace('<div class="accountLoading" role="status">Knightly</div>',`<main class="accountLoading"><img width="44" alt="" src="/knight.svg"><h1>Knightly Chess</h1><p>Play online, train with Maia 3 and review your games with Stockfish.</p><a href="/about/">About Knightly Chess</a><a class="bootRetry" href="">Taking too long? Reload Knightly</a></main>`)
    .replace(
      '</head>',
      '<link rel="manifest" href="/manifest.webmanifest"></head>',
    ),
  )
}
if (portable) {
  const icon = 'data:image/svg+xml;base64,' + read('knight.svg').toString('base64')
  write(dir+'/app.js', read(dir+'/app.js','utf8').replace(/"\.?\/knight\.svg"/g, JSON.stringify(icon)))
}
