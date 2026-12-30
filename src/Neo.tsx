import type {Color,PieceSymbol} from 'chess.js'
import {memo} from 'react'
function NeoPiece({color,type}:{color:Color;type:PieceSymbol}){
 const w=color==='w',f=w?'#f9f9f9':'#52504d',s=w?'#dad9d7':'#3d3b39',e=w?'#312e2b':'#262421',line=w?'#716d66':'#cbc9c6'
 const shade=(d:string)=><path d={d} fill={s} stroke="none"/>
 const detail=(d:string)=><path d={d} stroke={line} fill="none" strokeWidth="1.45"/>
 const base=<><path d="M12 55Q12 47 18 45H46Q52 47 52 55Z"/><path d="M9 60V57Q9 53 14 53H50Q55 53 55 57V60Z"/>{shade('M43 46H46Q50 48 51 52H47ZM10 58H50V54Q54 54 54 59H10Z')}</>
 return <svg aria-hidden="true" className="piece neo" viewBox="0 0 64 64" fill={f} stroke={e} strokeWidth={2.15} strokeLinejoin="round" strokeLinecap="round">
 {type==='p'&&<>
 <path d="M14 51Q26 42 26 33C13 25 19 9 32 9S51 25 38 33Q38 42 50 51Z"/>
 {shade('M36 11Q45 15 43 24Q41 31 33 32Q40 27 39 20Q39 14 36 11M33 36H37Q38 42 46 49H39Z')}
 <rect x="18" y="30" width="28" height="6" rx="3"/><path d="M11 56Q11 47 18 47H46Q53 47 53 56Z"/>
 <path d="M8 60V57Q8 54 12 54H52Q56 54 56 57V60Z"/>{shade('M44 48Q50 48 52 53H47ZM10 58H51L52 55Q55 56 55 59H10Z')}
 </>}
 {type==='r'&&<>
 <path d="M10 6H19V13H27V6H37V13H45V6H54V21L47 27V40L52 47H12L17 40V27L10 21Z"/>
 {shade('M49 7H53V20L46 26V41L49 45H42V26L49 20ZM11 19H53V21H11Z')}
 <path d="M11 21H53M17 27H47M17 40H47" fill="none"/>{base}</>}
 {type==='b'&&<>
 <path d="M22 45Q29 39 21 33C10 25 23 16 31 10Q40 15 43 21L41 23L30 16Q27 16 28 19L44 28Q43 32 38 34Q35 39 42 45Z"/>
 {shade('M33 13L40 20L39 21L33 17ZM39 27Q39 31 34 34L34 42H38Q34 36 40 28Z')}
 <circle cx="32" cy="6" r="4"/><path d="M22 34Q32 36 42 34L45 39Q32 42 19 39Z"/>
 <path d="M20 42Q32 45 44 42L48 48Q32 52 16 48Z"/>
 <path d="M32 47C24 55 13 47 5 55L9 61C19 54 26 64 32 58C38 64 45 54 55 61L59 55C51 47 40 55 32 47Z"/>
 {shade('M9 58Q18 54 24 57Q29 58 32 55Q36 58 43 57Q51 55 55 58L54 59Q49 57 40 59Q35 61 32 57Q28 61 23 59Q16 57 10 59Z')}</>}
 {type==='q'&&<>
 <path d="M17 46L7 18L23 31L18 10L29 28L32 6L35 28L46 10L41 31L57 18L47 46Z"/>
 {shade('M55 22L46 45H40ZM44 14L40 32L37 33Z')}
 {[[7,18],[18,10],[32,6],[46,10],[57,18]].map(([cx,cy])=><circle key={cx} cx={cx} cy={cy} r="4"/>)}
 <path d="M16 42Q32 35 48 42V49H16Z"/>{base}</>}
 {type==='k'&&<>
 <path d="M28 23V14H22V7H28V2H36V7H42V14H36V23Z"/>
 <path d="M18 45C-7 25 12 10 29 22Q32 24 35 22C52 10 71 25 46 45Z"/>
 {shade('M48 19C65 22 52 39 45 43H40Q57 29 48 19Z')}
 <path d="M32 25V36M16 43Q32 34 48 43L47 48H17Z"/>{base}</>}
 {type==='n'&&<>
 <path d="M11 51C13 41 28 39 30 26L23 31L17 39Q14 42 9 38L4 33L6 29L17 15L16 3L26 9C43 5 57 19 56 50Z"/>
 {shade('M29 10C50 8 56 28 55 48H44C48 29 41 17 29 10M14 47Q33 35 32 26L33 24Q36 39 22 48Z')}
 <path d="M9 35L11 33M19 20L23 18M24 31L31 25M14 39L17 35" fill="none"/>
 {detail('M34 12L32 15M39 14L36 18M43 17L40 21M47 21L43 24M50 25L46 28M52 30L48 32M53 35L49 36M54 40L50 41M54 45L50 45')}
 <path d="M9 60V54Q9 48 15 48H51Q57 48 57 54V60Z"/>{shade('M11 57H51V49Q56 50 56 55V59H11Z')}</>}
 </svg>
}
export const Neo=memo(NeoPiece)
