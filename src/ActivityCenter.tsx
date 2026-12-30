import {useEffect,useState} from 'react'
import {read,save} from './game'
import {version} from './install'

export const homeActions=['Play Online','Play Bots','Coach Mode','Pass & Play'] as const
export function orderedHome(input?:string[]){
 const values=Array.isArray(input)?input.map(x=>x==='Play Coach'?'Coach Mode':x):[]
 return [...homeActions].sort((a,b)=>(values.includes(a)?values.indexOf(a):99)-(values.includes(b)?values.indexOf(b):99))
}
export function HomeOrder({value,update}:{value?:string[],update:(names:string[])=>void}){
 const order=orderedHome(value)
 function move(i:number,by:number){const next=order.slice();next.splice(i+by,0,...next.splice(i,1));update(next)}
 return <section className="homeEditor"><strong>Arrange play cards</strong>
 {order.map((label,i)=><div key={label}><span>{i+1}. {label}</span>
 <button className="smallBtn" disabled={!i} aria-label={'Move '+label+' up'} onClick={()=>move(i,-1)}>↑</button>
 <button className="smallBtn" disabled={i===order.length-1} aria-label={'Move '+label+' down'} onClick={()=>move(i,1)}>↓</button></div>)}
 <button className="smallBtn" onClick={()=>update([...homeActions])}>Reset order</button></section>
}

type Notice={text:string;time:number;seen:boolean;id:string}
export function useUpdates(toast:string,game?:number){
 const [items,set]=useState<Notice[]>(()=>read('updates',[]))
 useEffect(()=>{
  const now=Date.now()
  const previous=read<Notice[]>('updates',[])
  const additions:Notice[]=[]
  function add(id:string,text:string){
   if(!previous.some(n=>n.id===id))additions.push({id,text,time:now,seen:false})
  }
  if(!read('announced-'+version,false)){
    add(version,'Knightly '+version+' · New designs, Soft Staunton pieces and practice reports are ready.')
    save('announced-'+version,true)
  }
  if(game&&read('last-notified-match',0)!==game){
   add('game-'+game,'Your latest game is ready to review.')
   save('last-notified-match',game)
  }
  if(toast&&!(previous[0]?.text===toast&&now-previous[0].time<60000))add(String(now),String(toast).slice(0,200))
  if(additions.length){
    const list=[...additions,...previous].slice(0,30)
    set(list);save('updates',list)
  }
 },[toast,game])
 function change(rows:Notice[]){save('updates',rows);set(rows)}
 return {items,unread:items.some(x=>!x.seen),change}
}
export function Updates({state}:{state:ReturnType<typeof useUpdates>}){
 return <section className="updateList">
 <div className="row between"><b>Notification inbox</b>
 {state.unread&&<button className="smallBtn" onClick={()=>state.change(state.items.map(i=>({...i,seen:true})))}>Mark all read</button>}</div>
 {!state.items.length&&<p>No new updates.</p>}
 {state.items.map(n=><div className="updateItem" key={n.id}><span>{!n.seen&&<strong>New · </strong>}{n.text}<small>{new Date(n.time).toLocaleString()}</small></span>
 <button aria-label="Dismiss update" onClick={()=>state.change(state.items.filter(item=>item.id!==n.id))}>×</button></div>)}
 </section>
}
