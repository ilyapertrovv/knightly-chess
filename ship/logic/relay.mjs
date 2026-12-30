import { createHash, randomBytes } from 'node:crypto'
const hash = (x) => createHash('sha256').update(x).digest('hex')
const secret = () => randomBytes(24).toString('hex')
const key = 'relay/active'
const out = (body, status = 200) =>
  Response.json(body, {
    status,
    headers: { 'Cache-Control': 'private,no-store', 'X-Content-Type-Options': 'nosniff' },
  })
export async function createRelay(store) {
  const writer = secret(),
    reader = secret(),
    expires = Date.now() + 4 * 3600000
  await store.setJSON(key, { writer: hash(writer), reader: hash(reader), expires, updated: 0, moves: [] })
  return out({ writer, reader, expires })
}
export async function relay(req, store) {
  if (req.method !== 'POST' || req.headers.get('content-type') !== 'application/json') return out({}, 403)
  const text = await req.text()
  if (text.length > 9000) return out({}, 413)
  const { op, token, moves,info,issue } = JSON.parse(text)
  if (typeof token !== 'string' || !/^[a-f0-9]{48}$/.test(token)) return out({}, 403)
  const old = await store.getWithMetadata(key, { type: 'json' })
  const room = old?.data
  if (!room || room.expires <= Date.now() || hash(token) !== (op === 'read' ? room.reader : room.writer))
    return out({ error: 'Link expired or replaced.' }, 403)
  if (op === 'read') return out({ moves: room.moves,issue:room.issue,info:room.info, updated: room.updated, expires: room.expires })
  if(op==='issue'&&['list','invalid'].includes(issue)){
   const saved=await store.setJSON(key,{...room,issue,info:null,updated:Date.now()},{onlyIfMatch:old.etag})
   return out({ok:saved.modified},saved.modified?200:409)
  }
  if (op === 'stop') {
    const r = await store.setJSON(key, { expires: 0 }, { onlyIfMatch: old.etag })
    return out({ ok: r.modified }, r.modified ? 200 : 409)
  }
  if (
    op !== 'send' ||
    !Array.isArray(moves) ||
    moves.length > 600 ||
    moves.some((m) => typeof m !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)) ||
    room.moves.some((m, i) => moves[i] !== m)
  )
    return out({ error: 'Start a new link for a different game.' }, 409)
  const clean={}
  for(const color of ['white','black']){
    const v=info?.[color]||{}
    clean[color]={name:typeof v.name==='string'&&/^[A-Za-z0-9_-]{1,40}$/.test(v.name)?v.name:'',rating:typeof v.rating==='string'&&/^\d{1,4}$/.test(v.rating)?v.rating:'',ms:Number.isInteger(v.ms)&&v.ms>=0&&v.ms<=86400000?v.ms:null,running:v.running===true}
  }
  const r = await store.setJSON(key, { ...room,issue:null, moves,info:clean, updated: Date.now() }, { onlyIfMatch: old.etag })
  return out({ ok: r.modified }, r.modified ? 200 : 409)
}
