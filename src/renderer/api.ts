import type { AwayPrompt } from '../shared/types'
import type { Handlers } from '../main/monitor'

declare global {
  interface Window {
    openbillable: {
      platform: string
      pathForFile(file: File): string
      call(method: string, ...args: unknown[]): Promise<unknown>
      onAway(callback: (prompt: AwayPrompt | null) => void): void
    }
  }
}

type Client = { [K in keyof Handlers]: (...args: Parameters<Handlers[K]>) => Promise<ReturnType<Handlers[K]>> }

export const api = new Proxy({} as Client, {
  get: (_target, method: string) => (...args: unknown[]) => window.openbillable.call(method, ...args),
})
