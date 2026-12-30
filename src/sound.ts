import { read, save } from './game'
import move from '../data/move.wav'
import capture from '../data/capture.wav'
import castle from '../data/castle.wav'
import check from '../data/check.wav'
import error from '../data/error.wav'
import end from '../data/end.wav'
const clips = { move, capture, castle, check, error, end }
type Cue = keyof typeof clips
let ctx: AudioContext | undefined,
  active: AudioBufferSourceNode | undefined,
  fallback: HTMLAudioElement | undefined
let enabled = read('sound', true),
  volume = read('volume', 80),
  serial = 0
const buffers = new Map<Cue, Promise<AudioBuffer | null>>()
function unlock() {
  if (!enabled || !window.AudioContext) return
  try {
    if (!ctx || ctx.state === 'closed') {
      ctx = new AudioContext()
      for (const key of Object.keys(clips) as Cue[]) {
        const bytes = Uint8Array.from(atob(clips[key].split(',')[1]), (c) => c.charCodeAt(0))
        buffers.set(
          key,
          ctx.decodeAudioData(bytes.buffer).catch(() => null),
        )
      }
    }
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
  } catch {}
}
for (const action of ['pointerdown', 'keydown', 'touchend', 'click'])
  window.addEventListener(action, unlock, { capture: true, passive: true })
export const soundEnabled = () => enabled
export const soundVolume = () => volume
function stop() {
  serial++
  active?.stop()
  active = undefined
  fallback?.pause()
}
export function setVolume(n: number) {
  volume = n
  save('volume', n)
  if (!n) stop()
  if (speech) speech.volume = n / 100
}
export function setSound(v: boolean) {
  if (!v) speech?.pause()
  enabled = v
  save('sound', v)
  stop()
  if (v) clack('')
}
export async function clack(san: string) {
  if (!enabled || !volume) return
  const key: Cue =
    san === 'error'
      ? 'error'
      : san === 'end' || san.includes('#')
        ? 'end'
        : san.includes('+')
          ? 'check'
          : san.startsWith('O-O')
            ? 'castle'
            : san.includes('x')
              ? 'capture'
              : 'move'
  stop()
  unlock()
  const ticket = serial,
    rate = (key === 'error' ? 0.62 : key === 'check' ? 1.45 : 1)*({Wood:0.78,Marble:1.21,Digital:1.55,Mechanical:0.62} as Record<string,number>)[document.body.dataset.tone||''] || (key==='error'?0.62:key==='check'?1.45:1)
  const data = await buffers.get(key)
  if (ctx && ctx.state !== 'running')
    await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 150))])
  if (ticket !== serial) return
  if (!data || !ctx || ctx.state !== 'running') {
    fallback = new Audio(clips[key])
    fallback.volume = volume / 100
    fallback.playbackRate = rate
    void fallback.play().catch(() => {})
    return
  }
  active = ctx.createBufferSource()
  const gain = ctx.createGain()
  active.buffer = data
  active.playbackRate.value = rate
  gain.gain.value = (volume / 100) * (key === 'move' ? 1.65 : 1)
  const tone=document.body.dataset.tone
  if(tone&&tone!=='Classic'){
    const filter=ctx.createBiquadFilter()
    filter.type=tone==='Wood'?'lowpass':tone==='Marble'?'highshelf':tone==='Digital'?'bandpass':'peaking'
    filter.frequency.value=tone==='Wood'?1100:tone==='Marble'?2600:tone==='Digital'?1750:840
    filter.Q.value=tone==='Digital'?4:1.2
    filter.gain.value=tone==='Mechanical'?4:2
    active.connect(filter).connect(gain)
  }else active.connect(gain)
  gain.connect(ctx.destination)
  active.start()
}
import solved from '../data/cue0.wav'
import retry from '../data/cue1.wav'
import threats from '../data/cue2.wav'
import recap from '../data/cue3.wav'
let speech: HTMLAudioElement | undefined
export function cue(which: 'solved' | 'retry' | 'threats' | 'recap') {
  if (!enabled || !volume) return
  speech?.pause()
  speech = new Audio({ solved, retry, threats, recap }[which])
  speech.volume = volume / 100
  void speech.play().catch(() => {})
}
