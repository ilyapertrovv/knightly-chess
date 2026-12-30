export const version = '2.8.17'
let promptEvent:
  (Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }) | undefined
export function setupInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    promptEvent = e as typeof promptEvent
  })
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(() => {})
  let seen = false
  const check = async () => {
    if (document.hidden || seen) return
    try {
      if (await hasUpdate()) {
        seen = true
        window.dispatchEvent(
          new CustomEvent('knightNotice', { detail: 'Knightly update available · Reload after your game' }),
        )
      }
    } catch {}
  }
  void check()
  window.setInterval(check, 600000)
  document.addEventListener('visibilitychange', check)
}
export async function installApp() {
  if (matchMedia('(display-mode: standalone)').matches) return 'Already running as an app.'
  if (!promptEvent) return 'Open the browser menu and choose Install or Add to Home Screen if available.'
  const event = promptEvent
  promptEvent = undefined
  await event.prompt()
  return (await event.userChoice).outcome === 'accepted'
    ? 'Installation requested.'
    : 'Installation canceled.'
}

export async function refreshWorker(){
  if(!('serviceWorker' in navigator)||!navigator.onLine)return
  const deadline=AbortSignal.timeout(12000)
  await Promise.race([
    new Promise<never>((_,reject)=>deadline.addEventListener('abort',()=>reject(deadline.reason),{once:true})),
    (async()=>{
      const reg=await navigator.serviceWorker.getRegistration()
      if(!reg)return
      await reg.update()
      const worker=reg.installing||reg.waiting
      if(!worker)return
      await new Promise<void>((resolve,reject)=>{
        const changed=()=>{
          if(worker.state==='activated')resolve()
          if(worker.state==='redundant')reject(Error('Update interrupted'))
        }
        worker.addEventListener('statechange',changed,{signal:deadline})
        changed()
      })
    })()
  ])
}
async function hasUpdate(){
  const res=await fetch('/version.json',{cache:'no-store',signal:AbortSignal.timeout(7000)})
  if(!res.ok)throw Error()
  const remote=(await res.json()).version
  if(typeof remote!=='string'||!/^\d+\.\d+\.\d+$/.test(remote))throw Error()
  if(remote===version)return false
  await refreshWorker()
  return true
}
export async function checkRelease(){
  try{return await hasUpdate()?'Update available. Finish your game before reloading.':'Knightly '+version+' is up to date.'}
  catch{return 'Could not check for updates. Check your connection and try again.'}
}
