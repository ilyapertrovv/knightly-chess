import {useState,useEffect,useRef} from 'react'
import {Chess,type Move} from 'chess.js'
import {Board} from './Board'
import {Radio,ArrowLeftRight,ChevronLeft,ChevronRight,ChevronsRight,Copy,ShieldCheck} from 'lucide-react'
type Person={ms:number|null;name:string;rating:string;running:boolean}
type Feed={info?:Record<string,Person>,updated:number,moves:string[],issue?:string}
async function request(path:string,body:object){
 const res=await fetch('/.netlify/functions/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(9000)})
 if([401,403].includes(res.status))throw Error('denied')
 if(!res.ok)throw Error('offline')
 return res.json()
}
export function LinkDesk(){
 const [room,show]=useState<{reader:string,writer:string,expires:number}>(),[status,tell]=useState(''),[busy,wait]=useState(false)
 async function action(stop=false){
 if(!stop&&!confirm('Create a four-hour link and replace any previous broadcast?'))return
 wait(true)
 try{
 if(stop&&room){await request('live',{op:'stop',token:room.writer});show(undefined);tell('Sharing stopped.')}
 else{show(await request('knightly',{action:'broadcast'}));tell('')}
 }catch(e){tell((e as Error).message==='denied'?'Sign in as the owner on Knightly, then come back.':'Unable to connect. Try again.')}
 finally{wait(false)}
 }
 function copy(text:string,label:string){return <button className="copyRelay" onClick={()=>navigator.clipboard.writeText(text).then(()=>tell(label+' copied.'),()=>prompt('Copy '+label,text))}><Copy size={16}/>{label}</button>}
 return <div className="linkDesk">
 <h3>Share a game</h3><p>Only share games with event approval. A new link replaces your old one.</p>
 {!room?<button className="primary" disabled={busy} onClick={()=>action()}>Create spectator link</button>:<>
 <b>1 · Invite your spectator</b><small>Anyone with this link can see the board. Expires at {new Date(room.expires).toLocaleTimeString()}.</small>
 {copy(location.origin+'/share.html#'+room.reader,'Spectator link')}
 <b>2 · Connect the game tab</b><small>Keep this code private. Paste it in the extension on the game tab and click Start sharing.</small>
 {copy(room.writer,'Broadcaster code')}
 <a href="/?tournament&live" target="_blank" rel="noreferrer">3 · Open owner analysis ↗</a>
 <button onClick={()=>action(true)} disabled={busy}>Stop sharing</button></>}
 {status&&<output>{status}</output>}
 </div>
}
function statusOf(r:Feed,now:number){
 if(!r.updated)return 'Waiting for the broadcaster to start sharing'
 if(now-r.updated>30000)return 'Signal lost · Check the extension on the game tab'
 if(r.issue==='list')return 'Move list not found · Keep the game notation visible'
 if(r.issue==='invalid')return 'Move list incomplete · Showing the last verified position'
 return r.moves.length?'Live · '+r.moves.length+' half-moves':'Connected · Waiting for the first move'
}
export function Relay(){
 const token=location.hash.slice(1)
 const [room,show]=useState<Feed>({updated:0,moves:[]}),[error,fail]=useState(''),[now,tick]=useState(Date.now),[flip,rotate]=useState(false),[index,seek]=useState<number|null>(null)
 const [history,set]=useState<Move[]>([])
 const scroller=useRef<HTMLDivElement>(null)
 useEffect(()=>{
 if(!token)return
 let timer=0,stopped=false,last=''
 const clock=setInterval(()=>tick(Date.now()),500)
 async function sync(){
 try{
 const feed:Feed=await request('live',{op:'read',token})
 if(stopped)return
 if(feed.moves.join(' ')!==last){
 const b=new Chess()
 const parsed=feed.moves.map(m=>b.move(m))
 set(parsed);last=feed.moves.join(' ')
 }
 show(feed);fail('')
 }catch(e){if(stopped)return
 if((e as Error).message==='denied'){fail('Link expired or sharing stopped.');return}
 fail('Trying to reconnect…')}
 timer=window.setTimeout(sync,document.hidden?10000:2700)
 }
 sync()
 return()=>{stopped=true;clearTimeout(timer);clearInterval(clock)}
 },[token])
 const n=history.length,i=index===null?n:Math.min(index,n),move=history[i-1]
 useEffect(()=>{if(index===null&&scroller.current)scroller.current.scrollTop=scroller.current.scrollHeight},[n,index])
 const status=error||statusOf(room,now)
 function player(color:string){
 const data=room.info?.[color]
 const age=Math.max(0,now-room.updated)
 const seconds=data?.ms==null?null:Math.max(0,Math.ceil((data.ms-(data.running?age:0))/1000))
 return <div className="relayPlayer" id={(color==='white')!==flip?'bottom':'top'}><span>{color==='white'?'♙':'♟'}</span><strong>{data?.name||(color==='white'?'White':'Black')}</strong><small>{data?.rating}</small><b className={data?.running?'running':''}>{seconds==null||age>30000||index!==null?'—':Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')}</b></div>
 }
 return <div className="relayApp"><div className="relayNav"><a href="/"><img src="/knight.svg" width="32" alt=""/>Knightly</a><span>Live board</span><a href="/?tournament">Study ↗</a></div>
 <main className="relayGrid">
 <section>{player(flip?'white':'black')}<Board bottom={flip?'b':'w'} fen={move?.after||new Chess().fen()} last={move?.lan} coords dots={false} theme="meadow" pieces="marble"/>{player(flip?'black':'white')}</section>
 <section className="relayPanel">
 <div className="relayHeading"><Radio size={22}/><h2>{token?'Spectator view':'Broadcast setup'}</h2><button aria-label="Flip board" onClick={()=>rotate(!flip)}><ArrowLeftRight size={19}/></button></div>
 {token?<><output className={status.startsWith('Live')?'connected':''}>{status}</output>
 <div className="relayTurn"><b>{move?.san.endsWith('#')?'Checkmate':i%2?'Black to move':'White to move'}</b><small>{index===null?'Latest position':'Reviewing move '+Math.ceil(i/2)}</small></div>
 <div ref={scroller} className="relayHistory">{Array.from({length:Math.ceil(n/2)},(_,j)=><div key={j}><small>{j+1}.</small>{[j*2,j*2+1].map(k=>history[k]?<button aria-pressed={i===k+1} key={k} onClick={()=>seek(k+1===n?null:k+1)}>{history[k].san}</button>:null)}</div>)}
 {!n&&<p>The board updates automatically once the extension sends a legal move. Your spectator doesn’t need to install anything.</p>}</div>
 <div className="relayControls"><button aria-label="Previous move" disabled={!i} onClick={()=>seek(i-1)}><ChevronLeft/></button><button aria-label="Next move" disabled={i===n} onClick={()=>seek(i+1===n?null:i+1)}><ChevronRight/></button><button onClick={()=>seek(null)}><ChevronsRight/>Live</button></div>
 <small>Clocks are estimates. The official game clock takes priority.</small></>:<><LinkDesk/><a href="/?practice">Try a practice broadcast ↗</a></>}
 <div className="relayFoot"><ShieldCheck size={16}/> Spectators receive no engine suggestions.</div>
 </section></main></div>
}
