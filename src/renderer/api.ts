import type { Api } from '../main/api'

declare global {
  interface Window {
    openbillable: {
      platform: string
      call(method: string, ...args: unknown[]): Promise<unknown>
    }
  }
}

type Client = { [K in keyof Api]: (...args: Parameters<Api[K]>) => Promise<ReturnType<Api[K]>> }

export const api = new Proxy({} as Client, {
  get: (_target, method: string) => (...args: unknown[]) => window.openbillable.call(method, ...args),
})
