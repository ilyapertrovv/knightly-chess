import { checkFairPlay } from './fair'
import { Chess, type Move } from 'chess.js'
import { Maia3 } from 'maia3-js/web'
import * as ort from 'onnxruntime-web'
import { read, fenAt, type Line, type Config, type Style } from './game'

declare const __FULL_PARTS__: number
declare const __STOCKFISH__: string[]
declare const __EXTENSION__: boolean
declare const __PORTABLE__: boolean
type Asset = 'max' | 'lite' | 'ort' | 'model'
export function economy() {
  const mode = read('workload', 'auto' as string)
  return (
    mode === 'light' ||
    (mode === 'auto' &&
      typeof navigator !== 'undefined' &&
      ((navigator.hardwareConcurrency || 8) <= 4 ||
        ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4))
  )
}
const chunks: Record<string, Uint8Array[]> = {}
async function bytes(key: Asset): Promise<ArrayBuffer> {
  if (!__PORTABLE__) {
    const binary = async (name: string) => {
      const req = await fetch('./' + name + '.bin')
      if (!req.ok) throw Error('Engine data could not be loaded.')
      return req.arrayBuffer()
    }
    if (key === 'max' && !__EXTENSION__) {
      const parts = await Promise.all(
        Array.from({ length: __FULL_PARTS__ }, (_, i) => binary('sf19-full-' + i)),
      )
      return new Blob(parts).arrayBuffer()
    }
    return binary(key === 'lite' && !__EXTENSION__ ? 'sf19-lite' : key)
  }
  const embedded = document.querySelectorAll<HTMLScriptElement>('script[data-asset="' + key + '"]')
  if (embedded.length) {
    let part = 0
    const stream = new ReadableStream<BufferSource>({
      pull(controller) {
        if (part >= embedded.length) return controller.close()
        const raw = atob(embedded[part++].textContent || '')
        const buf = new Uint8Array(raw.length)
        for (let i=0;i<buf.length;i++) buf[i]=raw.charCodeAt(i)
        controller.enqueue(buf)
      },
    })
    return new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  }
  chunks[key] = []
  Object.assign(window, {
    knightBytes: (k: string, text: string) => {
      const raw = atob(text),
        a = new Uint8Array(raw.length)
      for (let i = 0; i < a.length; i++) a[i] = raw.charCodeAt(i)
      chunks[k].push(a)
    },
  })
  const script = document.createElement('script')
  script.src = './' + key + '.js'
  try {
    await new Promise<void>((ok, fail) => {
      script.onload = () => ok()
      script.onerror = () => fail(Error('Keep all app files in the same folder.'))
      document.head.append(script)
    })
    return await new Blob(chunks[key] as BlobPart[]).arrayBuffer()
  } finally {
    script.remove()
    delete chunks[key]
  }
}

export type Eval = { cp: number; mate?: number; pv: string[]; depth: number }
type Search = { cleanHash?: boolean; elo?: number; lines?: number; ms?: number; depth?: number }
// Stockfish gives scores from the side to move after the entire UCI history.
export function whitePerspective(position: string) {
  const [base, moves] = position.trim().split(/\s+moves\s+/)
  const initial = base.split(/\s+/)[1] === 'w' ? 1 : -1
  return moves && moves.split(/\s+/).length % 2 ? -initial : initial
}
type Job = {
  perspective: number
  pos: string
  settings: Search
  signal?: AbortSignal
  resolve: (v: Report) => void
  reject: (err: Error) => void
}
export type Report = { best: string; lines: Eval[] }
export const whiteScore = (e: Eval) =>
  e.mate === 0
    ? 'Mate'
    : e.mate !== undefined
      ? (e.cp > 0 ? '' : '−') + 'M' + Math.abs(e.mate)
      : (e.cp > 0 ? '+' : '') + (e.cp / 100).toFixed(2)
export function scoreFor(game: Chess): Eval | undefined {
  const common = { pv: [], depth: 0 }
  if (game.isCheckmate()) return { ...common, cp: game.turn() === 'b' ? 10000 : -10000, mate: 0 }
  if (game.isDraw()) return { ...common, cp: 0 }
}
const cancelled = () => new DOMException('Cancelled', 'AbortError')
class Stockfish {
  private fresh = false
  newGame() {
    this.fresh = true
  }
  private worker?: Worker
  private starting?: Promise<void>
  private pending: Job[] = []
  private current?: Job
  private lines: Eval[] = []
  private complete: Eval[] = []
  private timeout?: number
  private cleanup?: () => void
  constructor(private engine: 'max' | 'lite') {}
  async init() {
    if (!this.starting)
      this.starting = this.load().catch((e) => {
        this.starting = undefined
        throw e
      })
    return this.starting
  }
  private async load() {
    const ext = __EXTENSION__
    const wasm = ext
      ? ''
      : URL.createObjectURL(new Blob([await bytes(this.engine)], { type: 'application/wasm' }))
    const js = ext
      ? './' + this.engine + '.js'
      : URL.createObjectURL(
          new Blob([__STOCKFISH__[this.engine === 'max' ? 1 : 0]], { type: 'text/javascript' }),
        )
    try {
      const worker = (this.worker = new Worker(ext ? js : js + '#' + encodeURIComponent(wasm)))
      await new Promise<void>((ok, fail) => {
        const timer = setTimeout(() => fail(Error('Stockfish took too long to start.')), 30000)
        worker.onerror = () => {
          clearTimeout(timer)
          fail(Error('Stockfish could not start.'))
        }
        let verified = false
        worker.onmessage = ({ data }) => {
          if (typeof data === 'string' && data.startsWith('id name '))
            verified = data === 'id name Stockfish 19 ' + (this.engine === 'max' ? '' : 'Lite ') + 'WASM'
          if (data === 'uciok') {
            if (!verified) {
              clearTimeout(timer)
              fail(Error('Stockfish 19 version mismatch. Refresh the page.'))
              return
            }
            worker.postMessage(
              'setoption name Hash value ' + (economy() ? 8 : this.engine === 'max' ? 32 : 16),
            )
            worker.postMessage('isready')
          }
          if (data === 'readyok') {
            clearTimeout(timer)
            ok()
          }
        }
        worker.postMessage('uci')
      })
      worker.onmessage = ({ data }) => this.receive(data)
      worker.onerror = () => this.reset()
    } catch (e) {
      this.worker?.terminate()
      throw e
    } finally {
      URL.revokeObjectURL(js)
      URL.revokeObjectURL(wasm)
    }
  }
  private reset() {
    this.worker?.terminate()
    this.worker = undefined
    this.starting = undefined
    clearTimeout(this.timeout)
    this.cleanup?.()
    const err = Error('Stockfish stopped. Try again.')
    this.current?.reject(err)
    this.current = undefined
    for (const j of this.pending.splice(0)) j.reject(err)
  }
  async search(pos: string, settings: Search = {}, signal?: AbortSignal): Promise<Report> {
    await checkFairPlay()
    if (economy() && settings.ms && !settings.elo && settings.ms > 300)
      settings = { ...settings, ms: Math.max(300, Math.round(settings.ms * 0.65)) }
    await this.init()
    return new Promise((resolve, reject) => {
      this.pending.push({ pos, perspective: whitePerspective(pos), settings, signal, resolve, reject })
      this.run()
    })
  }
  private run() {
    if (this.current) return
    const job = this.pending.shift()
    if (!job) return
    if (job.signal?.aborted) {
      job.reject(cancelled())
      this.run()
      return
    }
    this.current = job
    this.lines = []
    this.complete = []
    const { elo, depth, ms, lines = 1 } = job.settings
    const send = (s: string) => this.worker!.postMessage(s)
    const stop = () => send('stop')
    job.signal?.addEventListener('abort', stop, { once: true })
    this.cleanup = () => job.signal?.removeEventListener('abort', stop)
    if (this.fresh || job.settings.cleanHash) {
      send('ucinewgame')
      this.fresh = false
    }
    send('setoption name UCI_LimitStrength value ' + Boolean(elo))
    if (elo) send('setoption name UCI_Elo value ' + elo)
    send('setoption name MultiPV value ' + lines)
    send('position fen ' + job.pos)
    send('go' + (depth ? ' depth ' + depth : '') + (ms ? ' movetime ' + ms : ''))
    this.timeout = window.setTimeout(() => this.reset(), (ms ?? 5000) + 20000)
  }
  private receive(msg: string) {
    const job = this.current
    if (!job) return
    if (msg.startsWith('info depth')) {
      const hit = msg.match(/depth (\d+).*?multipv (\d+) score (cp|mate) (-?\d+).*? pv (.+)$/)
      if (!hit || / (lowerbound|upperbound) /.test(msg)) return
      const [, depth, n, unit, raw, pv] = hit
      const v = Number(raw) * job.perspective
      const cp = unit === 'cp' ? v : Math.sign(v) * (10000 - Math.abs(v))
      if (n === '1' && this.lines.length) {
        this.complete = this.lines
        this.lines = []
      }
      this.lines[Number(n) - 1] = {
        cp,
        mate: unit === 'mate' ? v : undefined,
        pv: pv.trim().split(' '),
        depth: Number(depth),
      }
    } else if (msg.startsWith('bestmove')) {
      clearTimeout(this.timeout)
      this.cleanup?.()
      this.current = undefined
      if (job.signal?.aborted) job.reject(cancelled())
      else if (!this.lines.length) job.reject(Error('No legal engine line was found.'))
      else
        job.resolve({
          best: msg.split(' ')[1],
          lines: (this.complete.length > this.lines.length ? this.complete : this.lines).filter(Boolean),
        })
      this.run()
    }
  }
}
const full = new Stockfish('max')
export const fast = new Stockfish('lite')
// Keep the unrestricted spectator evaluation out of the playing engine's hash.
export const spectator = new Stockfish('max')
export function newArenaGame() {
  for (const engine of [fast, full, spectator]) engine.newGame()
}
let human: Promise<Maia3> | undefined
async function loadHuman() {
  const [modelBytes, wasm] = await Promise.all([bytes('model'), bytes('ort')])
  ort.env.wasm.wasmBinary = wasm
  const maia = new Maia3({ variant: '5m', modelBytes, numThreads: 1, topK: 0 })
  await maia.load()
  return maia
}
async function maia() {
  await checkFairPlay()
  return (human ??= loadHuman().catch((e) => {
    human = undefined
    throw e
  }))
}
export async function prepare(cfg: Config) {
  if (cfg.mode === 'max') await full.init()
  else if (cfg.mode === 'clubBot') await Promise.all([fast.init(), maia()])
  else if (['rated', 'dragon', 'rodent'].includes(cfg.mode)) await fast.init()
  else await maia()
}

// Personality weights act on Maia's human move distribution, before sampling.
export function preference(style: Style, m: Move, b: Chess) {
  const after = new Chess(m.after),
    team = m.color,
    opp = after.turn()
  const [x, y] = [m.to.charCodeAt(0) - 97, Number(m.to[1]) - 1]
  const forward = team === 'w' ? y : 7 - y
  const king = after.findPiece({ color: opp, type: 'k' })[0]
  const nearKing = Math.abs(king.charCodeAt(0) - 97 - x) + Math.abs(Number(king[1]) - 1 - y) < 4
  const center = x >= 2 && x <= 5 && y >= 2 && y <= 5
  const castle = m.isKingsideCastle() || m.isQueensideCastle()
  const loose = after.isAttacked(m.to, opp) && !after.isAttacked(m.to, team)
  const capture = !!m.captured,
    check = after.isCheck()
  const escape = b.isAttacked(m.from, opp) && !after.isAttacked(m.to, opp)
  const dev = 'bn'.includes(m.piece) && '18'.includes(m.from[1])
  const exchange =
    capture && (m.captured === m.piece || ('nb'.includes(m.captured!) && 'nb'.includes(m.piece)))
  const wing = m.piece === 'p' && [0, 1, 6, 7].includes(x)
  if (after.isCheckmate()) return 8
  switch (style) {
    case 'Scout':
      return +dev * 1.8 + +(m.piece === 'p' && forward <= 3) * 0.8 - +capture * 0.6
    case 'Magpie':
      return +capture * 2.4 + +(m.piece === 'q') * 1.4 - +castle
    case 'Bishop Bee':
      return +(m.piece === 'b') * 2.1 + +check * 0.8 - +(exchange && m.piece === 'b') * 1.2
    case 'Edge Runner':
      return +(x === 0 || x === 7) * 1.7 + +wing * 1.2 + +(forward > 4) * 0.6
    case 'Royal Guard':
      return +castle * 2.7 + +escape * 1.5 - +loose * 2 + +(m.piece === 'p' && x >= 5 && forward < 3) * 1.2
    case 'Rook Pilot':
      return +(m.piece === 'r') * 2 + +(m.piece === 'r' && forward === 6) * 2 + +castle - +loose
    case 'Counterpunch':
      return +(capture && escape) * 2 + +check * 1.5 + +escape - +loose * 1.2
    case 'Space Invader':
      return +(center && forward >= 3) * 1.6 + +(m.piece === 'p' && forward > 3) * 1.7 - +exchange * 0.8
    case 'Silk':
      return +(!capture && !check) * 1.2 + +dev + +center * 0.8 - +loose * 2
    case 'Viper':
      return +(nearKing && check) * 2 + +(m.piece === 'b' || m.piece === 'q') * 0.7 + +nearKing - +loose
    case 'Ironclad':
      return +exchange * 1.75 + +castle * 1.8 - +loose * 3 + +escape
    case 'Phoenix':
      return +(m.piece === 'p' && forward >= 5) * 2.3 + +(forward >= 4 && !loose) * 1.2 + +check * 0.8

    case 'Blitz Fox':
      return +check * 2.2 + +capture * 1.25 + +nearKing * 0.5 - +exchange * 0.55
    case 'Knight Owl':
      return +(m.piece === 'n') * 2.1 + +(m.piece === 'n' && check) * 1.5 + +center * 0.7 - +loose
    case 'Fortress':
      return +castle * 2.4 + +escape * 1.9 + +exchange * 1.35 - +loose * 2.5 - +wing * 0.8
    case 'Pawn Storm':
      return +(m.piece === 'p') * 1.3 + +wing * 1.6 + +(m.piece === 'p' && nearKing) * 2 - +exchange
    case 'Attacker':
      return +check * 1.3 + +nearKing * 1.15 + +(forward > 3) * 0.55 + +(wing && forward >= 3) * 0.6
    case 'Defender':
      return +castle * 1.8 + +escape * 1.5 - +loose * 2 + +(forward < 3) * 0.45 + +exchange * 0.45
    case 'Positional':
      return +center * 0.85 + +dev * 0.7 + +castle - +loose * 1.8 - +wing * 0.48
    case 'Tactician':
      return +check * 1.25 + +capture * 1.1 + +(m.piece === 'n') * 0.55 + +nearKing * 0.35
    case 'Gambiteer':
      return (
        +(loose && m.piece === 'p') * 2.15 + +(center && m.piece === 'p') * 0.9 + +dev * 0.6 + +check * 0.55
      )
    case 'Endgame specialist':
      return (
        +exchange * 1.9 + +(m.captured === 'q') * 1.4 + +capture * 0.35 + +(m.piece === 'k' && center) * 1.2
      )
    case 'Hypermodern':
      return (
        +(m.piece === 'b' && [1, 6].includes(x)) * 2 +
        +(wing && [1, 6].includes(x)) * 1.65 +
        +(m.piece === 'n') * 0.7 -
        +(center && m.piece === 'p') * 0.6
      )
    case 'Dynamic':
      return (
        +check * 0.8 +
        +(forward >= 4) * 0.9 +
        +wing * 0.7 +
        +(nearKing && m.piece !== 'p') * 0.8 -
        +exchange * 0.9
      )
  }
}
const lapseRate = (cfg: Config) =>
  ({ Steady: 0.04, Human: 0.14, Unpredictable: 0.28 })[cfg.inconsistency ?? 'Human']
const clubScale = (cfg: Config) => 1 + (1650 - (cfg.clubBot ?? 1650)) / 480
// Mix normalized policies. The model can still select human moves outside the engine shortlist.
async function clubPolicy(cfg: Config, fen: string, prior: string[], signal: AbortSignal, ms: number) {
  const b = new Chess(fen),
    sign = b.turn() === 'w' ? 1 : -1
  const [prediction, report] = await Promise.all([
    maia().then((model) => {
      if (signal.aborted) throw cancelled()
      return model.predict({ fen, priorFens: prior.slice(-7), selfElo: cfg.clubBot ?? 1650, topK: 0 })
    }),
    fast.search(fen, { lines: 8, depth: 12, ms: Math.min(ms, cfg.instant ? 150 : 410) }, signal),
  ])
  if (signal.aborted) throw cancelled()
  const best = Math.max(...report.lines.map((l) => sign * l.cp))
  const moves = b.moves({ verbose: true }).map((m) => {
    const score = report.lines.find((l) => l.pv[0] === m.lan)
    return {
      uci: m.lan,
      san: m.san,
      lossCp: score ? best - sign * score.cp : undefined,
      p: prediction.moves.get(m.lan) ?? 0,
      weight: 0,
    }
  })
  const lapse = lapseRate(cfg)
  for (const [share, temperature] of [
    [0.77 - lapse, 1],
    [lapse, 1.55],
    [0.23, 0],
  ]) {
    const weights = moves.map((m) =>
      temperature
        ? Math.pow(m.p, 1 / temperature)
        : Math.exp(-(m.lossCp ?? Infinity) / (8 * clubScale(cfg))),
    )
    const sum = weights.reduce((a, b) => a + b, 0)
    if (sum) weights.forEach((v, i) => (moves[i].weight += (share * v) / sum))
  }
  return { moves, best, sign }
}
function strengthDepth(elo: number) {
  return Math.round(7 + (8 * (Math.max(1320, elo) - 1320)) / 1870)
}
export async function clubTurn(
  cfg: Config,
  line: Line,
  signal: AbortSignal,
  budget: number,
  paced = false,
) {
  const start = performance.now(),
    fen = fenAt(line)
  const {
    moves: candidates,
    best,
    sign,
  } = await clubPolicy(cfg, fen, [line.base, ...line.moves.map((m) => m.fen)].slice(-8, -1), signal, budget)
  let pick = Math.random() * candidates.reduce((s, c) => s + c.weight, 0)
  const choice = candidates.find((c) => (pick -= c.weight) <= 0) ?? candidates[0]
  if (choice.lossCp === undefined) {
    const after = new Chess(fen)
    after.move(choice.uci)
    const ev = scoreFor(after) ?? (await fast.search(after.fen(), { depth: 10, ms: 140 }, signal)).lines[0]
    choice.lossCp = Math.max(0, best - ev.cp * sign)
  }
  if (!cfg.instant && !paced) {
    const wait =
      Math.min(budget, (line.moves.length < 6 ? 450 : 850) + Math.random() * 1800) -
      performance.now() +
      start
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
  }
  return choice
}
// Both play and study use the same unmodified human policy. No engine fallback.
async function maiaPolicy(fen: string, prior: string[], elo: number, signal: AbortSignal) {
  if (signal.aborted) throw cancelled()
  const model = await maia()
  if (signal.aborted) throw cancelled()
  const result = await model.predict({fen, priorFens: prior.slice(-7), selfElo: elo, topK: 0})
  if (signal.aborted) throw cancelled()
  const rows = new Chess(fen).moves({verbose:true}).flatMap(m => {
    const weight = result.moves.get(m.lan) ?? 0
    return Number.isFinite(weight) && weight > 0 ? [{uci:m.lan, san:m.san, weight}] : []
  })
  if (!rows.length) throw Error('Maia returned no legal move. Retry the prediction.')
  return rows.sort((a,b) => b.weight-a.weight)
}

function limitedElo(elo: number) {
  if (!Number.isFinite(elo)) throw Error('Choose a Stockfish rating.')
  return Math.max(1320, Math.min(3190, Math.round(elo)))
}

export async function choose(cfg: Config, line: Line, signal: AbortSignal, budget: number, paced = false) {
  const fen = fenAt(line)
  if (cfg.mode === 'clubBot') return (await clubTurn(cfg, line, signal, budget, paced)).uci
  if (cfg.mode === 'rodent' || cfg.mode === 'dragon') {
    const options = await suggestions(cfg, fen, [], signal, Math.min(950, budget))
    return options[0].uci
  }
  if (cfg.mode === 'max' || cfg.mode === 'rated') {
    const engine = cfg.mode === 'max' ? full : fast
    const pos = line.base + (line.moves.length ? ' moves ' + line.moves.map((m) => m.uci).join(' ') : '')
    return (
      await engine.search(
        pos,
        {
          elo: cfg.mode === 'rated' ? limitedElo(cfg.rated) : undefined,
          ms: Math.min(budget, cfg.mode === 'max' ? 2600 : 700),
        },
        signal,
      )
    ).best
  }
  const start = performance.now()
  const prior = [line.base, ...line.moves.slice(-8).map(m => m.fen)].slice(-8, -1)
  const elo = cfg.mode === 'style' ? cfg.styleElo : cfg[cfg.mode]
  // Beginner levels below Maia's trained range are a simulated practice handicap.
  if(cfg.mode==='maia'&&elo<800&&Math.random()<(800-elo)/800){
    const legal=new Chess(fen).moves({verbose:true})
    return legal[Math.floor(Math.random()*legal.length)].lan
  }
  let weights = await maiaPolicy(fen, prior, Math.max(800,elo), signal)
  if (cfg.mode !== 'maia') {
    const board = new Chess(fen)
    const legal = board.moves({verbose:true})
    weights = weights.map(row => {
      const style = cfg.mode === 'style' ? preference(cfg.style, legal.find(m => m.lan === row.uci)!, board) : 0
      return {...row, weight: Math.pow(row.weight, 1.07) * Math.exp(style)}
    }).sort((a,b) => b.weight-a.weight)
    if (cfg.mode === 'coach') weights = weights.slice(0,5)
  }
  const total = weights.reduce((sum, row) => sum + row.weight, 0)
  let target = Math.random() * total * (cfg.mode === 'maia' ? 1 : 0.985)
  const pick = weights.find(({ weight }) => (target -= weight) < 0) ?? weights[weights.length-1]
  const delay = paced ? 0 : 900
  await new Promise((ok) =>
    setTimeout(ok, Math.max(0, Math.min(delay, budget) - performance.now() + start)),
  )
  if (signal.aborted) throw cancelled()
  return pick.uci
}

export type Candidate = { quality?: number; uci: string; san: string; detail: string }
export async function suggestions(
  cfg: Config,
  fen: string,
  prior: string[],
  signal: AbortSignal,
  ms = 650,
): Promise<Candidate[]> {
  const b = new Chess(fen)
  if (b.isGameOver()) return []
  if (cfg.mode === 'maia') return probabilities(await maiaPolicy(fen, prior, cfg.maia, signal))
  const legal = b.moves({ verbose: true })
  if (cfg.mode === 'clubBot') {
    return probabilities((await clubPolicy(cfg, fen, prior, signal, ms)).moves)
  }
  if (cfg.mode === 'dragon' || cfg.mode === 'rodent') {
    const positional = cfg.mode === 'dragon'
    const { best, lines } = await fast.search(
      fen,
      {
        elo: positional ? undefined : Math.max(1320, cfg.styleElo),
        lines: 7,
        depth: positional ? 15 : strengthDepth(cfg.styleElo),
        ms,
      },
      signal,
    )
    const ranked = lines.flatMap((l) => {
      const m = legal.find((v) => v.lan === l.pv[0])
      if (!m) return []
      const bonus = preference(positional ? 'Positional' : cfg.style, m, b) * (positional ? 14 : 45)
      const pick = !positional && m.lan === best ? Math.max(25, 130 - (cfg.styleElo - 1200) / 16) : 0
      const score = l.cp * (b.turn() === 'w' ? 1 : -1) + bonus + pick
      return [{ uci: m.lan, san: m.san, detail: whiteScore(l), score }]
    })
    return ranked.sort((a, b) => b.score - a.score).slice(0, 5)
  }
  if (cfg.mode === 'max' || cfg.mode === 'rated') {
    const engine = cfg.mode === 'max' ? full : fast
    const { best, lines } = await engine.search(
      fen,
      {
        elo: cfg.mode === 'rated' ? limitedElo(cfg.rated) : undefined,
        lines: cfg.mode === 'rated' ? 1 : 5,
        depth: cfg.mode === 'rated' ? strengthDepth(limitedElo(cfg.rated)) : 18,
        ms: cfg.mode === 'max' ? Math.max(1000, ms) : ms,
      },
      signal,
    )
    const order = cfg.mode === 'rated' ? [best] : [best, ...lines.map((l) => l.pv[0])]
    return [...new Set(order)]
      .flatMap((uci) => {
        const m = legal.find((m) => m.lan === uci)
        if (!m) return []
        const score = lines.find((l) => l.pv[0] === uci)
        return [{ uci, san: m.san, detail: score ? whiteScore(score) : 'Bot pick' }]
      })
      .slice(0, 5)
  }
  const model = await maia()
  if (signal.aborted) throw cancelled()
  const elo = cfg.mode === 'style' ? cfg.styleElo : cfg[cfg.mode]
  const data = await model.predict({ fen, priorFens: prior.slice(-7), selfElo: elo, topK: 0 })
  const moves = legal.map((m) => {
    const p = data.moves.get(m.lan) ?? 0
    const weight = cfg.mode === 'style' ? Math.pow(p, 1.07) * Math.exp(preference(cfg.style, m, b)) : p
    return { uci: m.lan, san: m.san, weight }
  })
  return probabilities(moves)
}
function probabilities(moves: { uci: string; san: string; weight: number }[]): Candidate[] {
  const sum = moves.reduce((s, m) => s + m.weight, 0)
  if (!sum) throw Error('No legal human predictions')
  return moves
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 5)
    .map((m) => ({
      ...m,
      detail: m.weight / sum < 0.0005 ? '<0.1%' : ((m.weight * 100) / sum).toFixed(1) + '%',
    }))
}

// Use the same search depth across the legal moves when comparing their quality.
export const qualityNames = ['Best', 'Excellent', 'Good', 'Inaccuracy', 'Mistake', 'Blunder']
export const qualityColors = ['#51afff', '#46db9b', '#78ce72', '#ffd04a', '#ff923d', '#ff525f']
export const qualitySymbols = ['★', '✓', '+', '?!', '?', '??']
export const qualityIndex = (loss: number) =>
  loss < 1.6 ? 1 : loss < 5 ? 2 : loss < 10 ? 3 : loss < 25 ? 4 : 5
export const chance = (cp: number) => 1 / (1 + Math.exp(-0.00368208 * cp))
// A forced mate can disappear while the estimated winning chance stays near 100%.
// Keep that tactical warning separate from the measured probability loss.
export function assessMove(before: Eval, after: Eval, sign: number, uci: string) {
  const best = before.pv[0] === uci
  const loss = best ? 0 : Math.max(0, 100 * (chance(sign * before.cp) - chance(sign * after.cp)))
  const missedMate = !best && !!before.mate && before.mate * sign > 0 &&
    after.mate === undefined && after.cp * sign > 0
  const level = best || (after.mate === 0 && after.cp * sign > 0) ? 0 :
    Math.max(qualityIndex(loss), missedMate ? 3 : 0)
  return { loss, level, missedMate }
}

export async function reviewPair(before: string, after: string, signal: AbortSignal) {
  const evaluate = async (fen: string) => {
    const end = scoreFor(new Chess(fen))
    if (end) return end
    const result = await fast.search(fen, { depth: 22, ms: 18000, cleanHash: true }, signal)
    return result.lines[0]
  }
  return [await evaluate(before), await evaluate(after)] as const
}

export async function contrasts(fen: string, signal: AbortSignal): Promise<Candidate[]> {
  const b = new Chess(fen)
  if (b.isGameOver()) return []
  const moves = b.moves({ verbose: true })
  const { lines } = await fast.search(fen, { lines: moves.length, depth: 9, ms: 950 }, signal)
  const sign = b.turn() === 'w' ? 1 : -1
  const sorted = lines.slice().sort((a, b) => sign * (b.cp - a.cp))
  const choices = sorted.flatMap((line, index) => {
    const m = moves.find((m) => m.lan === line.pv[0])
    if (!m) return []
    const {level} = assessMove(sorted[0], line, sign, m.lan)
    return [{ uci: m.lan, san: m.san, detail: whiteScore(line), quality: index ? level : 0 }]
  })
  const picked: typeof choices = []
  for (const group of [[0], [1, 2], [3], [4], [5]]) {
    const next = choices.find((c) => group.includes(c.quality))
    if (next) picked.push(next)
  }
  for (const c of choices) if (picked.length < 5 && !picked.includes(c)) picked.push(c)
  return picked.sort((a, b) => choices.indexOf(a) - choices.indexOf(b))
}
