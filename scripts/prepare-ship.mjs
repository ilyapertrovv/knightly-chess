import {mkdirSync,copyFileSync,writeFileSync,readFileSync,linkSync,existsSync,readdirSync} from 'node:fs'
const from='dist/client/',to='ship/public/'
for (const dir of [to,to+'about','ship/logic'])mkdirSync(dir,{recursive:true})
for(const file of ['privacy.html','terms.html','NOTICES.txt','inter.woff2','manrope.woff2','knight.svg','knight-192.png','knight-512.png','manifest.webmanifest','app.css','sw.js','version.json'])copyFileSync(from+file,to+file)
for(const file of ['app.js','index.html','robots.txt','sitemap.xml','about/index.html']){
 let text=readFileSync(from+file,'utf8').replaceAll('velvety-travesseiro-05ab24.netlify.app','knightly-chess.embarko.app')
 if(file==='index.html')text=text.replace('<head>','<head>\n    <meta name="knightly-accounts" content="true">')
 if(file==="index.html")text=text.replace("<head>",`<head><meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' https://accounts.google.com/gsi/client 'wasm-unsafe-eval' blob:; style-src 'self' https://accounts.google.com 'unsafe-inline'; worker-src 'self' blob:; img-src 'self' data: blob:; media-src 'self' data: blob:; frame-src https://accounts.google.com; connect-src 'self' https://accounts.google.com blob: data:; object-src 'none'; base-uri 'none'; form-action 'self'">`)
 writeFileSync(to+file,text)
}
copyFileSync(to+'index.html',to+'share.html')
if(!process.argv.includes('--without-engines'))for(const file of readdirSync(from).filter(f=>f.endsWith('.bin')))if(!existsSync(to+file))linkSync(from+file,to+file)
