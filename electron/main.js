'use strict'

const { app, BrowserWindow, ipcMain, dialog, shell, Notification, safeStorage, Menu, nativeTheme } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const http = require('node:http')
const https = require('node:https')
const { URL } = require('node:url')

const isDev = process.env.NF_DEV === '1'
let mainWindow = null

function userDataFile (name) {
  return path.join(app.getPath('userData'), name)
}

/* ------------------------------------------------------------------ *
 * Window
 * ------------------------------------------------------------------ */
function createWindow () {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1040,
    minHeight: 660,
    show: false,
    backgroundColor: '#070A12',
    title: 'Nitro Flow',
    autoHideMenuBar: true,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'hidden',
    titleBarOverlay: process.platform === 'win32'
      ? { color: '#080B13', symbolColor: '#93A4BF', height: 40 }
      : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false
    }
  })

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }

  mainWindow.once('ready-to-show', () => mainWindow.show())

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })

  mainWindow.on('closed', () => { mainWindow = null })
}

app.whenReady().then(() => {
  nativeTheme.themeSource = 'dark'
  buildMenu()
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

function buildMenu () {
  const template = [
    {
      label: 'Nitro Flow',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'n8n API documentation',
          click: () => shell.openExternal('https://docs.n8n.io/connect/n8n-api/')
        },
        {
          label: 'About Nitro Flow',
          click: () => {
            dialog.showMessageBox({
              type: 'info',
              title: 'Nitro Flow',
              message: 'Nitro Flow ' + app.getVersion(),
              detail: 'A professional console for your n8n server.\nDesktop + PWA, Arabic/English, AI workflow builder.\n\nElectron ' + process.versions.electron + ' · Chromium ' + process.versions.chrome
            })
          }
        }
      ]
    }
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

/* ------------------------------------------------------------------ *
 * HTTP bridge — the renderer never talks to the network directly,
 * so there is no CORS and self-signed certificates can be allowed.
 * ------------------------------------------------------------------ */
ipcMain.handle('nf:request', async (_event, payload) => {
  const {
    url, method = 'GET', headers = {}, body = null,
    allowSelfSigned = false, timeout = 30000
  } = payload || {}

  let target
  try {
    target = new URL(url)
  } catch (err) {
    return { ok: false, status: 0, error: 'BAD_URL', message: 'Invalid URL: ' + url }
  }

  const mod = target.protocol === 'https:' ? https : http
  const bodyBuf = body == null ? null : Buffer.from(String(body), 'utf8')

  const finalHeaders = Object.assign({}, headers)
  if (bodyBuf) finalHeaders['content-length'] = String(bodyBuf.length)

  return new Promise((resolve) => {
    const req = mod.request(
      {
        protocol: target.protocol,
        hostname: target.hostname,
        port: target.port || (target.protocol === 'https:' ? 443 : 80),
        path: target.pathname + target.search,
        method,
        headers: finalHeaders,
        rejectUnauthorized: !allowSelfSigned,
        servername: target.hostname
      },
      (res) => {
        const chunks = []
        res.on('data', (c) => chunks.push(c))
        res.on('end', () => {
          resolve({
            ok: res.statusCode >= 200 && res.statusCode < 300,
            status: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8')
          })
        })
      }
    )
    req.setTimeout(timeout, () => {
      req.destroy(Object.assign(new Error('TIMEOUT'), { code: 'ETIMEDOUT' }))
    })
    req.on('error', (err) => {
      resolve({
        ok: false,
        status: 0,
        error: err.code || 'NETWORK_ERROR',
        message: err.message
      })
    })
    if (bodyBuf) req.write(bodyBuf)
    req.end()
  })
})

/* ------------------------------------------------------------------ *
 * Secret storage for the API key (DPAPI / Keychain via safeStorage)
 * ------------------------------------------------------------------ */
ipcMain.handle('nf:store-key', (_event, { key }) => {
  try {
    const file = userDataFile('secret.json')
    if (!key) {
      if (fs.existsSync(file)) fs.unlinkSync(file)
      return { ok: true, cleared: true }
    }
    if (safeStorage.isEncryptionAvailable()) {
      const enc = safeStorage.encryptString(String(key)).toString('base64')
      fs.writeFileSync(file, JSON.stringify({ v: 1, enc }), { mode: 0o600 })
      return { ok: true, encrypted: true }
    }
    fs.writeFileSync(file, JSON.stringify({ v: 1, plain: String(key) }), { mode: 0o600 })
    return { ok: true, encrypted: false }
  } catch (err) {
    return { ok: false, message: err.message }
  }
})

ipcMain.handle('nf:load-key', () => {
  try {
    const file = userDataFile('secret.json')
    if (!fs.existsSync(file)) return { ok: true, key: null }
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (raw.enc) {
      if (!safeStorage.isEncryptionAvailable()) return { ok: true, key: null }
      return { ok: true, key: safeStorage.decryptString(Buffer.from(raw.enc, 'base64')) }
    }
    return { ok: true, key: raw.plain || null }
  } catch (err) {
    return { ok: false, message: err.message, key: null }
  }
})

/* ------------------------------------------------------------------ *
 * Files, notifications, links
 * ------------------------------------------------------------------ */
ipcMain.handle('nf:save-file', async (_event, { filename, content, filters }) => {
  try {
    const res = await dialog.showSaveDialog(mainWindow, {
      defaultPath: filename || 'workflow.json',
      filters: filters || [{ name: 'JSON', extensions: ['json'] }]
    })
    if (res.canceled || !res.filePath) return { ok: false, canceled: true }
    fs.writeFileSync(res.filePath, content, 'utf8')
    return { ok: true, path: res.filePath }
  } catch (err) {
    return { ok: false, message: err.message }
  }
})

ipcMain.handle('nf:read-file', async (_event, { filters }) => {
  try {
    const res = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile'],
      filters: filters || [{ name: 'JSON', extensions: ['json'] }]
    })
    if (res.canceled || !res.filePaths.length) return { ok: false, canceled: true }
    const content = fs.readFileSync(res.filePaths[0], 'utf8')
    return { ok: true, path: res.filePaths[0], content }
  } catch (err) {
    return { ok: false, message: err.message }
  }
})

ipcMain.handle('nf:notify', (_event, { title, body }) => {
  if (!Notification.isSupported()) return { ok: false }
  const n = new Notification({ title, body, silent: false })
  n.on('click', () => {
    if (mainWindow) { mainWindow.show(); mainWindow.focus() }
  })
  n.show()
  return { ok: true }
})

ipcMain.handle('nf:open-external', (_event, { url }) => {
  if (/^https?:/.test(url)) shell.openExternal(url)
  return { ok: true }
})

ipcMain.handle('nf:app-info', () => ({
  version: app.getVersion(),
  electron: process.versions.electron,
  chrome: process.versions.chrome,
  platform: process.platform,
  userData: app.getPath('userData')
}))
