import { httpRequest } from './bridge.js'

export class ApiError extends Error {
  constructor (message, status, payload) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.payload = payload
  }
}

/** Accepts "myserver.com", "https://x.tld/", "https://x.tld/api/v1" → "https://x.tld" */
export function normalizeBase (input) {
  let raw = String(input || '').trim()
  if (!raw) return ''
  if (!/^https?:\/\//i.test(raw)) raw = 'https://' + raw
  raw = raw.replace(/\/+$/, '')
  raw = raw.replace(/\/api\/v1$/i, '')
  raw = raw.replace(/\/rest$/i, '')
  return raw
}

function qs (params) {
  const parts = []
  for (const [k, v] of Object.entries(params || {})) {
    if (v === undefined || v === null || v === '') continue
    parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(v))
  }
  return parts.length ? '?' + parts.join('&') : ''
}

function parseBody (text) {
  if (!text) return null
  try { return JSON.parse(text) } catch { return { raw: text } }
}

export function createClient ({ baseUrl, apiKey, allowSelfSigned = false }) {
  const base = normalizeBase(baseUrl)

  async function request (path, { method = 'GET', body, query } = {}) {
    const url = base + '/api/v1' + path + qs(query)
    const headers = { 'Accept': 'application/json' }
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (apiKey) headers['X-N8N-API-KEY'] = apiKey

    const res = await httpRequest({
      url,
      method,
      headers,
      body: body === undefined ? null : JSON.stringify(body),
      allowSelfSigned
    })

    if (res.status === 0) {
      const msg = res.error === 'CERT_HAS_EXPIRED' || res.error === 'DEPTH_ZERO_SELF_SIGNED_CERT' || res.error === 'SELF_SIGNED_CERT_IN_CHAIN'
        ? 'certificate'
        : res.error === 'ENOTFOUND'
          ? 'dns'
          : res.error === 'ECONNREFUSED'
            ? 'refused'
            : 'network'
      throw new ApiError(msg, 0, res)
    }

    const payload = parseBody(res.body)
    if (!res.ok) {
      const message = (payload && (payload.message || payload.error)) || ('HTTP ' + res.status)
      const err = new ApiError(message, res.status, payload)
      err.detail = payload
      throw err
    }
    return payload
  }

  const api = {
    base,
    request,

    async ping () {
      const data = await request('/workflows', { query: { limit: 1 } })
      return { ok: true, count: Array.isArray(data.data) ? data.data.length : 0, hasMore: Boolean(data.nextCursor) }
    },

    workflows: {
      list: (params = {}) => request('/workflows', { query: params }),
      get: (id) => request('/workflows/' + encodeURIComponent(id)),
      create: (wf) => request('/workflows', { method: 'POST', body: wf }),
      update: (id, wf) => request('/workflows/' + encodeURIComponent(id), { method: 'PUT', body: wf }),
      remove: (id) => request('/workflows/' + encodeURIComponent(id), { method: 'DELETE' }),
      publish: (id, body = {}) => request('/workflows/' + encodeURIComponent(id) + '/publish', { method: 'POST', body }),
      unpublish: (id, body = {}) => request('/workflows/' + encodeURIComponent(id) + '/unpublish', { method: 'POST', body }),
      activate: (id) => request('/workflows/' + encodeURIComponent(id) + '/activate', { method: 'POST', body: {} }),
      deactivate: (id) => request('/workflows/' + encodeURIComponent(id) + '/deactivate', { method: 'POST', body: {} }),
      archive: (id) => request('/workflows/' + encodeURIComponent(id) + '/archive', { method: 'POST', body: {} }),
      unarchive: (id) => request('/workflows/' + encodeURIComponent(id) + '/unarchive', { method: 'POST', body: {} }),
      run: (id, body = {}) => request('/workflows/' + encodeURIComponent(id) + '/run', { method: 'POST', body }),
      tags: (id) => request('/workflows/' + encodeURIComponent(id) + '/tags')
    },

    executions: {
      list: (params = {}) => request('/executions', { query: params }),
      get: (id, includeData = true) => request('/executions/' + encodeURIComponent(id), { query: { includeData: String(includeData) } }),
      remove: (id) => request('/executions/' + encodeURIComponent(id), { method: 'DELETE' }),
      retry: (id, body = {}) => request('/executions/' + encodeURIComponent(id) + '/retry', { method: 'POST', body }),
      stop: (id) => request('/executions/' + encodeURIComponent(id) + '/stop', { method: 'POST', body: {} })
    },

    tags: {
      list: () => request('/tags', { query: { limit: 100 } })
    },

    /** Publish, falling back to the deprecated activate endpoint on older n8n. */
    async setActive (id, active) {
      if (active) {
        try {
          return await api.workflows.publish(id, {})
        } catch (err) {
          if (err.status === 404 || err.status === 405) return api.workflows.activate(id)
          throw err
        }
      }
      try {
        return await api.workflows.unpublish(id, {})
      } catch (err) {
        if (err.status === 404 || err.status === 405) return api.workflows.deactivate(id)
        throw err
      }
    }
  }

  return api
}
