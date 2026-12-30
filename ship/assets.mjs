import {createReadStream,createWriteStream} from 'node:fs'
import {pipeline} from 'node:stream/promises'
import {copyFile,stat} from 'node:fs/promises'
const dir=process.env.KNIGHT_ASSETS||'node_modules'
const stock=dir+'/stockfish/bin/stockfish-19-'
await copyFile(stock+'lite-single.wasm','public/sf19-lite.bin')
await copyFile(dir+'/maia3-js/models/maia3_5m.onnx','public/model.bin')
await copyFile(dir+'/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm','public/ort.bin')
const full=stock+'single.wasm'
const {size}=await stat(full)
if(Math.ceil(size/8388608)!==12)throw Error('Unexpected Stockfish file length')
for(let start=0,i=0;start<size;start+=8388608,i++)
  await pipeline(createReadStream(full,{start,end:Math.min(start+8388608,size)-1}),createWriteStream('public/sf19-full-'+i+'.bin'))
