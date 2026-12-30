import {randomBytes} from 'node:crypto'
import {WebSocketServer} from 'ws'
import {EventEmitter} from 'node:events'

// Room reads only. Keep writes on the normal, authoritative HTTP route.
export function streams(server,{origin,identity,allow,store,read}){
 const pool=new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:false})
 // Derive a conservative one-way estimate from recent server-timed probes.
 // Bind it to one room and the actual game. Never read latency from move data.
 const samples=new Map()
 store.transit=(uid,code,id)=>{
  const s=samples.get(uid)
  if(!s||s.code!==code||s.id!==id||s.times.length<3||performance.now()-s.last>8000)return 0
  return Math.min(50,Math.floor(Math.min(...s.times)/2))
 }
 server.on('upgrade',(req,socket,head)=>{
  socket.on('error',()=>socket.destroy())
  if(req.url!=='/room-stream'||req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site'||pool.clients.size>=120||!allow('upgrades',600))return socket.destroy()
  const u=identity.session(req)
  if(!u||!allow('upgrade:'+u.id,16))return socket.destroy()
  pool.handleUpgrade(req,socket,head,ws=>{
   let running,stamp=Date.now()
   let probe,record
   const pulse=setInterval(()=>{
    if(ws.readyState!==1||!record)return
    probe={nonce:randomBytes(12),at:performance.now(),record}
    ws.ping(probe.nonce)
   },2500)
   ws.on('pong',payload=>{
    if(!probe||probe.record!==record||!probe.nonce.equals(payload))return
    const t=performance.now(),ms=t-probe.at
    probe=null
    if(ms>1000)return
    if(t-record.last>8000)record.times=[]
    record.last=t
    record.times=[...record.times.slice(-6),ms]
    samples.set(u.id,record)
   })
   ws.once('close',()=>{
    clearInterval(pulse)
    if(samples.get(u.id)===record)samples.delete(u.id)
   })
   function cancel(){
    if(!running)return
    const last=running
    running=null
    last.destroyed=true
    last.emit('close')
   }
   const idle=setInterval(()=>{if(Date.now()-stamp>16000)ws.terminate()},8000)
   ws.on('error',()=>ws.terminate())
   ws.once('close',()=>{clearInterval(idle);cancel()})
   ws.on('message',async(raw,binary)=>{
    try{
     if(binary||!allow('global',6000)||!allow('api:'+u.id,240)||ws.bufferedAmount>262144||identity.session(req)?.id!==u.id)return ws.close(1008)
     const {seq,code,id,rev,ply}=JSON.parse(raw.toString())
     if(![seq,id,rev,ply].every(Number.isSafeInteger)||typeof code!=='string'||!/^[0-9A-F]{12}$/.test(code))return ws.close(1008)
     stamp=Date.now()
     cancel()
     const sink=running=new EventEmitter()
     const result=await read(req,u,{action:'poll',code,id,rev,ply,follow:true,compact:true},sink)
     if(sink!==running||ws.readyState!==1)return
     running=null
     if(!result||identity.session(req)?.id!==u.id)return ws.close(1008)
     if(result.status===200&&!result.data.result&&result.data.id===id){
      if(!record||record.id!==id||record.code!==code)record={code,id,times:[],last:0}
     }else{
      if(samples.get(u.id)===record)samples.delete(u.id)
      record=undefined
     }
     ws.send(JSON.stringify({seq,...result}))
    }catch{ws.close(1008)}
   })
  })
 })
 return ()=>{for(const ws of pool.clients)ws.terminate()}
}
