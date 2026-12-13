export function fmtDate (iso, lang = 'ar') {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
  })
}

export function fmtTime (iso, lang = 'ar') {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleTimeString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export function fmtRelative (iso, lang = 'ar') {
  if (!iso) return '—'
  const diff = Date.now() - new Date(iso).getTime()
  if (Number.isNaN(diff)) return '—'
  const s = Math.round(diff / 1000)
  const ar = lang === 'ar'
  if (s < 45) return ar ? 'الآن' : 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return ar ? `من ${m} دقيقة` : `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return ar ? `من ${h} ساعة` : `${h}h ago`
  const d = Math.round(h / 24)
  if (d < 30) return ar ? `من ${d} يوم` : `${d}d ago`
  return fmtDate(iso, lang)
}

export function fmtDuration (ms) {
  if (ms == null) return '—'
  if (ms < 1000) return ms + ' ms'
  const s = ms / 1000
  if (s < 60) return s.toFixed(s < 10 ? 2 : 1) + ' s'
  const m = Math.floor(s / 60)
  const rest = Math.round(s % 60)
  return m + 'm ' + rest + 's'
}

export function fmtNumber (value, lang = 'ar') {
  if (value == null) return '0'
  return new Intl.NumberFormat('en-US').format(value)
}

export function fmtBytes (bytes) {
  if (!bytes) return '—'
  const units = ['B', 'KB', 'MB']
  let i = 0
  let v = bytes
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++ }
  return v.toFixed(v < 10 && i > 0 ? 1 : 0) + ' ' + units[i]
}

export function shortId (id, len = 6) {
  const s = String(id || '')
  return s.length > len ? s.slice(-len) : s
}

export function nodeTypeLabel (type = '') {
  return String(type).replace(/^@n8n\/n8n-nodes-langchain\./, '').replace(/^n8n-nodes-base\./, '').replace(/\./g, ' ')
}
