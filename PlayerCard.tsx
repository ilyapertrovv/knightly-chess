import {useState,type ReactNode} from 'react'
import {CalendarDays, ChevronRight, Trophy, Swords, Pencil, UserRound, BarChart3, Settings} from 'lucide-react'
import {Badge} from './Plans'
import {Flair} from './Flair'
import type {Account} from './Account'
import type {Prefs} from './players'
import {read,save,type Match,clockName} from './game'

const result=(m:Match)=>m.result==='1/2-1/2'?'Draw':m.result===(m.side==='w'?'1-0':'0-1')?'Win':'Loss'
const tabs=['Overview','Games','Edit profile','Account']
const icons=[BarChart3,Swords,Pencil,Settings]
export function PlayerCard({prefs,user,games,review,play,stats,account,tools,children}:{
 prefs:Prefs; user?:Account;games:Match[];review:(m:Match)=>void;play:()=>void;stats:()=>void;account:ReactNode;tools:ReactNode;children:ReactNode
}){
 const [section,select]=useState(user&&!user.profile?2:0)
 const [banner,choose]=useState(()=>read<string>('banner29','Aurora'))
 const [motion,setMotion]=useState(()=>read('bannerMotion',banner!=='Still'))
 const [bannerError,fail]=useState(false)
 const [filter,set]=useState('All')
 const [date,day]=useState('')
 const [query,search]=useState('')
 const details=prefs.details||{}
 const history=games.filter(m=>['1-0','0-1','1/2-1/2'].includes(m.result||'')).sort((a,b)=>b.id-a.id)
 const count=history.length
 const outcomes=['Win','Draw','Loss'].map(key=>history.filter(m=>result(m)===key).length)
 const calendar=Array.from({length:28},(_,i)=>{
   const d=new Date()
   d.setDate(d.getDate()-27+i)
   const label=d.toLocaleDateString()
   return {label,n:d.getDate(),total:history.filter(m=>new Date(m.id).toLocaleDateString()===label).length}
 })
 const rival=(m:Match)=>m.players[m.side==='w'?'b':'w']
 const subset=section===0?history.slice(0,3):history.filter(m=>(!date||new Date(m.id).toLocaleDateString()===date)&&(filter==='All'||filter===result(m))&&rival(m).toLowerCase().includes(query.trim().toLowerCase()))
 const go=(i:number)=>{select(i);day('');set('All');search('')}
 return <div className="playerHub">
 <div className="playerBanner" data-banner={banner} data-animate={motion&&!prefs.reduced&&banner!=='Still'}>
 {prefs.avatar?<img loading="lazy" decoding="async" width="40" height="40" alt="" src={prefs.avatar}/>:<span className="cardPortrait"><UserRound size={54}/></span>}
 <div><h2>{prefs.name||'Player'} {prefs.flair&&<Flair symbol={prefs.symbol}/>}<Badge tier={prefs.tier}/></h2>
 <span>{details.Username?'@'+details.Username:'Local player'} · {prefs.tier||'Free'}</span>
 {user?.profile&&<small>Joined {new Date(user.profile.joined).toLocaleDateString(undefined,{month:'long',year:'numeric'})}</small>}
 {details.Status&&<p>{details.Status}</p>}
 </div>
 {user?.elo!=null&&<div className="cardRating"><Trophy size={19}/><strong>{user.elo}</strong><small>{user.level} · Elo</small></div>}
 </div>
 <div className="bannerPicker" role="group" aria-label="Profile banner"><b>Banner</b>
 {['Aurora','Ember','Ocean','Gold','Still'].map(name=><button key={name} aria-pressed={name===banner} onClick={()=>{const ok=save('banner29',name);fail(!ok);if(ok)choose(name)}}>{name}</button>)}</div>
 <div className="bannerMode" role="group" aria-label="Banner style">
 {['Normal','Animated'].map((label,i)=><button key={label} aria-pressed={(motion&&banner!=='Still')===!!i} onClick={()=>{
   if(i && banner==='Still'){
     if(!save('banner29','Aurora')){fail(true);return}
     choose('Aurora')
   }
   const ok=save('bannerMotion',!!i);fail(!ok);if(ok)setMotion(!!i)
 }}>{label}</button>)}
 {motion&&banner!=='Still'&&<small className={prefs.reduced?'':'osMotionNote'}>Animation paused by reduced motion</small>}
 </div>
 {bannerError&&<small role="alert">Could not save your banner on this device.</small>}
 {!user&&account}
 {tools}
 <nav aria-label="Profile sections">{tabs.map((title,i)=>{const Icon=icons[i];return <button key={title} aria-pressed={section===i} onClick={()=>go(i)}><Icon size={16}/>{title}</button>})}<button onClick={stats}><Trophy size={16}/>Stats</button></nav>
 {section===0&&<div className="playerSummary">
 <section><h3>Game results</h3>
 <div className="playerNumbers">{[count,...outcomes].map((v,i)=><div key={i}><strong>{v}</strong><small>{['Games','Wins','Draws','Losses'][i]}</small></div>)}</div>
 <div className="resultTrack">{outcomes.map((v,i)=><i key={i} style={{flex:v}}/>)}</div>
 <small>{count?Math.round(100*outcomes[0]/count)+'% wins · Saved games against bots and players':'Your record starts with your first completed game.'}</small>
 </section>
 <section><h3><CalendarDays size={17}/> Last 28 days</h3>
 <div className="cardCalendar">{calendar.map(({label,n,total})=><button key={label} disabled={!total} title={label+' · '+total+' games'} aria-label={label+' · '+total+' games'} onClick={()=>{go(1);day(label)}} style={total?{background:'rgba(146,205,103,'+Math.min(.36+total*.13,1)+')',color:'#101916'}:{}}>{n}</button>)}</div>
 </section>
 </div>}
 {section===0&&details.About&&<p className="cardAbout">{details.About}</p>}
 {section<2&&<section className="cardMatches">
 <div className="row between"><h3>{section===0?'Recent games':'Game archive'}</h3>
 {section===0&&count>0&&<button className="link" onClick={()=>go(1)}>See all <ChevronRight size={15}/></button>}</div>
 {section===1&&<div className="cardFilters"><input type="search" aria-label="Find opponent" placeholder="Find opponent" value={query} onChange={e=>search(e.target.value)}/><select aria-label="Result" value={filter} onChange={e=>set(e.target.value)}>{['All','Win','Draw','Loss'].map(k=><option key={k}>{k}</option>)}</select>{date&&<button className="link" onClick={()=>day('')}>{date} ×</button>}</div>}
 {subset.map(m=><button className="cardMatch" key={m.id} onClick={()=>review(m)}><b className={result(m)}>{result(m)}</b><span>{rival(m)}<small>{m.side==='w'?'White':'Black'} · {clockName(m.config.time)} · {Math.ceil(m.moves.length/2)} moves</small></span><small>{new Date(m.id).toLocaleDateString()}</small><ChevronRight size={15}/></button>)}
 {!count?<button className="smallBtn" onClick={play}><Swords size={17}/> Play a game</button>:!subset.length&&<button className="link" onClick={()=>go(1)}>No matching games · Clear filters</button>}
 </section>}
 <div hidden={section!==2}>{children}</div>
 {section===3&&<div className="cardOptions">{user&&account}{user?.award&&<b>{user.award}</b>}{user?.coach&&<small>Coach · {user.coach}</small>}</div>}
 </div>
}
