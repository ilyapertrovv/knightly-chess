// Run after node scripts/build.mjs --portable. Store data in inert chunks for offline loading.
import {readFileSync as read, writeFileSync as write, appendFileSync as append, mkdirSync,copyFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
mkdirSync('mobile',{recursive:true})
const out='mobile/Knightly.html'
copyFileSync('LICENSE','portable/LICENSE')
const load=file=>read('portable/'+file,'utf8')
const css=load('app.css').replace(/url\(\.\/(\w+.woff2)\)/g,(_,file)=>'url(data:font/woff2;base64,'+read('portable/'+file).toString('base64')+')')
const head=load('index.html').split('<link rel="icon"')[0]
write(out,head+'<style>'+css+'</style></head><body><div id="root"><div class="accountLoading">Opening Knightly…</div></div>')
const files={lite:'stockfish/bin/stockfish-19-lite-single.wasm',model:'maia3-js/models/maia3_5m.onnx',ort:'onnxruntime-web/dist/ort-wasm-simd-threaded.wasm',max:'stockfish/bin/stockfish-19-single.wasm'}
for(const [key,path] of Object.entries(files)){
 const bytes=gzipSync(read('node_modules/'+path),{level:3})
 for(let i=0;i<bytes.length;i+=393216)append(out,'<script type="application/octet-stream" data-asset="'+key+'">'+bytes.subarray(i,i+393216).toString('base64')+'</script>')
}
append(out,'<script>'+load('app.js').replace(/<\/script/gi,'<\\/script')+'</script></body></html>')
for(const name of ['LICENSE','NOTICES.txt'])copyFileSync('portable/'+name,'mobile/'+name)
