import {randomUUID} from 'node:crypto'
import {room} from './game.mjs'
const opts={type:'json'}
export async function social({store,body,u,reply,error,uuid}){
 const {op,target}=body,id=u.id,now=Date.now()
 const me=await store.get('players/'+id,opts)
 if(!me?.username||me.ban>now)return error('Active player account required.',403)
 const key='club/friendships'
 const record=await store.getWithMetadata(key,opts)
 let links=structuredClone(record?.data||[])
 const mine=()=>links.filter(l=>l.a===id||l.b===id)
 const other=l=>l.a===id?l.b:l.a
 if(op==='list'){
  const rows=[]
  const connected=mine()
  for(let i=0;i<connected.length;i+=8)await Promise.all(connected.slice(i,i+8).map(async l=>{
   if(l.block&&l.block!==id)return
   const peer=other(l)
   const p=await store.get('players/'+peer,opts)
   if(!p||p.ban>now)return
   const row={id:peer,name:p.username,status:l.block?'Blocked':l.accepted?'Friends':l.a===id?'Sent':'Requests'}
   if(l.accepted){
    const thread=await store.get('messages/'+l.accepted,opts)
    const last=thread?.items.at(-1)
    if(last){row.preview=last.text.slice(0,80);row.time=last.at;row.unread=last.by!==id&&last.at>(thread.read?.[id]||0)}
    if(l.code&&l.until>now&&l.sender!==id){
      const game=await store.get('rooms/'+l.code,opts)
      if(game&&!game.result&&!game.members.b)row.invite=l.code
    }
   }
   rows.push(row)
  }))
  return reply({rows})
 }
 if(typeof target!=='string'||!uuid.test(target)||target===id)return error('Enter another player’s friend code.')
 const link=mine().find(l=>other(l)===target)
 const player=await store.get('players/'+target,opts)
 if(!player?.username||player.ban>now||(link?.block&&link.block!==id))return error('Player unavailable.',403)
 const activity={request:'friends',send:'chat',challenge:'invite'}[op]
 if(activity&&(me.access?.[activity+'.send']===false||player.access?.[activity+'.receive']===false))return error('This feature is unavailable between these accounts.',403)
 if(op==='challenge'&&(player.access?.Play===false||player.access?.['mode.online']===false||player.access?.['online.join']===false))return error('This player cannot join an invitation.',403)
 let code
 if(op==='request'&&!link){
  if(mine().length>=100||mine().filter(l=>l.a===id&&!l.accepted&&!l.block).length>=10)return error('Friend request limit reached.')
  links.push({a:id,b:target})
 }else if(op==='remove'&&link&&!link.block)links=links.filter(l=>l!==link)
 else if(op==='block'&&link){delete link.accepted;delete link.code;link.block=id}
 else if(op==='unblock'&&link?.block===id)links=links.filter(l=>l!==link)
 else if(op==='accept'&&link?.b===id&&!link.block&&!link.accepted)link.accepted=randomUUID()
 else if(link?.accepted&&['send','chat'].includes(op)){
  const path='messages/'+link.accepted
  const old=await store.getWithMetadata(path,opts)
  const thread=structuredClone(old?.data||{items:[],read:{}})
  if(op==='send'){
   const text=typeof body.text==='string'?body.text.trim():''
   if(!text||text.length>800)return error('Use 1–800 characters.')
   if(thread.items.some(m=>m.by===id&&now-m.at<1000))return error('Please wait a moment.')
   thread.items.push({by:id,text,at:now})
   thread.items=thread.items.slice(-100)
  }
  if(op==='send'||(thread.items.at(-1)?.at||0)>(thread.read[id]||0)){
   thread.read[id]=now
   if(!(await store.setJSON(path,thread,old?{onlyIfMatch:old.etag}:{onlyIfNew:true})).modified)return error('Conversation updated. Try again.',409)
  }
  return reply({items:thread.items})
 }else if(link?.accepted&&op==='challenge'){
  if(link.until>now&&link.sender===id){
   const existing=await store.get('rooms/'+link.code,opts)
   if(existing&&!existing.result&&!existing.members.b)return reply({code:link.code})
  }
  const game=await room(store,id,{action:'create',time:6},r=>r,error,now)
  if(!game?.code)return game
  code=game.code
  Object.assign(link,{code,sender:id,until:now+900000})
 }else if(link?.accepted&&op==='dismiss'){delete link.code}
 else return error('This action is unavailable.',403)
 if(!(await store.setJSON(key,links,record?{onlyIfMatch:record.etag}:{onlyIfNew:true})).modified)return error('List updated. Refresh to try again.',409)
 return reply({ok:true,code})
}
