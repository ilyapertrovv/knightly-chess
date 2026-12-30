import {useState,useEffect,useRef} from 'react'
import {Send,UserPlus,Mail,Copy,Swords,RefreshCw,ArrowLeft,MoreHorizontal} from 'lucide-react'
import {cloud,type Account} from './Account'
type Row={id:string;name:string;status:string;time?:number;preview?:string;unread?:boolean;invite?:string}
type Message={by:string;text:string;at:number}
export function Social({user,initial,start,busyGame}:{user:Account;initial:string;start:(code:string,join:boolean)=>void;busyGame:boolean}){
 const [tab,select]=useState(initial),[rows,populate]=useState<Row[]>([]),[peer,chat]=useState<Row>(),[messages,show]=useState<Message[]>([])
 const [query,search]=useState(''),[code,edit]=useState(''),[text,type]=useState(''),[notice,tell]=useState(''),[busy,wait]=useState(false),[more,expand]=useState(''),[adding,add]=useState(false)
 const stream=useRef<HTMLDivElement>(null),serial=useRef(0)
 const call=(op:string,target?:string)=>cloud(user.subject,'social',{op,target,...(op==='send'?{text}:{})})
 function change(next:string){serial.current++;select(next);search('');chat(undefined);show([]);type('');tell('');expand('');add(false);wait(false)}
 const reads=useRef<AbortController|null>(null)
 async function refresh(){
  reads.current?.abort()
  const request=reads.current=new AbortController()
  const n=++serial.current
  try{
   if(peer){const r=await cloud(user.subject,'social',{op:'chat',target:peer.id},request.signal);if(serial.current===n)show(r.items)}
   else{const r=await cloud(user.subject,'social',{op:'list'},request.signal);if(serial.current===n)populate(r.rows)}
  }catch(e){if(!request.signal.aborted&&serial.current===n)tell((e as Error).message)}
 }
 useEffect(()=>{void refresh();const t=setInterval(()=>{if(!document.hidden&&!busy)void refresh()},peer?4500:30000);return()=>{reads.current?.abort();clearInterval(t)}},[peer,tab,busy])
 useEffect(()=>{if(stream.current)stream.current.scrollTop=stream.current.scrollHeight},[messages.at(-1)?.at])
 async function act(op:string,id:string){
  if(op==='remove'&&!confirm('Remove this connection or request?'))return
  if(op==='block'&&!confirm('Block this player and end the conversation?'))return
  if((op==='challenge'||op==='join')&&busyGame){tell('Finish or leave your current game first.');return}
  wait(true);tell('');expand('')
  try{
   if(op==='join'){const invite=rows.find(r=>r.id===id)?.invite;if(invite)start(invite,true);return}
   const r=await call(op,id)
   if(op==='challenge'){start(r.code,false);return}
   if(op==='send'){show(r.items);type('')}
   else if(op==='request'){edit('');change('Requests');tell('Friend request sent.')}
   else if(op==='accept')change('Friends')
   else if(peer)change('Messages')
  }catch(e){tell((e as Error).message)}finally{wait(false)}
 }
 const visible=rows.filter(r=>(tab==='Friends'?r.status==='Friends':tab==='Requests'?r.status!=='Friends'||r.invite:r.status==='Friends'&&(tab==='Chat'||r.preview))&&r.name.toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>tab==='Messages'?(b.time||0)-(a.time||0):a.name.localeCompare(b.name))
 function message(r:Row){change('Chat');chat(r)}
 return <section className="socialBox">
 <nav>{['Friends','Requests','Messages','Chat'].map(v=><button disabled={busy} key={v} aria-pressed={tab===v} onClick={()=>change(v)}>{v}{v==='Requests'&&rows.some(x=>x.status==='Requests'||x.invite)&&' •'}{v==='Messages'&&rows.some(x=>x.unread)&&' •'}</button>)}</nav>
 {notice&&<small role="status">{notice}</small>}
 {peer?<><div className="row between"><button className="link" onClick={()=>change('Messages')}><ArrowLeft size={16}/>{peer.name}</button><button className="smallBtn" disabled={busy} onClick={()=>act('block',peer.id)}>Block</button></div>
 <div className="messageStream" ref={stream}>{messages.map(m=><div key={m.at+'-'+m.by} className={m.by===user.subject?'myText':''}>{m.text}<small>{new Date(m.at).toLocaleString()}</small></div>)}</div>
 <form onSubmit={e=>{e.preventDefault();void act('send',peer.id)}}><input autoFocus maxLength={800} placeholder="Write a message" value={text} onChange={e=>type(e.target.value)}/><button disabled={busy||!text.trim()} aria-label="Send message" className="primary"><Send size={17}/></button></form>
 <small>Friends only · Latest 100 messages. Keep personal details private.</small>
 </>:<>
 <div className="row"><input type="search" placeholder={'Search '+tab.toLowerCase()} value={query} onChange={e=>search(e.target.value)}/><button className="icon" disabled={busy} aria-label="Refresh list" onClick={refresh}><RefreshCw size={17}/></button></div>
 {tab==='Friends'&&<><button className="link" onClick={()=>add(!adding)}><UserPlus size={17}/> Add friend</button>
 {adding&&<><small style={{overflowWrap:'anywhere'}}>My friend code · {user.subject}</small><button className="smallBtn" onClick={()=>navigator.clipboard.writeText(user.subject).then(()=>tell('Friend code copied.'),()=>prompt('Your friend code',user.subject))}><Copy size={15}/> Copy my friend code</button>
 <form onSubmit={e=>{e.preventDefault();void act('request',code.trim())}}><input placeholder="Paste friend code" value={code} onChange={e=>edit(e.target.value)} required/><button disabled={busy} className="primary">Send</button></form></>}</>}
 <div className="friendsList">
 {visible.map(r=><div key={r.id} className="friendRow">
 <span>{r.name[0]?.toUpperCase()}</span>
 <button disabled={r.status!=='Friends'} onClick={()=>message(r)}><strong>{r.name} {r.unread?'•':''}</strong><small>{tab==='Messages'?r.preview:r.invite?'10 min · Challenge':r.status==='Friends'?'#'+r.id.slice(0,8):r.status}</small></button>
 {tab==='Messages'&&r.time?<small>{new Date(r.time).toLocaleDateString()}</small>:<>
 {r.status==='Friends'&&(r.invite?<><button disabled={busy} className="smallBtn" onClick={()=>act('join',r.id)}>Join</button><button disabled={busy} onClick={()=>act('dismiss',r.id)}>Decline</button></>:<button disabled={busy} title="Challenge · 10 min" aria-label={'Challenge '+r.name} className="icon" onClick={()=>act('challenge',r.id)}><Swords size={18}/></button>)}
 {r.status==='Requests'&&<button className="smallBtn" disabled={busy} onClick={()=>act('accept',r.id)}>Accept</button>}
 {r.status==='Blocked'?<button disabled={busy} onClick={()=>act('unblock',r.id)}>Unblock</button>:<button className="icon" aria-label={'Options for '+r.name} onClick={()=>expand(more===r.id?'':r.id)}><MoreHorizontal size={16}/></button>}
 {more===r.id&&<div><button disabled={busy} onClick={()=>act('remove',r.id)}>{r.status==='Requests'?'Decline':r.status==='Sent'?'Cancel request':'Remove friend'}</button><button disabled={busy} onClick={()=>act('block',r.id)}>Block</button></div>}
 </>}
 </div>)}
 {!visible.length&&<p>{query?'No matches.':tab==='Requests'?'No pending requests.':tab==='Messages'?'No conversations yet. Choose a friend to start one.':tab==='Chat'?'Add a friend to start chatting.':'Add a friend using their Knightly friend code.'}</p>}
 </div>
 {tab==='Messages'&&<button className="link" onClick={()=>change('Chat')}><Mail size={15}/> New message</button>}
 </>}
 </section>
}
