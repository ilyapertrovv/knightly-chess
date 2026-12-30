import {useState,useEffect} from 'react'
import {ArrowLeft,Plus,RefreshCw,Send,Inbox,ChevronRight} from 'lucide-react'
import {cloud,type Account} from './Account'
type Ticket={id:string;target:string;title:string;username:string;category:string;status:string;updated:number;version:number;messages:{staff:boolean;text:string;time:number}[]}
const stamp=(time:number)=>new Date(time).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
export function Tickets({user,back}:{user:Account;back:()=>void}){
 const [list,load]=useState<Ticket[]>([]),[ticket,view]=useState<Ticket>(),[writing,write]=useState(false)
 const [filter,choose]=useState('All'),[query,search]=useState(''),[busy,wait]=useState(false),[error,fail]=useState('')
 const [text,edit]=useState(''),[title,name]=useState(''),[category,set]=useState('Gameplay')
 async function act(op:string,item=ticket){
  wait(true);fail('')
  try{
   const r=await cloud(user.subject,'support',{op,target:item?.target,id:item?.id,version:item?.version,...(op==='create'?{title,category,message:text}:op==='reply'?{message:text}:{})})
   if(op==='list'){load(r.tickets);view(undefined)}
   else{view(r.ticket);if(op==='create'||op==='reply'){edit('');name('');write(false)}}
  }catch(e){fail((e as Error).message)}finally{wait(false)}
 }
 useEffect(()=>{void act('list')},[])
 const matches=list.filter(t=>(filter==='All'||filter===t.status)&&[t.title,t.category,t.username,t.id].join(' ').toLowerCase().includes(query.toLowerCase().trim()))
 const resolved=ticket?.status==='Resolved'
 return <section className="tickets">
 <div className="row between">
 <button disabled={busy} className="link" onClick={()=>{if(ticket||writing){write(false);edit('');name('');void act('list')}else back()}}><ArrowLeft size={16}/>{ticket||writing?'All tickets':user.owner?'Administrator':'Profile'}</button>
 {!writing&&<button className="smallBtn" disabled={busy} onClick={()=>act(ticket?'read':'list')}><RefreshCw size={15}/> Refresh</button>}
 </div>
 {error&&<p role="alert">{error}</p>}
 {!ticket&&!writing?<><div className="ticketHead"><Inbox/><div><h3>{user.owner?'Support inbox':'My tickets'}</h3><small>{list.filter(t=>t.status==='Open').length} open · {list.filter(t=>t.status==='Answered').length} answered</small></div>
 <button className="primary" disabled={busy} onClick={()=>{fail('');write(true)}}><Plus size={16}/> New ticket</button></div>
 <div className="cardFilters"><input type="search" placeholder={user.owner?'Find player, subject or ticket':'Find a ticket'} aria-label="Search tickets" value={query} onChange={e=>search(e.target.value)}/><select aria-label="Ticket status" value={filter} onChange={e=>choose(e.target.value)}>{['All','Open','Answered','Resolved'].map(v=><option key={v}>{v}</option>)}</select></div>
 {!matches.length&&!error&&<p>{busy?'Loading tickets…':list.length?'No matching tickets.':user.owner?'Your inbox is clear.':'Need help? Open a ticket and check back here for replies.'}</p>}
 {matches.map(t=><button className="ticketRow" key={t.id} disabled={busy} onClick={()=>act('read',t)}><span><b>{t.title}</b><small>#{t.id.slice(0,8)} · {t.username} · {t.category} · {stamp(t.updated)}</small></span><em className={t.status}>{t.status}</em><ChevronRight size={16}/></button>)}
 <small>Private to the player and administrator. The latest 12 resolved tickets per player are kept.</small>
 </>:<form onSubmit={e=>{e.preventDefault();void act(ticket?'reply':'create')}}>
 {ticket?<><div className="ticketHead"><div><h3>{ticket.title}</h3><small>#{ticket.id.slice(0,8)} · {ticket.username} · {ticket.category}</small></div><em className={ticket.status}>{ticket.status}</em></div>
 {ticket.messages.map((m,i)=><article className={m.staff?'staff':''} key={i}><strong>{m.staff?'Knightly · Administrator':ticket.username}</strong> <small>{stamp(m.time)}</small><p>{m.text}</p></article>)}
 <button type="button" className="smallBtn" disabled={busy} onClick={()=>act(resolved?'reopen':'resolve')}>{resolved?'Reopen ticket':'Mark resolved'}</button>
 </>:<><label>Category<select value={category} onChange={e=>set(e.target.value)}>{['Gameplay','Account','Membership','Technical issue','Other'].map(v=><option key={v}>{v}</option>)}</select></label>
 <label>Subject<input required minLength={4} maxLength={90} value={title} onChange={e=>name(e.target.value)} placeholder="What went wrong?"/></label></>}
 {!resolved&&<><label>{ticket?'Reply':'Description'}<textarea required minLength={ticket?1:5} maxLength={1500} value={text} onChange={e=>edit(e.target.value)} placeholder={ticket?'Write a reply…':'What did you expect, and what happened instead?'}/></label>
 <small>Keep passwords, sign-in codes and personal details out of tickets. · {text.length}/1500</small>
 <button className="primary" disabled={busy||!text.trim()}><Send size={16}/>{busy?'Sending…':ticket?'Send reply':'Submit ticket'}</button></>}
 </form>}
 </section>
}
