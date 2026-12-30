import type {Prefs} from './players'
import {skins,type Skin} from './Skins'
import './eclipse.css'

const isLight=(s:Skin)=>['minimal','clay','soft','bold','matcha'].includes(s)
export function Eclipse({prefs,update}:{prefs:Prefs;update:(p:Partial<Prefs>)=>void}){
 const current=prefs.skin||'original'
 const light=current==='original'?!!prefs.flags?.light:isLight(current)
 function switchMode(){
  const saved=light?prefs.darkSkin:prefs.lightSkin
  const skin=saved&&Object.hasOwn(skins,saved)&&isLight(saved)!==light?saved:'original'
  update({skin,flags:{...prefs.flags,light:!light},
   ...(light?{lightSkin:current}:{darkSkin:current}),
   theme:'meadow',lightSquare:undefined,darkSquare:undefined})
 }
 return <div className="modeRow">
  <b>Appearance</b>
  <button type="button" className="eclipse" role="switch" aria-label="Dark mode"
   aria-checked={!light} title={light?'Switch to dark mode':'Switch to light mode'}
   onClick={e=>{e.stopPropagation();switchMode()}}>
   <span className="modeTrack" aria-hidden="true">
    <span>Dark</span><span>Light</span>
   </span>
   <span className="lens" aria-hidden="true"><span className="orb"/><span className="rays"/></span>
  </button>
 </div>
}
