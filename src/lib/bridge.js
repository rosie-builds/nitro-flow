// Bridge to the Electron shell (when running as a desktop app) with a
// browser fallback so the exact same bundle runs as a PWA.

export const bridge = (typeof window !== 'undefined' && window.nitro) || null
export const isElectron = Boolean(bridge && bridge.isElectron)

export async function httpRequest ({ url, method = 'GET', headers = {}, body = null, allowSelfSigned = false }) {
  if (bridge) {
    const res = await bridge.request({ url, method, headers, body, allowSelfSigned })
    return res
  }
  // Browser / PWA path
  try {
    const res = await fetch(url, {
      method,
      headers,
      body,
      mode: 'cors',
      cache: 'no-store'
    })
    const text = await res.text()
    return { ok: res.ok, status: res.status, headers: {}, body: text }
  } catch (err) {
    return { ok: false, status: 0, error: 'CORS_OR_NETWORK', message: err.message }
  }
}

export async function saveTextFile (filename, content, filters) {
  if (bridge) return bridge.saveFile({ filename, content, filters })
  try {
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = filename
    document.body.appendChild(a)
    a.click()
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1500)
    return { ok: true, path: filename }
  } catch (err) {
    return { ok: false, message: err.message }
  }
}

export async function openJsonFile () {
  if (bridge) return bridge.readFile({})
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json,application/json'
    input.onchange = async () => {
      const file = input.files && input.files[0]
      if (!file) return resolve({ ok: false, canceled: true })
      resolve({ ok: true, path: file.name, content: await file.text() })
    }
    input.click()
  })
}

export async function notifyDesktop (title, body) {
  if (bridge) return bridge.notify({ title, body })
  try {
    if (typeof Notification === 'undefined') return { ok: false }
    if (Notification.permission === 'granted') {
      new Notification(title, { body })
      return { ok: true }
    }
    if (Notification.permission !== 'denied') {
      const perm = await Notification.requestPermission()
      if (perm === 'granted') {
        new Notification(title, { body })
        return { ok: true }
      }
    }
  } catch (err) {
    return { ok: false, message: err.message }
  }
  return { ok: false }
}

export function openExternal (url) {
  if (bridge) return bridge.openExternal(url)
  window.open(url, '_blank', 'noopener,noreferrer')
  return Promise.resolve({ ok: true })
}

export const appInfo = bridge ? () => bridge.appInfo() : async () => ({
  version: '1.0.0', platform: 'web', electron: null, chrome: navigator.userAgent
})
