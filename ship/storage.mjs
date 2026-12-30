import {DatabaseSync} from 'node:sqlite'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
export function storage(dir){
 mkdirSync(dir,{recursive:true,mode:0o700})
 const db=new DatabaseSync(join(dir,'knightly.sqlite'))
 db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=2000;
 CREATE TABLE IF NOT EXISTS records(k TEXT PRIMARY KEY, data TEXT NOT NULL, tag TEXT NOT NULL, saved INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS identities(uid TEXT PRIMARY KEY, credential TEXT NOT NULL UNIQUE, publickey BLOB NOT NULL, counter INTEGER NOT NULL, profile TEXT, username TEXT UNIQUE COLLATE NOCASE, joined INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES identities(uid), expiry INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS session_uid ON sessions(uid);
 CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expiry);
 CREATE TABLE IF NOT EXISTS challenges(token TEXT PRIMARY KEY, kind TEXT, challenge TEXT, uid TEXT, expiry INTEGER);
 CREATE INDEX IF NOT EXISTS challenge_expiry ON challenges(expiry);
 CREATE TABLE IF NOT EXISTS snapshots(uid TEXT, tag TEXT, saved INTEGER, data TEXT, PRIMARY KEY(uid,tag));
 CREATE INDEX IF NOT EXISTS latest ON snapshots(uid,saved DESC);
 PRAGMA user_version=1;`)
 const get=db.prepare('SELECT data,tag FROM records WHERE k=?')
 const list=db.prepare('SELECT k FROM records WHERE k>=? AND k<? ORDER BY k')
 const page=db.prepare('SELECT k,data FROM records WHERE k>? AND k<? ORDER BY k LIMIT 101')
 const range=db.prepare('SELECT k,data FROM records WHERE k>=? AND k<? ORDER BY k')
 const insert=db.prepare('INSERT OR IGNORE INTO records VALUES(?,?,?,?)')
 const update=db.prepare('UPDATE records SET data=?,tag=?,saved=? WHERE k=? AND tag=?')
 const put=db.prepare('INSERT INTO records VALUES(?,?,?,?) ON CONFLICT(k) DO UPDATE SET data=excluded.data,tag=excluded.tag,saved=excluded.saved')
 function transaction(fn){
   db.exec('BEGIN IMMEDIATE')
   try{const value=fn(); db.exec('COMMIT'); return value}
   catch(e){db.exec('ROLLBACK');throw e}
 }
 function read(k){const row=get.get(k);return row?{etag:row.tag,data:JSON.parse(row.data)}:null}
 function write(key,data,options={}){
   const json=JSON.stringify(data),etag=randomUUID(),at=Date.now()
   const result=options.onlyIfNew?insert.run(key,json,etag,at):options.onlyIfMatch?
    update.run(json,etag,at,key,options.onlyIfMatch):put.run(key,json,etag,at)
   if(result.changes===1&&key.startsWith('rooms/'))store.wake?.(key.slice(6))
   return {modified:result.changes===1,etag}
 }
 const store={playerPage:after=>page.all('players/'+after,'players/\uffff'),scan:prefix=>range.iterate(prefix,prefix+'\uffff'),get:k=>read(k)?.data??null,getWithMetadata:read,setJSON:write,
   list:({prefix})=>({blobs:list.all(prefix,prefix+'\uffff').map(row=>({key:row.k}))})}
 function backup(uid,version,data){
   return transaction(()=>{
    const saved=Date.now()
    const result=write('backup/'+uid,{saved,data},version?{onlyIfMatch:version}:{onlyIfNew:true})
    if(!result.modified)return null
    db.prepare('INSERT INTO snapshots VALUES(?,?,?,?)').run(uid,result.etag,saved,JSON.stringify(data))
    db.prepare('DELETE FROM snapshots WHERE uid=? AND tag NOT IN (SELECT tag FROM snapshots WHERE uid=? ORDER BY saved DESC,rowid DESC LIMIT 5)').run(uid,uid)
    return {saved,version:result.etag}
   })
 }
 function prune(){
   const now=Date.now()
   db.prepare("DELETE FROM records WHERE k>=? AND k<? AND saved<?").run("study12/","study120",now-86400000)
   db.prepare("DELETE FROM records WHERE k>=? AND k<? AND saved<?").run("hourly/","hourly0",now-172800000)
   db.prepare('DELETE FROM challenges WHERE expiry<=?').run(now)
   db.prepare('DELETE FROM sessions WHERE expiry<=?').run(now)
 }
 prune()
 const timer=setInterval(prune,60000);timer.unref()
 return {db,store,backup,transaction,close(){clearInterval(timer);db.close()}}
}
