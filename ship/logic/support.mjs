import {randomUUID} from 'node:crypto'
const categories=['Gameplay','Account','Membership','Technical issue','Other']
const clean=v=>typeof v==='string'?v.trim():''
const summary=({messages,...t})=>({...t,count:messages.length})
export async function support({store,body,u,owner,reply,error,uuid}){
 const {op,id,target,version}=body
 const profile=await store.get('players/'+u.id,{type:'json'})
 if(!profile?.username||profile.ban>Date.now())return error('An active player account is required.',403)
 const prefix='support/'
 if(op==='list'){
   if(owner&&store.scan){
    const tickets=[]
    for(const row of store.scan(prefix))for(const t of JSON.parse(row.data)?.tickets||[])tickets.push(summary(t))
    return reply({tickets:tickets.sort((a,b)=>b.updated-a.updated)})
   }
   const keys=owner?(await store.list({prefix})).blobs.map(b=>b.key):[prefix+u.id]
   const tickets=[]
   for(let i=0;i<keys.length;i+=8){
     const batch=await Promise.all(keys.slice(i,i+8).map(key=>store.get(key,{type:'json'})))
     for(const data of batch)for(const t of data?.tickets||[])tickets.push(summary(t))
   }
   return reply({tickets:tickets.sort((a,b)=>b.updated-a.updated)})
 }
 if(target&&(!owner&&target!==u.id||typeof target!=='string'||!uuid.test(target)))return error('Private ticket.',403)
 const person=target||u.id,key=prefix+person
 const record=await store.getWithMetadata(key,{type:'json'})
 const tickets=structuredClone(record?.data?.tickets||[])
 const now=Date.now(),text=clean(body.message)
 if(text.length>1500)return error('Use up to 1,500 characters.')
 let t=tickets.find(x=>x.id===id)
 if(op==='create'){
   const title=clean(body.title)
   if(person!==u.id||!categories.includes(body.category)||title.length<4||title.length>90||text.length<5)return error('Add a subject and a description.')
   if(tickets.filter(x=>x.status!=='Resolved').length>=5)return error('You already have five active tickets. Follow up in an existing thread.')
   if(tickets.some(x=>now-x.created<15000))return error('Wait 15 seconds before opening another ticket.')
   t={id:randomUUID(),target:person,username:profile.username,title,category:body.category,created:now,status:'Open',messages:[],version:0}
   tickets.unshift(t)
 }else{
   if(!t)return error('Ticket not found.',404)
   if(op==='read')return reply({ticket:t})
   if(t.version!==version)return error('This conversation changed. Refresh to see the latest reply.',409)
 }
 if(op==='reply'||op==='create'){
   if(!text||t.messages.length>=40)return error('Enter a reply. Threads are limited to 40 messages.')
   if(!owner&&now-(t.messages.at(-1)?.time||0)<2000)return error('Please wait a moment before replying.')
   const staff=owner&&op!=='create'
   t.messages.push({staff,time:now,text})
   t.status=staff?'Answered':'Open'
 }else if(op==='resolve')t.status='Resolved'
 else if(op==='reopen')t.status='Open'
 else return error('Unknown ticket action.')
 if(tickets.filter(x=>x.status!=='Resolved').length>5)return error('Close another ticket first.')
 t.updated=now;t.version++
 const closed=tickets.filter(x=>x.status==='Resolved').sort((a,b)=>b.updated-a.updated).slice(0,12)
 const saved=await store.setJSON(key,{tickets:tickets.filter(x=>x.status!=='Resolved'||closed.includes(x))},record?{onlyIfMatch:record.etag}:{onlyIfNew:true})
 if(!saved.modified)return error('Another reply arrived. Refresh before trying again.',409)
 return reply({ticket:t})
}
