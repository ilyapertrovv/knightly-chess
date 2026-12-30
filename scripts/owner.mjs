import {readFileSync,writeFileSync} from 'node:fs'
import {transform} from 'esbuild'
const entries=['Administrator','Follow','PrivateComparison']
const body=entries.map(name=>readFileSync('src/'+name+'.tsx','utf8').replace(/^import .*$/gm,'').replace('export function','function')).join('\n')
const src='export function init({React,ShieldCheck,Search,Radio,RefreshCw,ArrowLeft,Check,cloud,parseGame,Chess,LockKeyhole,botPicks,positionFor,defaults,read,save,explain}){const {useState,useEffect,useRef}=React;const rights='+readFileSync('src/permissions.json','utf8')+';'+body+'\nreturn {Administrator,Follow,PrivateComparison}}'
const {code}=await transform(src,{loader:'tsx',jsx:'transform',format:'esm',minify:true,define:{__LIGHT__:'false'}})
writeFileSync('ship/logic/private.mjs','export default '+JSON.stringify(code)+'\n')
