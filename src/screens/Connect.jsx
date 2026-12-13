import React, { useState } from 'react'
import { useApp } from '../lib/store.jsx'
import { Icon, LogoMark } from '../components/icons.jsx'
import { Switch } from '../components/ui.jsx'
import { normalizeBase } from '../lib/api.js'
import { openExternal } from '../lib/bridge.js'

function Art () {
  return (
    <svg viewBox="0 0 520 420" fill="none">
      <defs>
        <linearGradient id="nf-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7C5CFF" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
        <linearGradient id="nf-line" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#7C5CFF" stopOpacity="0.15" />
          <stop offset="50%" stopColor="#7C5CFF" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.15" />
        </linearGradient>
        <filter id="nf-glow"><feGaussianBlur stdDeviation="6" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>

      <path d="M60 210h90M240 210h90M330 210h130" stroke="url(#nf-line)" strokeWidth="1.5" />
      <path d="M150 210c40 0 30-90 90-90M150 210c40 0 30 90 90 90" stroke="url(#nf-line)" strokeWidth="1.2" strokeDasharray="4 6" />
      <path d="M330 120c30 0 20 90 90 90" stroke="url(#nf-line)" strokeWidth="1.2" strokeDasharray="4 6" />

      <g filter="url(#nf-glow)">
        <rect x="60" y="188" width="90" height="44" rx="12" fill="#0E1422" stroke="url(#nf-g)" strokeWidth="1.4" />
        <text x="105" y="215" textAnchor="middle" fill="#C7D2FE" fontSize="11" fontFamily="Inter, sans-serif">webhook</text>
      </g>
      <rect x="240" y="188" width="90" height="44" rx="12" fill="#0E1422" stroke="rgba(148,163,184,.28)" />
      <text x="285" y="215" textAnchor="middle" fill="#94A3B8" fontSize="11" fontFamily="Inter, sans-serif">IF</text>

      <g>
        <rect x="420" y="188" width="80" height="44" rx="12" fill="#0E1422" stroke="rgba(52,211,153,.5)" />
        <text x="460" y="215" textAnchor="middle" fill="#6EE7B7" fontSize="11" fontFamily="Inter, sans-serif">WhatsApp</text>
      </g>
      <rect x="250" y="70" width="80" height="44" rx="12" fill="#0E1422" stroke="rgba(124,92,255,.45)" />
      <text x="290" y="97" textAnchor="middle" fill="#C4B5FD" fontSize="11" fontFamily="Inter, sans-serif">Sheets</text>
      <rect x="250" y="306" width="80" height="44" rx="12" fill="#0E1422" stroke="rgba(248,113,113,.4)" />
      <text x="290" y="333" textAnchor="middle" fill="#FCA5A5" fontSize="11" fontFamily="Inter, sans-serif">Alert</text>

      <circle cx="150" cy="210" r="3" fill="#22D3EE" />
      <circle cx="330" cy="210" r="3" fill="#7C5CFF" />
      <circle cx="420" cy="210" r="3" fill="#34D399" />
      <circle cx="240" cy="210" r="2.5" fill="#7C5CFF" opacity="0.7" />

      <text x="60" y="386" fill="#475569" fontSize="10.5" fontFamily="JetBrains Mono, monospace">nitro-flow · n8n console</text>
    </svg>
  )
}

export default function Connect () {
  const { t, connect, connection, settings, updateSettings } = useApp()
  const [serverUrl, setServerUrl] = useState(settings.serverUrl || '')
  const [apiKey, setApiKey] = useState(settings.apiKey || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const errorText = (code) => {
    if (code === 'auth') return t('err_auth')
    if (code === 'certificate') return t('err_cert')
    if (code === 'dns') return t('err_dns')
    if (code === 'refused') return t('err_refused')
    if (code === 'invalid_url') return t('server_hint')
    return t('err_network')
  }

  const submit = async (e) => {
    e?.preventDefault()
    setBusy(true)
    setError(null)
    const res = await connect({ serverUrl: normalizeBase(serverUrl), apiKey, demo: false })
    setBusy(false)
    if (!res.ok) setError(res.error || 'network')
  }

  return (
    <div className="app-shell">
      <div className="connect-wrap" style={{ width: '100%' }}>
        <div className="connect-form">
          <div className="connect-card">
            <div className="row" style={{ marginBottom: 18 }}>
              <LogoMark size={38} />
              <div>
                <div className="brand-name" style={{ fontSize: 18 }}>Nitro Flow</div>
                <div className="brand-sub">n8n console · desktop + pwa</div>
              </div>
            </div>

            <h1>{t('connect_title')}</h1>
            <p className="lead">{t('connect_sub')}</p>

            <form onSubmit={submit} className="stack">
              <div className="field">
                <label>{t('server_url')}</label>
                <input
                  className="input ltr"
                  placeholder={t('server_hint')}
                  value={serverUrl}
                  onChange={(e) => setServerUrl(e.target.value)}
                  spellCheck={false}
                  autoComplete="off"
                />
              </div>
              <div className="field">
                <label>{t('api_key')}</label>
                <input
                  className="input ltr"
                  type="password"
                  placeholder="n8n_api_••••••••••••••••"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  spellCheck={false}
                  autoComplete="off"
                />
              </div>

              <div className="row between" style={{ marginTop: 2 }}>
                <Switch
                  checked={settings.allowSelfSigned}
                  onChange={(v) => updateSettings({ allowSelfSigned: v })}
                  label={t('allow_self_signed')}
                />
              </div>

              {error ? (
                <div className="form-error">
                  <Icon name="alert" size={15} style={{ marginTop: 1 }} />
                  <span>{errorText(error)}</span>
                </div>
              ) : null}

              <button className="btn btn-primary btn-block" type="submit" disabled={busy || !serverUrl || !apiKey} style={{ height: 40, marginTop: 4 }}>
                {busy ? <><span className="spinner" />{t('connecting')}</> : <><Icon name="bolt" />{t('connect_btn')}</>}
              </button>

              <button
                type="button"
                className="btn btn-block"
                onClick={() => connect({ demo: true, serverUrl: '', apiKey: '' })}
                style={{ height: 38 }}
              >
                <Icon name="eye" />{t('demo_btn')}
              </button>
              <div className="hint" style={{ textAlign: 'center' }}>{t('demo_hint')}</div>
            </form>

            <div className="steps-help">
              <div className="h"><span className="n">1</span><span><b>n8n → Settings → n8n API</b> — اعمل مفتاح جديد</span></div>
              <div className="h"><span className="n">2</span><span>اختار الصلاحيات: <span className="mono">workflow:list,read,create,update,delete,activate</span> و<span className="mono"> execution:list,read</span></span></div>
              <div className="h"><span className="n">3</span><span>الصق العنوان والمفتاح هنا. لو السيرفر لسه مش جاهز، حزمة التنصيب في مجلد <span className="mono">server-kit</span>.</span></div>
            </div>

            <button className="btn btn-ghost btn-sm" style={{ marginTop: 14 }} onClick={() => openExternal('https://docs.n8n.io/connect/n8n-api/')}>
              <Icon name="book" size={13} />n8n API docs
            </button>
          </div>
        </div>

        <div className="connect-art">
          <Art />
          <div className="art-caption">
            {t('tagline')}
          </div>
        </div>
      </div>
    </div>
  )
}
