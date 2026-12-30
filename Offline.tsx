import {useEffect,useRef,useState} from 'react'
const files=['/sf19-lite.bin','/model.bin','/ort.bin',...Array.from({length:12},(_,i)=>'/sf19-full-'+i+'.bin')]
const bucket='knightly-static-2.7.0'
export function Offline(){
 const [status,set]=useState(''),[busy,wait]=useState(false)
 const cancel=useRef<AbortController|null>(null)
 const available='caches' in window&&'serviceWorker' in navigator
 useEffect(()=>{
   if(available)caches.open(bucket).then(c=>c.keys()).then(keys=>{if(files.every(path=>keys.some(k=>new URL(k.url).pathname===path)))set('Saved for offline play')}).catch(()=>{})
   return ()=>cancel.current?.abort()
 },[])
 async function download(){
  const controller=cancel.current=new AbortController()
  wait(true)
  try{
    const cache=await caches.open(bucket)
    if(!await navigator.serviceWorker.getRegistration())throw Error()
    for(const [i,path] of files.entries()){
     controller.signal.throwIfAborted()
     set('Saving engines · '+(i+1)+' / '+files.length)
     if(await cache.match(path))continue
     const r=await fetch(path,{signal:controller.signal,credentials:'omit'})
     if(r.status!==200||!r.headers.get('content-type')?.includes('octet-stream'))throw Error()
     await cache.put(path,r)
    }
    set('Saved for offline play')
  }catch{set(controller.signal.aborted?'Paused · Resume when ready':'Check your connection and free storage, then retry.')}
  finally{wait(false)}
 }
 return <section aria-label="Offline play"><h4>Offline play</h4><p>Open Knightly once online. Save the engines for offline bot games and analysis on this device (about 135 MB). Online matches and account sync need a connection.</p>
 {available?<button type="button" onClick={()=>busy?cancel.current?.abort():download()}>{busy?'Pause download':status.startsWith('Saved')?'Check downloads':'Save engines'}</button>:<p>This browser needs secure offline storage to save engines.</p>} <small role="status">{status}</small></section>
}
