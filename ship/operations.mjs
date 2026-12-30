import {trace,SpanKind,SpanStatusCode} from '@opentelemetry/api'
import {randomUUID} from 'node:crypto'
import {backup,DatabaseSync} from 'node:sqlite'
import {rename,rm,statfs} from 'node:fs/promises'
import {join} from 'node:path'
const tracer=trace.getTracer('knightly')
const samples=new Map()
export function metrics(){
 return Object.fromEntries([...samples].map(([key,a])=>{
  const sorted=a.slice().sort((a,b)=>a-b)
  return [key,{count:a.length,p95Ms:sorted[Math.ceil(a.length*.95)-1]}]
 }))
}
export function observe(req,res){
 const route=req.url.split('?')[0]
 const group=route.startsWith('/auth/')?'auth':route.startsWith('/.netlify/functions/')?'api':'public'
 const at=performance.now(),id=randomUUID()
 const span=tracer.startSpan(group,{kind:SpanKind.SERVER})
 res.setHeader('X-Request-ID',id)
 span.setAttribute('request.id',id)
 res.once('close',()=>{
  const status=res.writableFinished?res.statusCode:499
  const ms=Math.ceil(performance.now()-at)
  const category=res.longPoll?'longPoll':group
  if(!samples.has(category))samples.set(category,[])
  const a=samples.get(category)
  if(a.length===512)a.shift()
  a.push(ms)
  span.setAttribute('http.response.status_code',status)
  if(status>=500)span.setStatus({code:SpanStatusCode.ERROR})
  span.end()
  if(status>=500||ms>1500&&!res.longPoll)console.warn(JSON.stringify({event:'request',id,category,status,ms}))
 })
}
export function encoding(header=''){
 const weights=new Map()
 for(const part of header.toLowerCase().split(',')){
  const m=part.trim().match(/^(br|gzip|\*)(?:\s*;\s*q\s*=\s*(0(?:\.\d{0,3})?|1(?:\.0{0,3})?))?$/)
  if(m)weights.set(m[1],Number(m[2]??1))
 }
 const q=k=>weights.get(k)??weights.get('*')??0
 return q('br')>0&&q('br')>=q('gzip')?'br':q('gzip')>0?'gzip':null
}
// One private, verified recovery copy. Do not retain session tokens in it.
export async function snapshot(db,dir){
 const tmp=join(dir,'recovery.tmp')
 const {bavail,bsize}=await statfs(dir)
 const bytes=db.prepare('PRAGMA page_count').get().page_count*db.prepare('PRAGMA page_size').get().page_size
 if(bavail*bsize<bytes*3+16777216)throw Error('Not enough space')
 await rm(tmp,{force:true})
 try{
  await backup(db,tmp,{rate:64})
  const copy=new DatabaseSync(tmp)
  try{
   copy.exec('PRAGMA journal_mode=DELETE; PRAGMA secure_delete=ON; DELETE FROM sessions; DELETE FROM challenges; VACUUM')
   if(copy.prepare('PRAGMA quick_check').get().quick_check!=='ok')throw Error('Invalid copy')
  }finally{copy.close()}
  await rename(tmp,join(dir,'recovery.sqlite'))
 }finally{await rm(tmp,{force:true})}
}
