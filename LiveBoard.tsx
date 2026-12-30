import { useState, useEffect, useRef, type ComponentProps } from 'react'
import { Chess, type Color } from 'chess.js'
import { Board } from './Board'
import { clack } from './sound'

export function validReply(before: string, after: string, uci: string) {
  const a = before.split(' '),
    b = after.split(' ')
  return (
    a[1] !== b[1] &&
    Number(b[5]) === Number(a[5]) + (a[1] === 'b' ? 1 : 0) &&
    new Chess(after).moves({ verbose: true }).some((m) => m.lan === uci)
  )
}
export function LiveBoard({
  queue,
  daily,
  move,
  ...props
}: ComponentProps<typeof Board> & { queue?: Color; daily?: boolean }) {
  const { fen, flags: f = {} } = props
  const [pending, set] = useState<{
      fen: string
      uci: string
      early: boolean
    }>(),
    [notice, report] = useState('')
  const [tail, lineUp] = useState<string[]>([])
  const queued = useRef<{ fen: string; tail: string[] } | undefined>(undefined)
  const clear = () => {
    set(undefined)
    lineUp([])
    queued.current = undefined
  }
  const consumed = useRef<typeof pending>(undefined)
  const early = queue && f.premove !== false && !daily ? queue : undefined
  const confirm = daily ? f.dailyConfirm !== false : f.confirm
  function submit(uci: string) {
    if (early && confirm && pending?.early) {
      report('Turn off move confirmation for multiple premoves.')
      return
    }
    if (early && pending?.early && pending.fen === fen) {
      if (tail.length < 4) lineUp([...tail, uci])
      else report('Five premoves queued.')
      return
    }
    if (early || confirm) set({ fen, uci, early: !!early })
    else move?.(uci)
  }
  useEffect(() => {
    if (
      !pending &&
      queued.current &&
      queued.current.fen !== fen &&
      (early || move)
    ) {
      const rest = queued.current
      queued.current = undefined
      if (early && rest.tail.length && new Chess(fen).turn() !== early) {
        set({ fen, early: true, uci: rest.tail[0] })
        lineUp(rest.tail.slice(1))
      } else lineUp([])
      return
    }
    if (!pending || consumed.current === pending) return
    if (
      pending.early &&
      pending.fen !== fen &&
      !move &&
      !early &&
      validReply(pending.fen, fen, pending.uci)
    )
      return
    if (pending.fen === fen && (pending.early ? early : move)) return
    if (
      pending.early &&
      move &&
      f.premove !== false &&
      validReply(pending.fen, fen, pending.uci)
    ) {
      // Allow the parent clock and coach state to reset for the new turn.
      const id = setTimeout(() => {
        consumed.current = pending
        if (tail.length && !confirm) queued.current = { fen, tail }
        lineUp([])
        set(undefined)
        submit(pending.uci)
      }, 0)
      return () => clearTimeout(id)
    }
    consumed.current = pending
    clear()
  }, [pending, fen, move, early, tail])
  useEffect(() => {
    let mic: any
    report('')
    function press(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        clear()
        mic?.abort()
        report('')
        return
      }
      if (
        !f.voice ||
        !move ||
        e.code !== 'Space' ||
        e.repeat ||
        document.querySelector('dialog[open]') ||
        /INPUT|TEXTAREA|SELECT|BUTTON/.test((e.target as HTMLElement).tagName)
      )
        return
      e.preventDefault()
      const Recognition =
        (window as any).SpeechRecognition ||
        (window as any).webkitSpeechRecognition
      if (!Recognition) {
        report('Speech recognition unavailable in this browser')
        return
      }
      if (mic) return
      mic = new Recognition()
      mic.lang = 'en-US'
      report('Listening… Say “e2 e4”')
      mic.onerror = () =>
        report('Could not hear a move. Check microphone access.')
      mic.onend = () => {
        mic = null
      }
      mic.onresult = (evt: any) => {
        const spoken = evt.results[0][0].transcript
          .toLowerCase()
          .replace(/\bto\b|[^a-z0-9]/g, '')
        const m = new Chess(fen)
          .moves({ verbose: true })
          .find(
            (x) =>
              x.lan === spoken ||
              x.san.toLowerCase().replace(/[^a-z0-9]/g, '') === spoken,
          )
        if (m) {
          report('')
          set({ fen, uci: m.lan, early: false })
        } else {
          report('No legal move recognized')
          void clack('error')
        }
      }
      mic.start()
    }
    window.addEventListener('keydown', press)
    return () => {
      window.removeEventListener('keydown', press)
      if (mic) {
        mic.onresult = null
        mic.onerror = null
        mic.abort()
      }
    }
  }, [fen, !!move, f.voice])
  return (
    <div className="liveBoard">
      <Board
        {...props}
        move={early || move ? submit : undefined}
        inputSide={early}
        pending={pending?.uci}
        queuedMoves={tail}
        cancel={clear}
      />
      {(pending || notice) && (
        <div className="pending" role="status">
          {pending
            ? (pending.early ? 'Premove · ' : '') +
              [pending.uci, ...tail].join(' → ') +
              (notice ? ' · ' + notice : '')
            : notice}
          {pending && !pending.early && move && pending.fen === fen && (
            <button
              onClick={() => {
                set(undefined)
                move(pending.uci)
              }}
            >
              Confirm
            </button>
          )}
          <button
            onClick={() => {
              clear()
              report('')
            }}
          >
            {pending ? 'Cancel' : 'Close'}
          </button>
        </div>
      )}
    </div>
  )
}
