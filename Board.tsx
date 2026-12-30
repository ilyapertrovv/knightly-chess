import {Neo} from './Neo'
import {Soft} from './Soft'
import { Marble, Walnut, Glacier, Regal } from './Marble'
import { BookOpen } from 'lucide-react'
import { Pearl } from './Pearl'
import { clack } from './sound'
import { useEffect, useMemo, useRef, useState, useLayoutEffect, type PointerEvent } from 'react'
import { Chess, type Color, type Square, type PieceSymbol } from 'chess.js'
import { Piece as Classic } from './Pieces'
import { colorName } from './game'

const pieceNames = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
type BoardProps = {
  fastPlay?: boolean
  inputSide?: Color
  flags?: Record<string, boolean>
  queuedMoves?:string[]
  pending?: string
  cancel?: () => void
  fen: string
  bottom: Color
  last?: string
  colors?: string[]
  arrows?: string[]
  arrow?: string
  move?: (uci: string) => void
  coords: boolean
  dots: boolean
  mark?: { label: string; color: string }
  bookMove?: boolean
  helpers?: boolean
  pieces?: 'pearl' | 'classic' | 'marble' | 'walnut' | 'glacier' | 'regal' | 'soft' | 'neo'
  texture?: string
  lightSquare?: string
  darkSquare?: string
  reduced?: boolean
  theme: string
}
const xy = (s: string, flipped: boolean) => {
  const x = s.charCodeAt(0) - 97,
    y = 8 - Number(s[1])
  return flipped ? [7 - x, 7 - y] : [x, y]
}
export const palette = ['#38e59c', '#5acaff', '#ffce59', '#ff8b82', '#db94ff']
function Arrow({
  uci,
  flip,
  rank,
  shade,
  bend = 0,
}: {
  shade?: string
  bend?: number
  uci: string
  flip: boolean
  rank?: number
}) {
  const [a, b] = xy(uci, flip),
    [c, d] = xy(uci.slice(2), flip)
  if (Math.abs((c - a) * (d - b)) === 2) {
    const horizontal = Math.abs(c - a) === 2
    const u = (horizontal ? c : a) + 0.5,
      v = (horizontal ? b : d) + 0.5
    const endX = c + 0.5,
      endY = d + 0.5,
      angle = (Math.atan2(endY - v, endX - u) * 180) / Math.PI
    const color = shade ?? '#efa820'
    return (
      <svg className="arrow" viewBox="0 0 8 8" aria-hidden>
        <g opacity=".83" fill={color}>
          <path
            stroke={color}
            strokeWidth=".22"
            fill="none"
            d={`M${a + 0.5} ${b + 0.5} L${u} ${v} L${endX + (u - endX) * 0.31} ${endY + (v - endY) * 0.31}`}
          />
          <path transform={`translate(${endX} ${endY}) rotate(${angle})`} d="M0 0L-.37 -.27V.27Z" />
          {rank !== undefined && (
            <g transform={`translate(${u} ${v})`}>
              <circle r=".18" />
              <text textAnchor="middle" y=".07" fill="#111" fontSize=".2">
                {rank + 1}
              </text>
            </g>
          )}
        </g>
      </svg>
    )
  }
  const length = Math.hypot(d - b, c - a)
  const along = length > 2 ? length - 0.52 : length * 0.59
  const lateral = bend * 2 * (along / length) * (1 - along / length)
  const x = a + 0.5 + ((c - a) * along - (d - b) * lateral) / length
  const y = b + 0.5 + ((d - b) * along + (c - a) * lateral) / length
  return (
    <svg className="arrow" viewBox="0 0 8 8" aria-hidden>
      <g
        transform={
          'translate(' +
          (a + 0.5) +
          ' ' +
          (b + 0.5) +
          ') rotate(' +
          (Math.atan2(d - b, c - a) * 180) / Math.PI +
          ')'
        }
        fill={shade ?? '#51afff'}
        opacity=".92"
      >
        <path
          d={`M0 0 Q ${length / 2} ${bend} ${length - 0.19} ${bend * 0.28}`}
          stroke={shade ?? '#51afff'}
          strokeWidth=".117"
          fill="none"
          strokeLinecap="round"
        />
        <path
          transform={`translate(${length} 0) rotate(${(-Math.atan2(2 * bend, length) * 180) / Math.PI})`}
          d="M0 0L-.31 -.18V.18Z"
        />
      </g>
      {rank !== undefined && (
        <g transform={`translate(${x} ${y})`}>
          <circle r=".16" fill={shade ?? palette[rank]} stroke="#202032" strokeWidth=".02" />
          <text y=".069" fontSize=".2" fill="#11111b" textAnchor="middle" fontWeight="800">
            {rank + 1}
          </text>
        </g>
      )}
    </svg>
  )
}
export function Board({
  inputSide,
  fastPlay,
  flags,
  pending,queuedMoves=[],
  cancel,
  fen,
  bottom,
  last,
  arrow,
  colors,
  arrows,
  move,
  coords,
  dots,
  mark,
  bookMove,
  helpers = true,
  pieces,
  texture,
  lightSquare,
  darkSquare,
  reduced,
  theme,
}: BoardProps) {
  const flipped = bottom === 'b'
  const chess = useMemo(() => new Chess(fen), [fen])
  // Project queued destinations for input without changing the actual game position.
  const projected=useMemo(()=>{
    if(!inputSide||!pending)return chess
    const preview=new Chess(fen)
    for(const uci of [pending,...queuedMoves]){
      const from=uci.slice(0,2) as Square,to=uci.slice(2,4) as Square,p=preview.get(from)
      if(!p||p.color!==inputSide||preview.get(to)?.type==='k')break
      preview.remove(from)
      preview.put({color:p.color,type:(uci[4] as typeof p.type)||p.type},to)
    }
    return preview
  },[inputSide,pending,queuedMoves,fen,chess])
  const side = inputSide ?? chess.turn(),
    alt = useRef(false)
  function castle(from: Square, to: Square) {
    return (
      flags?.rook &&
      chess.get(from)?.type === 'k' &&
      chess.get(to)?.type === 'r' &&
      chess.get(to)?.color === side &&
      from[1] === to[1] &&
      from[0] === 'e' &&
      'ah'.includes(to[0])
    )
  }
  const squares = useMemo(
    () =>
      Array.from({ length: 64 }, (_, i) => {
        const k = flipped ? 63 - i : i
        return ('abcdefgh'[k % 8] + (8 - Math.floor(k / 8))) as Square
      }),
    [flipped],
  )
  const [sel, select] = useState<Square>(),
    [promotion, promote] = useState<string>()
  const drawing = useRef<Square | undefined>(undefined)
  const [marks, annotate] = useState<Record<string, string>>({})
  const ink = useRef('')
  useEffect(() => {
    annotate({})
  }, [fen])
  const Piece = {
    classic: Classic,
    soft: Soft,
    neo: Neo,
    pearl: Pearl,
    marble: Marble,
    walnut: Walnut,
    glacier: Glacier,
    regal: Regal,
  }[pieces ?? 'soft']
  const boardRef = useRef<HTMLDivElement>(null)
  const press = useRef<
    { id: number; from: Square; x: number; y: number; repeat: boolean; drag: boolean; destination?: boolean } | undefined
  >(undefined)
  const [drag, setDrag] = useState<{ from: Square; x: number; y: number }>()
  const lastPos = useRef(fen)
  useEffect(() => {
    if (last && lastPos.current !== fen) {
      let san = ''
      try {
        san = new Chess(lastPos.current).move(last).san
      } catch {}
      void clack(san)
    }
  }, [fen, last])
  const draggedTo = useRef<string>('')
  const [capture, fade] = useState<{ square: string; type: PieceSymbol; color: Color; id: string }>()
  useLayoutEffect(() => {
    fade(undefined)
    if (
      reduced ||
      !last ||
      lastPos.current === fen ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    const previous = new Chess(lastPos.current)
    let m
    try {
      m = previous.move(last)
    } catch {
      return
    }
    if (m.after !== fen) return
    const slide = (from: string, to: string) => {
      const element = boardRef.current?.querySelector(
        '[data-square="' + to + '"] .pieceWrap:not(.departing)',
      )
      const [x, y] = xy(from, flipped),
        [a, b] = xy(to, flipped)
      element?.animate?.(
        [
          { transform: 'translate(' + (x - a) * 100 + '%, ' + (y - b) * 100 + '%)', zIndex: 5 },
          { transform: 'translate(0,0)', zIndex: 5 },
        ],
        {
          duration: fastPlay ? Math.min(150,82+Math.hypot(x-a,y-b)*9) : Math.min(265, 145 + Math.hypot(x - a, y - b) * 18),
          easing: 'cubic-bezier(.22,.72,.26,1)',
        },
      )
    }
    if (draggedTo.current !== m.to) slide(m.from, m.to)
    if (m.isKingsideCastle()) slide('h' + m.to[1], 'f' + m.to[1])
    if (m.isQueensideCastle()) slide('a' + m.to[1], 'd' + m.to[1])
    if (m.captured) {
      fade({
        square: m.isEnPassant() ? m.to[0] + m.from[1] : m.to,
        type: m.captured,
        color: previous.turn(),
        id: fen,
      })
      const timeout = setTimeout(() => fade(undefined), fastPlay?110:240)
      return () => clearTimeout(timeout)
    }
  }, [fen, last, flipped])
  const legal = useMemo(() => (sel ? chess.moves({ square: sel, verbose: true }) : []), [sel, chess])
  const canMove = !!move
  useEffect(() => {
    select(undefined)
    promote(undefined)
    press.current = undefined
    setDrag(undefined)
    lastPos.current = fen
    draggedTo.current = ''
  }, [fen, flipped, canMove])
  function squareAt(x: number, y: number) {
    if(document.body.dataset.angle==='Perspective'){
      const square=document.elementFromPoint(x,y)?.closest<HTMLButtonElement>('[data-square]')
      if(square&&boardRef.current?.contains(square))return square.dataset.square as Square
    }
    const r = boardRef.current!.getBoundingClientRect()
    const col = Math.floor(((x - r.left) * 8) / r.width),
      row = Math.floor(((y - r.top) * 8) / r.height)
    return col < 0 || col > 7 || row < 0 || row > 7 ? undefined : squares[row * 8 + col]
  }
  function play(from: Square, to: Square) {
    if (castle(from, to)) to = ((to[0] === 'h' ? 'g' : 'c') + from[1]) as Square
    if (inputSide && side !== chess.turn()) {
      if (from === to || projected.get(to)?.color === side) return false
      if (projected.get(from)?.type === 'p' && '18'.includes(to[1])) {
        if (flags?.queen && !alt.current) move?.(from + to + 'q')
        else promote(from + to)
      } else move?.(from + to)
      select(undefined)
      return true
    }
    const found = chess.moves({ square: from, verbose: true }).find((m) => m.to === to)
    if (!found) {
      if (from !== to && chess.get(to)?.color !== chess.turn()) void clack('error')
      return false
    }
    if (found.promotion) {
      if (flags?.queen && !alt.current) move?.(from + to + 'q')
      else promote(from + to)
    } else move?.(from + to)
    select(undefined)
    return true
  }
  function tap(s: Square) {
    if (!move) return
    if (sel && play(sel, s)) return
    select(projected.get(s)?.color === side && s !== sel ? s : undefined)
  }
  function down(e: PointerEvent<HTMLButtonElement>, s: Square) {
    alt.current = e.altKey
    if (e.button === 2) {
      cancel?.()
      select(undefined)
      ink.current = e.shiftKey ? '#f04d59' : e.altKey ? '#419cff' : e.ctrlKey ? '#ffcf35' : '#efa820'
      drawing.current = s
      e.currentTarget.setPointerCapture(e.pointerId)
      return
    }
    // A pointer move is handled here. Avoid the browser focusing a partially
    // visible square and scrolling the document to reveal it.
    if (e.button === 0 && move && e.isPrimary) e.preventDefault()
    if (e.button === 0) annotate({})
    if (!move || e.button !== 0 || !e.isPrimary || promotion) return
    if (projected.get(s)?.color !== side || (sel && castle(sel, s))) {
      // Commit a destination on release so a cancelled tap never sends a move.
      e.currentTarget.setPointerCapture(e.pointerId)
      press.current = {id:e.pointerId,from:s,x:e.clientX,y:e.clientY,repeat:false,drag:false,destination:true}
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    press.current = { id: e.pointerId, from: s, x: e.clientX, y: e.clientY, repeat: s === sel, drag: false }
    select(s)
  }
  function moving(e: PointerEvent) {
    const p = press.current
    if (!p || e.pointerId !== p.id || !move) return
    if (p.destination) return
    if (!p.drag && Math.hypot(e.clientX - p.x, e.clientY - p.y) < (e.pointerType==='touch'?10:5)) return
    p.drag = true
    const rect = boardRef.current!.getBoundingClientRect()
    setDrag({ from: p.from, x: e.clientX - rect.left, y: e.clientY - rect.top })
  }
  function up(e: PointerEvent) {
    if (drawing.current && e.button === 2) {
      const to = squareAt(e.clientX, e.clientY),
        from = drawing.current
      drawing.current = undefined
      if (to) {
        const mark = from === to ? to : from + to
        const color = from===to && ink.current==='#efa820'?'rgba(230, 46, 63, 0.63)':ink.current
        annotate((items) => {
          const copy = { ...items }
          if (items[mark] === color) delete copy[mark]
          else copy[mark] = color
          return copy
        })
      }
      return
    }
    const p = press.current
    if (!p || p.id !== e.pointerId) return
    if (p.destination) {
      if (squareAt(e.clientX,e.clientY)===p.from) tap(p.from)
    } else if (p.drag) {
      const to = squareAt(e.clientX, e.clientY)
      alt.current = e.altKey
      if (to && play(p.from, to)) draggedTo.current = to
      else select(undefined)
    } else if (p.repeat) select(undefined)
    setDrag(undefined)
    press.current = undefined
  }
  const check = chess.isCheck()
  return (
    <div
      ref={boardRef}
      data-texture={texture}
      style={
        theme === 'custom'
          ? ({
              '--light': lightSquare ?? '#eeeed2',
              '--dark': darkSquare ?? '#769656',
            } as React.CSSProperties)
          : undefined
      }
      className={'board ' + theme + (coords?' labelled':'') + (canMove ? ' interactive' : '')}
      onPointerMove={moving}
      onPointerUp={up}
      onPointerCancel={(e) => {
        if (press.current && press.current.id!==e.pointerId) return
        drawing.current=undefined
        select(undefined)
        press.current = undefined
        setDrag(undefined)
      }}
      onContextMenu={(e) => e.preventDefault()}
      role="group" aria-label="Chessboard"
    >
      {squares.map((s, i) => {
        const p = chess.get(s),
          hasMove = legal.some((m) => m.to === s),
          dest = last?.slice(2, 4) === s
        const light = ((i % 8) + Math.floor(i / 8)) % 2 === 0
        return (
          <button
            key={s}
            aria-label={s + (p ? ' ' + colorName(p.color) + ' ' + pieceNames[p.type] : '')}
            data-square={s}
            style={
              marks[s]
                ? { boxShadow: 'inset 0 0 0 1.5cqw ' + marks[s], backgroundColor: marks[s] }
                : undefined
            }
            tabIndex={canMove ? 0 : -1}
            className={[
              'square',

              light ? 'light' : 'dark',
              dest || last?.slice(0, 2) === s ? 'last' : '',
              s === sel ? 'selected' : '',
              pending && [pending,...queuedMoves].some(m=>m.slice(0,2)===s||m.slice(2,4)===s) ? 'queued' : '',
              p?.type === 'k' && p.color === chess.turn() && check ? 'check' : '',
              hasMove || p?.color === side ? 'possible' : '',
            ].join(' ')}
            onPointerDown={(e) => down(e, s)}
            onClick={(e) => {
              if (!e.detail) tap(s)
            }}
          >
            {pending&&inputSide&&[pending,...queuedMoves].some(m=>m.slice(2,4)===s)&&projected.get(s)&&<span aria-hidden className="ghost12"><Piece {...projected.get(s)!}/></span>}
            {coords && i % 8 === 0 && <span className="rank">{s[1]}</span>}
            {coords && i >= 56 && <span className="file">{s[0]}</span>}
            {p && (
              <span className={'pieceWrap' + (drag?.from === s ? ' ghost' : '')}>
                <Piece {...p} />
              </span>
            )}
            {capture?.square === s && (
              <span aria-hidden="true" key={capture.id} className="pieceWrap departing">
                <Piece type={capture.type} color={capture.color} />
              </span>
            )}
            {hasMove && dots && <span className={p ? 'ring' : 'dot'} />}
            {dest && bookMove && (
              <span
                title="Book move"
                aria-label="Book move"
                className={'mark theoryMark' + (mark ? ' dual' : '')}
              >
                <BookOpen size="69%" strokeWidth={2.6} />
              </span>
            )}
            {dest && mark && (
              <span className="mark" style={{ backgroundColor: mark.color }}>
                {mark.label}
              </span>
            )}
          </button>
        )
      })}
      {drag && projected.get(drag.from) && (
        <div className="drag" style={{ left: drag.x, top: drag.y }}>
          <Piece {...projected.get(drag.from)!} />
        </div>
      )}
      {helpers &&
        !sel &&
        arrows
          ?.map((m, i) => (
            <Arrow
              key={m}
              uci={m}
              flip={flipped}
              rank={i}
              shade={colors?.[i] ?? palette[i]}
              bend={
                arrows.some((other, j) => {
                  if (i === j || m.slice(0, 2) !== other.slice(0, 2)) return false
                  const [x, y] = xy(m, false),
                    [a, b] = xy(m.slice(2), false),
                    [c, d] = xy(other.slice(2), false)
                  return (
                    (a - x) * (d - y) === (b - y) * (c - x) &&
                    Math.hypot(c - x, d - y) < Math.hypot(a - x, b - y)
                  )
                })
                  ? 0.63
                  : 0
              }
            />
          ))
          .reverse()}
      {Object.keys(marks)
        .filter((m) => m.length === 4)
        .map((m) => (
          <Arrow key={m} uci={m} flip={flipped} shade={marks[m]} />
        ))}
      {helpers && arrow && <Arrow uci={arrow} flip={flipped} />}
      {promotion && (
        <div className="promote" onClick={() => promote(undefined)}>
          <div>
            {(['q', 'r', 'b', 'n'] as PieceSymbol[]).map((t) => (
              <button
                key={t}
                aria-label={'Promote to ' + pieceNames[t]}
                onClick={() => move?.(promotion + t)}
              >
                <Piece type={t} color={side} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
