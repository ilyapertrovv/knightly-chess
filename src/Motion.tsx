import { useLayoutEffect, useRef, type PointerEvent } from 'react'

function motion() {
  return (
    !document.querySelector('[data-still]') &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}
export function glow(e: PointerEvent<HTMLButtonElement>) {
  if (e.pointerType !== 'mouse' || !motion()) return
  const el = e.currentTarget,
    box = el.getBoundingClientRect()
  const x = e.clientX - box.left,
    y = e.clientY - box.top
  el.style.setProperty('--spotX', x + 'px')
  el.style.setProperty('--spotY', y + 'px')
  el.style.setProperty('--pullX', 6 * (x / box.width - 0.5) + 'px')
  el.style.setProperty('--pullY', 6 * (y / box.height - 0.5) + 'px')
}

export function Counter({ value }: { value: number | string }) {
  const ref = useRef<HTMLElement>(null)
  const current = useRef(0)
  useLayoutEffect(() => {
    const node = ref.current!,
      end = Number(value),
      start = current.current
    if (!motion() || !Number.isFinite(end) || start === end) {
      current.current = Number.isFinite(end) ? end : 0
      node.textContent = String(value)
      return
    }
    const begin = performance.now()
    let frame = 0
    function tick(time: number) {
      const t = Math.max(0, Math.min(1, (time - begin) / 360))
      current.current = start + (end - start) * (1 - (1 - t) ** 3)
      const n = Math.round(current.current)
      node.textContent =
        t === 1
          ? String(value)
          : (String(value).startsWith('+') && n > 0 ? '+' : '') + n
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    tick(begin)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return (
    <b ref={ref} aria-label={String(value)}>
      {value}
    </b>
  )
}

// Read the visible position before each change so a new sort can interrupt one in flight.
export function useCardLayout() {
  const grid = useRef<HTMLDivElement>(null)
  const before = useRef(new Map<string, DOMRect>())
  const running = useRef(new Map<Element, Animation>())
  function capture() {
    before.current.clear()
    if (motion())
      grid.current
        ?.querySelectorAll<HTMLElement>('[data-card]')
        .forEach((el) =>
          before.current.set(el.dataset.card!, el.getBoundingClientRect()),
        )
  }
  useLayoutEffect(() => {
    if (!before.current.size) return
    const cards = Array.from(
      grid.current!.querySelectorAll<HTMLElement>('[data-card]'),
    )
    for (const animation of running.current.values()) animation.cancel()
    running.current.clear()
    const rects = cards.map((el) => el.getBoundingClientRect())
    cards.forEach((el, i) => {
      const from = before.current.get(el.dataset.card!)
      if (!from || !motion()) return
      const x = from.left - rects[i].left,
        y = from.top - rects[i].top
      if (Math.abs(x) + Math.abs(y) < 1) return
      const anim = el.animate(
        [{ translate: x + 'px ' + y + 'px' }, { translate: '0 0' }],
        { duration: 270, easing: 'cubic-bezier(.22,.8,.25,1)' },
      )
      running.current.set(el, anim)
      anim.onfinish = () => running.current.delete(el)
    })
    before.current.clear()
  })
  return { grid, capture }
}
