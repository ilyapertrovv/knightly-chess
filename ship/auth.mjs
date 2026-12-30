import {randomBytes,randomUUID,createHash} from 'node:crypto'
import {createRemoteJWKSet,jwtVerify,customFetch} from 'jose'
export function breaker(load){
 let failures=0,until=0,probing=false
 return async (...args)=>{
  if(Date.now()<until||probing)throw Error('Identity provider unavailable')
  if(until)probing=true
  try{
   const r=await load(...args)
   if(!r.ok)throw Error('Cannot load identity keys')
   failures=until=0
   return r
  }catch(e){
   if(++failures>=3)until=Date.now()+30000
   throw e
  }finally{probing=false}
 }
}
const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'),{timeoutDuration:5000,[customFetch]:breaker((...args)=>fetch(...args))})
export async function googleSubject(jwt,audience,nonce,keySet=keys){
 return (await verifiedClaims(jwt,audience,nonce,keySet)).sub
}
async function verifiedClaims(jwt,audience,nonce,keySet=keys){
 const {payload}=await jwtVerify(jwt,keySet,{issuer:['https://accounts.google.com','accounts.google.com'],audience,algorithms:['RS256'],requiredClaims:['sub','iat','exp','nonce'],maxTokenAge:'10m'})
 if(payload.nonce!==nonce||!payload.sub||payload.email_verified!==true)throw Error('Identity not verified')
 return payload
}
const token=()=>randomBytes(32).toString('base64url')
const digest=value=>createHash('sha256').update(value).digest('hex')
const validName=/^[a-zA-Z0-9_]{3,20}$/
export const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
export function auth({db,transaction},origin){
 const clientId=process.env.GOOGLE_CLIENT_ID||''
 if(clientId&&!/^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId))throw Error('Invalid Google client ID')
 // Only the verified Gmail identity may create an owner session. Explicit UUID takes priority.
 const ownerEmail=(process.env.OWNER_GOOGLE_EMAIL||'').trim().toLowerCase()
 const useEmail=!process.env.OWNER_ID && /^[a-z0-9.]+@gmail\.com$/.test(ownerEmail)
 db.exec('CREATE TABLE IF NOT EXISTS google_owner_login (slot INTEGER PRIMARY KEY CHECK(slot=1), token TEXT NOT NULL REFERENCES sessions(token) ON DELETE CASCADE, emailHash TEXT NOT NULL)')
 const ownerLogin=db.prepare('SELECT 1 FROM google_owner_login WHERE slot=1 AND token=? AND emailHash=?')
 const secure=origin.startsWith('https://')
 const cookieName=secure?'__Host-knightly':'knightly_local'
 const cookie=(name,value,ttl)=>cookieName+name+'='+value+'; HttpOnly; Path=/; SameSite=Lax; Max-Age='+ttl+(secure?'; Secure':'')
 function read(req,name=''){
  const item=(req.headers.cookie||'').split(';').map(c=>c.trim()).find(c=>c.startsWith(cookieName+name+'='))
  return digest(item?.split('=')[1]||'')
 }
 function session(req){
  const row=db.prepare('SELECT i.uid,i.profile,i.joined FROM sessions s JOIN identities i ON s.uid=i.uid WHERE token=? AND expiry>?').get(read(req),Date.now())
  if(!row)return null
  const owner=process.env.OWNER_ID ? row.uid===process.env.OWNER_ID : useEmail&&!!ownerLogin.get(read(req),digest(ownerEmail))
  return {id:row.uid,owner,createdAt:row.joined,userMetadata:{knightly:row.profile?JSON.parse(row.profile):null}}
 }
 async function handler(req,res,path,body,reply,error){
  if(path==='me')return reply({user:session(req)})
  if(path==='logout'){
   db.prepare('DELETE FROM sessions WHERE token=?').run(read(req))
   res.setHeader('Set-Cookie',cookie('','',0))
   return reply({ok:true})
  }
  if(path==='profile'){
   const u=session(req),p=body.profile
   if(!u||body.subject!==u.id)return error('Sign in again.',401)
   if(!p||typeof p.username!=='string'||!validName.test(p.username))return error('Choose a valid username.')
   const clean=(s,n)=>typeof s==='string'?s.replace(/[<>\u0000-\u001f\u007f]/g,'').trim().slice(0,n):''
   const profile={username:p.username,name:clean(p.name,22)||p.username,status:clean(p.status,50),flair:p.flair===true,symbol:clean(p.symbol,6)}
   const changed=db.prepare('UPDATE OR IGNORE identities SET profile=?,username=? WHERE uid=?').run(JSON.stringify(profile),p.username,u.id)
   return changed.changes?reply({user:session(req)}):error('That username is already taken.',409)
  }
  if(path!=='options'&&path!=='verify')return error('Unknown request.',404)
  if(!clientId)return path==='options'?reply({clientId:null}):error('Google sign-in is not configured.',503)
  if(path==='options'){
   const nonce=token(),flow=token()
   db.prepare('INSERT INTO challenges VALUES(?,?,?,?,?)').run(digest(flow),'google',nonce,null,Date.now()+600000)
   res.setHeader('Set-Cookie',cookie('_flow',flow,600))
   return reply({clientId,nonce})
  }
  const flow=db.prepare('DELETE FROM challenges WHERE token=? RETURNING *').get(read(req,'_flow'))
  if(!flow||flow.kind!=='google'||flow.expiry<Date.now()||typeof body.credential!=='string')return error('Sign-in expired.',401)
  let claims
  try{claims=await verifiedClaims(body.credential,clientId,flow.challenge)}catch{return error('Google verification failed.',401)}
  const key='google:'+claims.sub
  let uid=db.prepare('SELECT uid FROM identities WHERE credential=?').get(key)?.uid
  if(!uid){
    uid=randomUUID()
    db.prepare('INSERT INTO identities(uid,credential,publickey,counter,joined) VALUES(?,?,?,?,?)').run(uid,key,new Uint8Array(),0,Date.now())
  }
  const secret=token(),ttl=604800
  transaction(()=>{
   db.prepare('DELETE FROM sessions WHERE token=? OR uid=?').run(read(req),uid)
   db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(secret),uid,Date.now()+ttl*1000)
   if(useEmail && typeof claims.email==='string' && claims.email.toLowerCase()===ownerEmail){
    db.prepare('INSERT OR REPLACE INTO google_owner_login VALUES(1,?,?)').run(digest(secret),digest(ownerEmail))
   }
  })
  res.setHeader('Set-Cookie',[cookie('',secret,ttl),cookie('_flow','',0)])
  return reply({ok:true})
 }
 return {session,handler}
}
