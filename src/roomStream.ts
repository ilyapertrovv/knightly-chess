// Single in-flight subscription, scoped to the mounted game. A stalled
// socket falls back to HTTP until the next connection succeeds. Never replay a move.
export class RoomStream {
  socket?:WebSocket
  pending?:{seq:number;finish:(r?:Response)=>void}
  constructor(){
    try{
      const url=new URL('/room-stream',location.href)
      url.protocol=location.protocol==='https:'?'wss:':'ws:'
      const socket=this.socket=new WebSocket(url)
      socket.onmessage=e=>{
        try{
          const {seq,status,data}=JSON.parse(e.data)
          if(seq===this.pending?.seq)this.pending?.finish(Response.json(data,{status}))
        }catch{this.close()}
      }
      socket.onclose=socket.onerror=()=>this.close()
    }catch{this.close()}
  }
  close(){
    this.pending?.finish()
    const s=this.socket
    this.socket=undefined
    s?.close()
  }
  poll(seq:number,body:string,signal:AbortSignal):Promise<Response|undefined>|undefined{
    const s=this.socket
    if(!s||s.readyState!==1||signal.aborted)return
    this.pending?.finish()
    return new Promise(resolve=>{
      const timer=setTimeout(()=>this.close(),4700)
      const abort=()=>finish()
      const finish=(response?:Response)=>{
        clearTimeout(timer)
        signal.removeEventListener('abort',abort)
        if(this.pending?.seq===seq)this.pending=undefined
        resolve(response)
      }
      this.pending={seq,finish}
      signal.addEventListener('abort',abort,{once:true})
      const {code,id,rev,ply}=JSON.parse(body)
      try{s.send(JSON.stringify({seq,code,id,rev,ply}))}catch{this.close()}
    })
  }
}
