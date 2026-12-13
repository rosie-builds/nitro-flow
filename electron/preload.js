'use strict'

const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('nitro', {
  isElectron: true,
  platform: process.platform,
  request: (payload) => ipcRenderer.invoke('nf:request', payload),
  storeKey: (key) => ipcRenderer.invoke('nf:store-key', { key }),
  loadKey: () => ipcRenderer.invoke('nf:load-key'),
  saveFile: (payload) => ipcRenderer.invoke('nf:save-file', payload),
  readFile: (payload) => ipcRenderer.invoke('nf:read-file', payload),
  notify: (payload) => ipcRenderer.invoke('nf:notify', payload),
  openExternal: (url) => ipcRenderer.invoke('nf:open-external', { url }),
  appInfo: () => ipcRenderer.invoke('nf:app-info')
})
