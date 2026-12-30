import {streams} from './stream.mjs'
import http from 'node:http'
import {observe,metrics,encoding} from './operations.mjs'
import {fork} from 'node:child_process'
import {gzipSync,brotliCompressSync,constants} from 'node:zlib'
import {createReadStream,statSync,readFileSync,readdirSync} from 'node:fs'
import {join,extname,isAbsolute} from 'node:path'
import {auth,uuid} from './auth.mjs'
import {storage} from './storage.mjs'
import {room} from './logic/game.mjs'
import {desk,blocked} from './logic/desk.mjs'
import {relay,createRelay} from './logic/relay.mjs'
import tools from './logic/private.mjs'
import {fileURLToPath} from 'node:url'
process.umask(0o077)
const env=process.env, port=Number(env.PORT||3000), origin=env.PUBLIC_ORIGIN||'https://knightly-chess.embarko.app'
const local=env.LOCAL_TEST==='1' && /^http:\/\/localhost:\d+$/.test(origin)
if(!Number.isInteger(port)||port<1||port>65535||(!local&&!/^https:\/\/[a-z0-9.-]+$/.test(origin))||!isAbsolute(env.DATA_DIR||'')||env.OWNER_ID&&!uuid.test(env.OWNER_ID)||env.NODE_OPTIONS?.includes('inspect'))throw Error('Invalid runtime configuration')
const data=storage(env.DATA_DIR), {store,db}=data, identity=auth(data,origin)
const root=fileURLToPath(new URL('./public/',import.meta.url))
const assets=new Map(),mime={'.js':'text/javascript; charset=utf-8','.css':'text/css','.html':'text/html; charset=utf-8','.woff2':'font/woff2','.bin':'application/octet-stream','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8','.xml':'application/xml'}
function index(folder=''){
 for(const entry of readdirSync(join(root,folder),{withFileTypes:true})){
  const path=folder+entry.name
  if(entry.isDirectory()&&path==='about')index('about/')
  if(!entry.isFile()||entry.name.startsWith('.')||!mime[extname(path)])continue
  const full=join(root,path),st=statSync(full)
  const file={full,size:st.size,type:mime[extname(path)],tag:'W/"'+st.size+'-'+Math.trunc(st.mtimeMs)+'"'}
  if(/\.(js|css|svg|json|txt|xml|webmanifest|html)$/.test(path)&&st.size>512){
   const raw=readFileSync(full)
   file.gzip=gzipSync(raw,{level:6})
   file.br=brotliCompressSync(raw,{params:{[constants.BROTLI_PARAM_QUALITY]:4}})
  }
  assets.set('/'+path,file)
  if(entry.name==='index.html')assets.set('/'+folder,file)
 }
}
index()
if(!assets.has('/'))throw Error('Missing web client')
const limits=new Map()
function allow(id,max){
 const now=Date.now()
 let item=limits.get(id)
 if(!item||item.end<=now){
  if(limits.size>=12000)return false
  item={count:0,end:now+60000};limits.set(id,item)
 }
 return ++item.count<=max
}
setInterval(()=>{for(const [key,item] of limits)if(item.end<Date.now())limits.delete(key)},60000).unref()
let lastBackup=null,worker=null
function runBackup(){
 if(worker)return
 worker=fork(new URL('./backup.mjs',import.meta.url),[],{env:{DATA_DIR:env.DATA_DIR},silent:true,timeout:120000})
 worker.on('error',()=>{})
 worker.once('close',code=>{
  worker=null
  if(code===0)lastBackup=Date.now()
  console.log(JSON.stringify({event:'backup',ok:code===0}))
 })
}
if(!local||env.TEST_BACKUP==='1'){
 setTimeout(runBackup,60000).unref()
 setInterval(runBackup,86400000).unref()
}
const counters={requests:0,failed:0,limited:0,slow:0},started=Date.now()
const answer=(data,status=200)=>({status,data})
const error=(message,status=400)=>answer({error:message},status)
const allowed=/^(history|current|puzzleStats|titles|achievements|daily|trophies|rankGames|blindResults|memory|guide|labSolved|iqBest|iqRound|rushBest|season|lines|libraryPins|studyBot|tradeScore|tradeIndex|workload|arenaRecent|rivalGames|(?:exercise|step|repertoire|report)-.{1,128})$/
async function account(u,body,url){
 const owner=u.owner===true
 const {action,subject,version}=body
 const player=store.get('players/'+u.id)
 if(player&&blocked(player)&&action!=='session')return error('Account suspended.',403)
 if(url.searchParams.has('room'))return room(store,u.id,body,answer,error)
 if(action==='broadcast'&&owner)return createRelay(store).then(async r=>answer(await r.json(),r.status))
 if(subject!==u.id)return error('Account changed. Sign in again.',403)
 if(owner&&action==='metrics')return answer({...counters,latency:metrics(),lastBackup,uptime:Date.now()-started})
 if(action==='feed'&&owner){
  const feed=store.get('relay/active')
  if(!feed||feed.expires<=Date.now())return error('No broadcast.',404)
  const {moves,issue,info,updated,expires}=feed
  return answer({moves,issue,info,updated,expires})
 }
 if(action==='versions'){
   if(player?.access?.restore===false)return error('Restore disabled.',403)
   return answer({versions:db.prepare('SELECT tag,saved FROM snapshots WHERE uid=? ORDER BY saved DESC,rowid DESC').all(u.id)})
 }
 const managed=await desk({u,owner,permanent:owner,store,body,reply:answer,error,uuid})
 if(managed)return managed
 if(action==='load'){
  const current=store.getWithMetadata('backup/'+u.id)
  if(body.tag){
   if(typeof body.tag!=='string')return error('Invalid version.')
   const past=db.prepare('SELECT saved,data FROM snapshots WHERE uid=? AND tag=?').get(u.id,body.tag)
   return past?answer({version:current?.etag??null,saved:past.saved,data:JSON.parse(past.data)}):error('Version unavailable.',404)
  }
  return answer({version:current?.etag??null,...current?.data})
 }
 if(action==='save'){
  const snapshot=body.data
  if(!snapshot||typeof snapshot!=='object'||Array.isArray(snapshot)||!Object.keys(snapshot).length||Object.keys(snapshot).length>500||version!=null&&(typeof version!=='string'||!uuid.test(version)))return error('Invalid save.')
  for(const [key,value] of Object.entries(snapshot)){
    if(!allowed.test(key)||typeof value!=='string')return error('Unknown backup field.')
    try{JSON.parse(value)}catch{return error('Invalid saved data.')}
  }
  const saved=data.backup(u.id,version,snapshot)
  return saved?answer(saved):error('A newer save exists. Restore it first.',409)
 }
 return error('Unknown request.',404)
}
// Keep only authenticated, current-position polls open. Never retain a response body.
const watchers=new Map()
store.wake=code=>{for(const w of [...watchers.values()])if(w.code===code)w.done()}
function untilChange(uid,code,res,ms){
 return new Promise(resolve=>{
  const key=Symbol()
  const done=()=>{clearTimeout(timer);res.off('close',done);watchers.delete(key);resolve()}
  const timer=setTimeout(done,ms)
  watchers.set(key,{uid,code,done})
  res.once('close',done)
  if(res.destroyed)done()
 })
}
let pending=0
const server=http.createServer(async(req,res)=>{
 const at=Date.now()
 observe(req,res)
 counters.requests++
 res.on('finish',()=>{if(res.statusCode>=500)counters.failed++;if(res.statusCode===429)counters.limited++;if(Date.now()-at>1500)counters.slow++})
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(), payment=(), publickey-credentials-get=(self), publickey-credentials-create=(self)')
 if(!local)res.setHeader('Strict-Transport-Security','max-age=31536000')
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' https://accounts.google.com/gsi/client 'wasm-unsafe-eval' blob:; style-src 'self' https://accounts.google.com 'unsafe-inline'; worker-src 'self' blob:; img-src 'self' data: blob:; media-src 'self' data: blob:; frame-src https://accounts.google.com; connect-src 'self' https://accounts.google.com blob: data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'")
 function send(result){
  res.writeHead(result.status,{'Content-Type':'application/json'})
  res.end(JSON.stringify(result.data))
 }
 let held=false
 try{
  const url=new URL(req.url,origin),path=url.pathname
  if(url.origin!==origin)return send(error('Unexpected address.',400))
  if(req.method==='GET'||req.method==='HEAD'){
   if(path==='/healthz')return send(answer({ok:db.prepare('SELECT 1 AS ok').get().ok===1}))
   if(path==='/.netlify/functions/knightly'&&url.searchParams.has('tools')){
     if(!identity.session(req)?.owner)return send(error('Owner access required.',403))
     res.writeHead(200,{'Content-Type':'text/javascript'});return res.end(tools)
   }
   // Google Identity Services needs the site origin. Never forward a page path or query.
   if(['/', '/index.html', '/share.html'].includes(path))res.setHeader('Referrer-Policy','strict-origin')
   const f=assets.get(path)
   if(!f)return send(error('Page unavailable.',404))
   const codec=f.gzip&&encoding(req.headers['accept-encoding'])
   if(f.gzip)res.setHeader('Vary','Accept-Encoding')
   if(codec)res.setHeader('Content-Encoding',codec)
   res.setHeader('ETag',f.tag)
   res.setHeader('Cache-Control',path.endsWith('.bin')?'public,max-age=86400':'public,no-cache')
   if(req.headers['if-none-match']===f.tag){res.writeHead(304);return res.end()}
   res.writeHead(200,{'Content-Type':f.type,'Content-Length':codec?f[codec].length:f.size})
   if(req.method==='HEAD')return res.end()
   if(codec)return res.end(f[codec])
   const stream=createReadStream(f.full);res.on('close',()=>stream.destroy());stream.on('error',()=>res.destroy());return stream.pipe(res)
  }
  if(req.method!=='POST')return send(error('Method unavailable.',405))
  if(req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site')return send(error('Use this site directly.',403))
  if(req.headers['content-type']?.split(';')[0]!=='application/json')return send(error('Expected JSON.',415))
  const login=path.startsWith('/auth/'), live=path==='/.netlify/functions/live'
  if(!login&&!live&&path!=='/.netlify/functions/knightly')return send(error('Unknown route.',404))
  const ip=req.socket.remoteAddress
  const u=identity.session(req)
  if(!login&&!live&&!u)return send(error('Sign in first.',401))
  const authFlow=login&&['/auth/options','/auth/verify'].includes(path)
  if(!allow('global',6000)||!allow((authFlow?'flow:':'api:')+(u?.id||ip),authFlow?40:u?240:1200)){
   res.setHeader('Retry-After','60');return send(error('Slow down and retry in a minute.',429))
  }
  if(pending>=24)return send(error('Busy. Try again shortly.',503))
  held=true;pending++
  const max=login?32768:live?10000:2000000
  if(Number(req.headers['content-length'])>max)return send(error('Request too large.',413))
  let size=0;const chunks=[]
  for await(const part of req){size+=part.length;if(size>max)return send(error('Request too large.',413));chunks.push(part)}
  const raw=Buffer.concat(chunks).toString('utf8')
  let body
  try{body=JSON.parse(raw)}catch{return send(error('Invalid JSON.'))}
  if(!body||Array.isArray(body)||typeof body!=='object')return send(error('Invalid request.'))
  if(login)return send(await identity.handler(req,res,path.slice(6),body,answer,error))
  if(live){
    const out=await relay(new Request(url,{method:'POST',headers:{'Content-Type':'application/json'},body:raw}),store)
    return send(answer(await out.json(),out.status))
  }
  if(body.action!=='save'&&size>32768)return send(error('Request too large.',413))
  if(identity.session(req)?.id!==u.id)return send(error('Session changed.',401))
  const result=await processRequest(req,u,body,url,res,()=>{held=false;pending--})
  if(!result||res.destroyed)return
  return send(result)
 }catch{if(!res.headersSent)send(error('Service temporarily unavailable.',503));else res.destroy()}
 finally{if(held)pending--}
})
async function processRequest(req,u,body,url,res,release){
  let result=await account(u,body,url)
  if(url.searchParams.has('room')&&body.action==='poll'&&result.status===200&&body.follow===true){
   const g=result.data
   const slot=()=>watchers.size<160&&[...watchers.values()].filter(w=>w.uid===u.id).length<3
   if(!g.result&&g.id===body.id&&g.rev===body.rev&&slot()){
    const left=g.times[g.turn||(g.moves.length%2?'b':'w')]
    const ms=Math.min(3500,g.away??3500,left>0?Math.max(20,left-g.elapsed+5):3500)
    if((store.get('rooms/'+g.code)?.rev||0)===g.rev){
     release()
     const start=Date.now()
     res.longPoll=true
     await untilChange(u.id,g.code,res,ms)
     if(res.destroyed){
      // A held poll is evidence of presence up to socket close, even between beats.
      const game=store.get('rooms/'+g.code)
      if(game?.id===g.id&&!game.result&&game.members.b&&game.time!==11){
       const side=['w','b'].find(c=>game.members[c]===u.id)
       const key='presence/'+g.code+'/'+g.id+'/'+side
       const beat=side&&store.get(key)
       if(beat)store.setJSON(key,{...beat,at:Date.now()})
      }
      return
     }
     if(identity.session(req)?.id!==u.id)return send(error('Session changed.',401))
     result=await account(u,body,url)
     if(result.status===200)result.data.waited=Date.now()-start
    }
   }
   if(result.status===200)result.data.follow=slot()
  }
  return result
}
const stopStreams=streams(server,{origin,identity,allow,store,
 read:(req,u,body,res)=>processRequest(req,u,body,new URL('/?room',origin),res,()=>{})
})
server.headersTimeout=12000
server.requestTimeout=20000
server.keepAliveTimeout=5000
server.maxConnections=256
server.listen(port,local?'127.0.0.1':'0.0.0.0',()=>console.log(JSON.stringify({event:'Knightly ready'})))
for(const sig of ['SIGTERM','SIGINT'])process.on(sig,()=>{stopStreams();server.close(()=>{data.close();process.exit(0)})})
