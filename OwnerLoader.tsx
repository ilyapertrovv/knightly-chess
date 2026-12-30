import * as React from 'react'
import {ShieldCheck,Search,Radio,RefreshCw,ArrowLeft,Check,LockKeyhole} from 'lucide-react'
import {Chess} from 'chess.js'
import {cloud} from './Account'
import {botPicks,positionFor} from './ArenaPicks'
import {defaults,read,save,parseGame} from './game'
import {explain} from './explain'
export type Tools=typeof import('./Administrator') & typeof import('./Follow') & typeof import('./PrivateComparison')
export async function getTools():Promise<Tools>{
 const url='/.netlify/functions/knightly?tools='+Date.now()
 const module=await import(url)
 return module.init({React,ShieldCheck,Search,Radio,RefreshCw,ArrowLeft,Check,LockKeyhole,cloud,parseGame,Chess,botPicks,positionFor,defaults,read,save,explain})
}
