export interface PortCall {
  readonly method: string
  readonly args: readonly unknown[]
}

export interface RecordingPort<Port extends object> {
  readonly port: Port
  readonly calls: readonly PortCall[]
  clear(): void
}

/**
 * An in-memory port kept whole enough for tests: methods run against the
 * supplied implementation while every call is recorded in invocation order.
 */
export function recordingPort<Port extends object>(implementation: Port): RecordingPort<Port> {
  const calls: PortCall[] = []
  const port = new Proxy(implementation, {
    get(target, property, receiver) {
      const value = Reflect.get(target, property, receiver)
      if (typeof value !== 'function') return value
      return (...args: unknown[]) => {
        calls.push({ method: String(property), args })
        return Reflect.apply(value, target, args)
      }
    },
  })
  return {
    port,
    calls,
    clear() {
      calls.length = 0
    },
  }
}
