import {memo} from 'react'
import type {Color,PieceSymbol} from 'chess.js'

// Dimensions follow the supplied rounded set on a 69-unit square.
export const Soft=memo(function Soft({color,type}:{color:Color,type:PieceSymbol}){
 const white=color==='w',edge=white?'#403e40':'#242124',fill=white?'#fffefd':'#5f5b5b'
 const shadow=(d:string)=><path d={d} fill={white?'#e4e2e0':'#494646'} stroke="none"/>
 return <svg className="piece soft" viewBox="0 0 69 69" aria-hidden="true" fill={fill} stroke={edge} strokeWidth="1.85" strokeLinejoin="round" strokeLinecap="round">
 {type==='p'?<>
  <path d="M17 61C17 48 28 53 30 39L26 39Q23 36 26 35L30 32C21 27 26 16 34.5 16C43 16 48 27 39 32L43 35Q46 36 43 39H39C41 53 52 48 52 61Z"/>
  {shadow('M35 17C43 18 46 28 37 31L34 30Q42 27 35 17M30 38H40L38 40Q39 46 46 51Q51 54 51 60H48Q48 55 42 52Q35 48 35 41L30 39Z')}
  <path d="M29 39H34M39 39H37" fill="none" strokeWidth="1.1"/>
 </>:<>
 {type==='r'&&<>
  <path d="M19 53L22 27Q19 26 19 23L18 14Q21 12 25 13L26 19H29L30 12Q34 11 39 12L40 19H43L44 13Q48 12 51 14L50 23Q50 26 47 27L50 53Z"/>
  {shadow('M23 29Q34 26 46 28L49 52H43Q43 30 23 29M47 14L50 14L49 24L46 26Z')}
  <path d="M22 28Q34 26 47 28" fill="none"/>
 </>}
 {type==='n'&&<>
  <path d="M17 53Q17 47 29 36L24 37Q20 44 12 38Q9 36 12 33L18 23Q19 17 24 14L26 8Q27 6 32 12C51 15 58 27 51 53Z"/>
  {shadow('M31 13C51 15 57 31 50 52L39 50C51 32 47 19 31 13M18 50L29 35L36 29Q36 39 18 50M13 35Q16 39 21 36Q17 43 13 35')}
  <path fill={edge} stroke="none" d="M24 22L29 19Q29 24 24 23ZM14 35L16 33L16 35Z"/>
  <path d="M23 37Q31 36 35 31" fill="none" strokeWidth="1.35"/>
 </>}
 {type==='b'&&<>
  <path d="M24 53C11 37 21 23 30 15C24 7 36 3 39 10C34 18 31 25 31 36H36Q36 25 41 18C52 29 53 40 45 53Z"/>
  {shadow('M42 21Q54 37 44 51L34 50Q47 42 42 21M30 14Q34 9 37 10L35 8Q29 7 30 14')}
 </>}
 {type==='q'&&<>
  <path d="M17 47L9 23L23 34L20 15L29 31L34.5 10L40 31L49 15L46 34L60 23L52 47L50 54H19Z"/>
  {shadow('M58 26L51 46L48 52H42Q48 41 48 35Z')}
  <path d="M17 46Q34.5 41 52 46" fill="none"/>
  {[[9,22],[20,14],[34.5,9],[49,14],[60,22]].map(([cx,cy])=><circle key={cx} cx={cx} cy={cy} r="4.1"/>)}
 </>}
 {type==='k'&&<>
  <path fillRule="evenodd" d="M18 53C15 46 5 41 8 29C10 20 19 17 30 22V18H26V10H30V6H39V10H43V18H39V22C50 17 59 20 61 29C64 41 54 46 51 53ZM29 42V32C17 26 15 35 29 42ZM40 42C54 35 52 26 40 32Z"/>
  {shadow('M50 21Q69 28 50 51H43Q63 32 50 21M20 31Q25 26 30 31V32Q23 29 20 31')}
 </>}
 <path d="M15 62V57Q15 52 21 52Q35 49 48 52Q54 52 54 57V62Z"/>
 {shadow('M16 59H50V53Q53 53 53 58V61H16Z')}
 <path d="M19 55Q34 51 49 54" fill="none" stroke={white?'#fff':'#787475'} strokeWidth="1.6"/>
 </>}
 </svg>
})
