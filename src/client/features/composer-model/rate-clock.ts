let now = Date.now()
let timer: ReturnType<typeof setInterval> | null = null
const listeners = new Set<() => void>()

function announce() {
  for (const listener of listeners) listener()
}

export function rateNow() {
  return now
}

export function subscribeRateClock(listener: () => void) {
  listeners.add(listener)
  if (timer === null) {
    timer = setInterval(() => {
      const next = Date.now()
      if (Math.floor(next / 60_000) === Math.floor(now / 60_000)) return
      now = next
      announce()
    }, 15_000)
    ;(timer as ReturnType<typeof setInterval> & { unref?: () => void }).unref?.()
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0 && timer !== null) {
      clearInterval(timer)
      timer = null
    }
  }
}
