import {useEffect,useRef,useState} from 'react'
export const serviceAuth=typeof document!=='undefined'&&!!document.querySelector('meta[name="knightly-accounts"]')
export async function authRequest(path:string,body:object={}){
 const r=await fetch('/auth/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(10000)})
 const result=await r.json()
 if(!r.ok)throw Error(result.error||'Sign-in unavailable.')
 return result
}
type GoogleId={initialize:(config:{client_id:string,nonce:string,callback:(response:{credential:string})=>void})=>void,renderButton:(target:HTMLElement,options:object)=>void}
let loaded:Promise<GoogleId>|undefined
function google(){
 return loaded??=new Promise<GoogleId>((ok,fail)=>{
  const s=document.createElement('script')
  s.src='https://accounts.google.com/gsi/client'
  const timeout=setTimeout(()=>fail(Error('Google did not load. Check your connection.')),12000)
  s.onload=()=>{clearTimeout(timeout);ok((window as any).google.accounts.id)}
  s.onerror=()=>{clearTimeout(timeout);fail(Error('Google sign-in could not load.'))}
  document.head.append(s)
 }).catch(e=>{loaded=undefined;throw e})
}
export function GoogleAccount(){
 const [status,set]=useState(''),[attempt,retry]=useState(0)
 const target=useRef<HTMLDivElement>(null)
 useEffect(()=>{
   let active=true
   async function init(){
     const {clientId,nonce}=await authRequest('options')
     if(!clientId){if(active)set('Google sign-in is awaiting setup. You can play as a guest.');return}
     const g=await google()
     if(!active||!target.current)return
     g.initialize({client_id:clientId,nonce,callback:async({credential})=>{
       if(!active)return
       try{set('Signing in…');await authRequest('verify',{credential});location.replace('/')}
       catch{set('Sign-in expired or unavailable. Try again.')}
     }})
     target.current.replaceChildren()
     g.renderButton(target.current,{theme:'outline',size:'large',shape:'pill',text:'continue_with',width:245})
     set('')
   }
   init().catch(()=>{if(active)set('Unable to reach Google sign-in. Try again.')})
   return ()=>{active=false}
 },[attempt])
 return <div className="googleAccount"><div ref={target}/>{status&&<p role="status">{status}</p>}{status.includes('Try again')&&<button onClick={()=>{set('');retry(n=>n+1)}}>Retry</button>}</div>
}
