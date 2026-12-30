export function Skyline(){
 return <svg aria-hidden="true" viewBox="0 0 440 136" preserveAspectRatio="xMaxYMid slice" className="skyline">
  <defs>
   <linearGradient id="clubMist"><stop stopColor="var(--hero)" /><stop offset="1" stopColor="var(--brand)" stopOpacity=".38"/></linearGradient>
   <pattern id="clubTiles" width="36" height="36" patternUnits="userSpaceOnUse" patternTransform="matrix(1.5 .38 -1.5 .38 360 99)"><path fill="var(--brand)" opacity=".26" d="M0 0H18V18H0ZM18 18H36V36H18Z"/></pattern>
   <linearGradient id="clubFade"><stop stopColor="var(--hero)"/><stop offset=".43" stopColor="var(--hero)" stopOpacity="0"/></linearGradient>
  </defs>
  <rect width="440" height="136" fill="url(#clubMist)"/>
  <circle cx="360" cy="76" r="46" fill="var(--brand)"/>
  <path d="M0 132L333 91L440 98V136H0Z" fill="var(--hero)"/>
  <path d="M0 132L333 91L440 98V136H0Z" fill="url(#clubTiles)"/>
  <path fill="url(#clubFade)" d="M0 0H440V136H0Z"/>
  <g className="heroKnight" fill="var(--hero)" stroke="var(--hero)" strokeWidth="2" strokeLinejoin="round">
    <ellipse cx="362" cy="115" rx="47" ry="5" opacity=".44" stroke="none"/>
    <path d="M333 98C334 84 352 80 356 62L346 70L337 70L329 78L318 72L318 65L336 42L341 39L338 22L352 31C384 27 402 53 396 98Z"/>
    <path d="M350 34Q387 45 378 94H393Q400 32 350 34" stroke="none" fill="var(--brand)" opacity=".35"/>
    <path d="M342 47L350 44L345 49ZM322 69L326 65L325 69Z" fill="var(--brand)" stroke="none"/>
    <path d="M332 99H396L401 112H327Z"/>
    <path d="M334 99H394M339 95H389M330 110H399" fill="none" stroke="var(--brand)" strokeWidth="1"/>
  </g>
 </svg>
}
