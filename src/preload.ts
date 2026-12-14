import { contextBridge, ipcRenderer, webUtils } from 'electron'

contextBridge.exposeInMainWorld('openbillable', {
  platform: process.platform,
  pathForFile: (file: File) => webUtils.getPathForFile(file),
  call: (method: string, ...args: unknown[]) => ipcRenderer.invoke('api', method, args),
  onAway: (callback: (prompt: unknown) => void) => ipcRenderer.on('away', (_event, prompt) => callback(prompt)),
})
