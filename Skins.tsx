import {useLayoutEffect} from 'react'
import {Check} from 'lucide-react'
export const skins = {
 original:'Knightly original',ocean:'Ocean Depth',sakura:'Sakura',obsidian12:'Obsidian Pro',eclipse12:'Eclipse',wood:'Skeuomorphism',soft:'Neumorphism',glass:'Glassmorphism',clay:'Claymorphism',bold:'Brutalism',minimal:'Minimalism',max:'Maximalism',liquid:'Liquid Glass',bento:'Bento Grid',space:'Spatial UI'
}
export type Skin=keyof typeof skins
const knight=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44" fill="none">
<path fill="ACCENT" d="M4 22.5 14 10l-.4-7.2c3.2.5 5.1 1.8 7.1 4.5C33 7 41.3 17.4 39 33.8H13.2c.4-4.1 2.3-7.2 6.2-9.9 3.2-2.3 4.7-4.4 5.4-8-2.2 4.3-5.6 5.4-9.1 6l-5.2 5.8H6z"/>
<path fill="SHADE" d="M20.7 7.3C33 7 41.3 17.4 39 33.8h-9.4c2.7-12.3-1.7-21.2-8.9-26.5"/>
<path fill="#fff" d="m4 22.5 10-12.4-.4-7.3c2.2.3 4.6 1.7 5.6 3l-1.1 5.1L4 23.4z"/>
<path fill="#110f20" d="m13.4 16.9 5-3.6c-.1 3-2 4.1-5 3.6"/>
<path fill="ACCENT" d="M11.7 36H39l2 5H9.7z"/>
</svg>
`
function applyMark(){
 const color=getComputedStyle(document.body).getPropertyValue('--brand').trim()||'#b8dca3'
 const mark='data:image/svg+xml,'+encodeURIComponent(knight.replaceAll('ACCENT',color).replace('SHADE','#263634').replace('fill="#263634"','fill="#263634" opacity=".36"'))
 document.body.style.setProperty('--knight-mark','url("'+mark+'")')
 let icon=document.querySelector<HTMLLinkElement>('link[rel=icon]')
 if(!icon){icon=document.createElement('link');icon.rel='icon';document.head.append(icon)}
 icon.href=mark
 document.querySelector('meta[name="theme-color"]')?.setAttribute('content',color)
}
export function useSkin(skin:Skin='original',light=false){
 useLayoutEffect(()=>{
  const b=document.body,old=b.dataset.skin,wasLight=b.classList.contains('lightUI')
  if(skin!=='original' && Object.hasOwn(skins,skin))b.dataset.skin=skin
  else delete b.dataset.skin
  b.classList.toggle('lightUI',light&&skin==='original')
  applyMark()
  window.addEventListener('knightMark',applyMark)
  return ()=>{
    window.removeEventListener('knightMark',applyMark)
    if(old)b.dataset.skin=old
    else delete b.dataset.skin
    b.classList.toggle('lightUI',wasLight);applyMark()
  }
 },[skin,light])
}
export function SkinPicker({value='original',select}:{value?:Skin;select:(skin:Skin)=>void}){
 return <section className="skinPicker"><b>Website design</b>
 <p>Choose a design to match the board and logo. Save changes to keep it on this device.</p>
 <div>{(Object.keys(skins) as Skin[]).map(key=>
 <button key={key} data-skin={key} aria-pressed={value===key} onClick={()=>select(key)}>
 <span className="swatchUI" aria-hidden><i/><i/><i/><i/>{value===key&&<Check size={18}/>}</span>
 {skins[key]}</button>)}</div>
 </section>
}
export function QuickThemes({value='original',select}:{value?:Skin;select:(skin:Skin)=>void}){
 return <section className="quickThemes" aria-label="Quick themes">
  <div><b>Theme</b><span>{skins[value]}</span></div>
  <div className="quickColors">
   {(Object.keys(skins) as Skin[]).map(key=>
     <button key={key} type="button" data-skin={key} title={skins[key]}
      aria-label={'Apply '+skins[key]} aria-pressed={key===value} onClick={()=>select(key)}>
      <span aria-hidden="true">{key===value&&<Check size={15}/>}</span>
     </button>
   )}
  </div>
 </section>
}
