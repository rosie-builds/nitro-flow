import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { createClient, normalizeBase, ApiError } from './api.js'
import { createDemoClient } from './demo.js'
import { translator } from './i18n.js'
import { bridge, isElectron, notifyDesktop } from './bridge.js'

const STORE_KEY = 'nitro-flow.settings.v1'

const DEFAULTS = {
  serverUrl: '',
  apiKey: '',
  demo: false,
  lang: 'ar',
  allowSelfSigned: false,
  ai: { enabled: false, baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: '' },
  notifications: { enabled: true, interval: 45 },
  autoRefresh: true
}

function readStore () {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (!raw) return { ...DEFAULTS }
    const parsed = JSON.parse(raw)
    return {
      ...DEFAULTS,
      ...parsed,
      ai: { ...DEFAULTS.ai, ...(parsed.ai || {}) },
      notifications: { ...DEFAULTS.notifications, ...(parsed.notifications || {}) }
    }
  } catch {
    return { ...DEFAULTS }
  }
}

const Ctx = createContext(null)

export function AppProvider ({ children }) {
  const [settings, setSettings] = useState(readStore)
  const [client, setClient] = useState(null)
  const [connection, setConnection] = useState({ state: 'idle', error: null })
  const [toasts, setToasts] = useState([])
  const [notifications, setNotifications] = useState([])
  const [unread, setUnread] = useState(0)
  const seenFailures = useRef(null)
  const toastId = useRef(0)

  const t = useMemo(() => translator(settings.lang), [settings.lang])
  const dir = settings.lang === 'ar' ? 'rtl' : 'ltr'

  // Apply document language / direction
  useEffect(() => {
    document.documentElement.lang = settings.lang
    document.documentElement.dir = dir
  }, [settings.lang, dir])

  // Restore the API key from the OS keychain when running as a desktop app
  useEffect(() => {
    let alive = true
    ;(async () => {
      if (bridge) {
        const res = await bridge.loadKey()
        if (alive && res && res.key) {
          setSettings((s) => ({ ...s, apiKey: res.key }))
        }
      }
    })()
    return () => { alive = false }
  }, [])

  // Persist settings (the key is also mirrored into safeStorage on desktop)
  useEffect(() => {
    try {
      const { apiKey, ...rest } = settings
      localStorage.setItem(STORE_KEY, JSON.stringify({ ...rest, apiKey: settings.demo ? '' : apiKey }))
    } catch { /* storage full / private mode */ }
    if (bridge) bridge.storeKey(settings.apiKey || '')
  }, [settings])

  const toast = useCallback((message, kind = 'info', ms = 3800) => {
    const id = ++toastId.current
    setToasts((list) => [...list, { id, message, kind }])
    setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), ms)
  }, [])

  const connect = useCallback(async (next) => {
    const merged = { ...settings, ...next }
    if (merged.demo) {
      const demoClient = createDemoClient()
      setClient(demoClient)
      setConnection({ state: 'connected', error: null, demo: true })
      setSettings(merged)
      seenFailures.current = null
      return { ok: true }
    }
    const base = normalizeBase(merged.serverUrl)
    if (!base) {
      setConnection({ state: 'error', error: 'invalid_url' })
      return { ok: false, error: 'invalid_url' }
    }
    setConnection({ state: 'connecting', error: null })
    const candidate = createClient({ baseUrl: base, apiKey: merged.apiKey, allowSelfSigned: merged.allowSelfSigned })
    try {
      await candidate.ping()
      setClient(candidate)
      setSettings({ ...merged, serverUrl: base })
      setConnection({ state: 'connected', error: null })
      seenFailures.current = null
      return { ok: true }
    } catch (err) {
      const code = err.status === 401 || err.status === 403 ? 'auth' : (err.message || 'network')
      setConnection({ state: 'error', error: code, status: err.status, detail: err.detail })
      return { ok: false, error: code, status: err.status }
    }
  }, [settings])

  // Auto-connect on boot when credentials already exist
  useEffect(() => {
    const stored = readStore()
    if (stored.demo) {
      connect({ demo: true, serverUrl: '', apiKey: '' })
    } else if (stored.serverUrl && stored.apiKey) {
      connect({})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const disconnect = useCallback(() => {
    setClient(null)
    setConnection({ state: 'idle', error: null })
    setSettings((s) => ({ ...s, demo: false, serverUrl: '', apiKey: '' }))
    if (bridge) bridge.storeKey('')
  }, [])

  const updateSettings = useCallback((patch) => {
    setSettings((s) => ({ ...s, ...patch }))
  }, [])

  const updateAi = useCallback((patch) => {
    setSettings((s) => ({ ...s, ai: { ...s.ai, ...patch } }))
  }, [])

  const updateNotifications = useCallback((patch) => {
    setSettings((s) => ({ ...s, notifications: { ...s.notifications, ...patch } }))
  }, [])

  // Failure watch — polls for new error executions and raises notifications
  useEffect(() => {
    if (!client || !settings.notifications.enabled) return
    let alive = true
    let timer = null

    const check = async () => {
      try {
        const res = await client.executions.list({ status: 'error', limit: 10 })
        if (!alive) return
        const list = res.data || []
        const ids = list.map((e) => String(e.id))
        if (seenFailures.current === null) {
          seenFailures.current = new Set(ids)
        } else {
          const fresh = list.filter((e) => !seenFailures.current.has(String(e.id)))
          if (fresh.length) {
            fresh.forEach((e) => seenFailures.current.add(String(e.id)))
            const first = fresh[0]
            const label = first.workflowName || ('#' + first.id)
            const title = settings.lang === 'ar' ? 'وركفلو فشل' : 'Workflow failed'
            const body = settings.lang === 'ar'
              ? `${label} — ${first.errorMessage || 'خطأ في التنفيذ'}`
              : `${label} — ${first.errorMessage || 'execution error'}`
            notifyDesktop(title, body)
            setNotifications((prev) => [
              ...fresh.map((e) => ({
                id: 'n-' + e.id,
                executionId: e.id,
                workflowName: e.workflowName,
                message: e.errorMessage || '',
                at: e.startedAt || new Date().toISOString()
              })),
              ...prev
            ].slice(0, 60))
            setUnread((u) => u + fresh.length)
            toast(body, 'error', 6000)
          }
        }
      } catch {
        /* server hiccup — keep watching */
      }
    }

    check()
    timer = setInterval(check, Math.max(15, settings.notifications.interval) * 1000)
    return () => { alive = false; clearInterval(timer) }
  }, [client, settings.notifications.enabled, settings.notifications.interval, settings.lang, toast])

  const markNotificationsRead = useCallback(() => setUnread(0), [])
  const clearNotifications = useCallback(() => { setNotifications([]); setUnread(0) }, [])

  const value = {
    settings, t, dir, lang: settings.lang,
    client, connection,
    connect, disconnect, updateSettings, updateAi, updateNotifications,
    toast, toasts,
    notifications, unread, markNotificationsRead, clearNotifications,
    isElectron
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp () {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useApp outside provider')
  return ctx
}

export { ApiError }
