import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('openbillable', {
  platform: process.platform,
  call: (method: string, ...args: unknown[]) => ipcRenderer.invoke('api', method, args),
  onAway: (callback: (prompt: unknown) => void) => ipcRenderer.on('away', (_event, prompt) => callback(prompt)),
})
