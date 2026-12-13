import React, { useState } from 'react'
import { useApp } from '../lib/store.jsx'
import { Icon } from '../components/icons.jsx'
import { Switch } from '../components/ui.jsx'
import { normalizeBase } from '../lib/api.js'
import { testAI } from '../ai/llm.js'
import { appInfo, openExternal } from '../lib/bridge.js'

const PRESETS = [
  { id: 'openai', label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { id: 'groq', label: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile' },
  { id: 'openrouter', label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini' },
  { id: 'ollama', label: 'Ollama (local)', baseUrl: 'http://localhost:11434/v1', model: 'llama3.1' },
  { id: 'custom', label: 'Custom', baseUrl: '', model: '' }
]

function Section ({ icon, title, children, desc }) {
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-head">
        <Icon name={icon} size={15} style={{ color: 'var(--text-3)' }} />
        <h3>{title}</h3>
      </div>
      <div className="card-body stack">
        {desc ? <div className="hint">{desc}</div> : null}
        {children}
      </div>
    </div>
  )
}

export default function Settings () {
  const { t, settings, updateSettings, updateAi, updateNotifications, connect, disconnect, connection, client, toast, lang } = useApp()
  const [url, setUrl] = useState(settings.serverUrl)
  const [key, setKey] = useState(settings.apiKey)
  const [testing, setTesting] = useState(false)
  const [aiTesting, setAiTesting] = useState(false)
  const [info, setInfo] = useState(null)

  React.useEffect(() => { appInfo().then(setInfo) }, [])

  const testConnection = async () => {
    setTesting(true)
    const res = await connect({ serverUrl: normalizeBase(url), apiKey: key, demo: false })
    setTesting(false)
    toast(res.ok ? t('test_ok') : t('test_fail'), res.ok ? 'success' : 'error')
  }

  const runAiTest = async () => {
    setAiTesting(true)
    try {
      await testAI(settings.ai)
      toast(t('ai_test_ok'), 'success')
    } catch (err) {
      toast(String(err.message), 'error')
    } finally {
      setAiTesting(false)
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h2>{t('settings_title')}</h2>
          <p>{t('settings_sub')}</p>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', alignItems: 'start' }}>
        <div>
          <Section icon="server" title={t('sec_connection')} desc={connection.demo ? t('demo_mode') : (client && client.base)}>
            <div className="field">
              <label>{t('server_url')}</label>
              <input className="input ltr" value={url} onChange={(e) => setUrl(e.target.value)} placeholder={t('server_hint')} spellCheck={false} />
            </div>
            <div className="field">
              <label>{t('api_key')}</label>
              <input className="input ltr" type="password" value={key} onChange={(e) => setKey(e.target.value)} spellCheck={false} />
            </div>
            <Switch checked={settings.allowSelfSigned} onChange={(v) => updateSettings({ allowSelfSigned: v })} label={t('allow_self_signed')} />
            <div className="row">
              <button className="btn" onClick={testConnection} disabled={testing || !url}>
                {testing ? <span className="spinner" /> : <Icon name="bolt" />}{t('test_btn')}
              </button>
              <button className="btn btn-ghost" onClick={disconnect}>{t('disconnect')}</button>
            </div>
          </Section>

          <Section icon="bell" title={t('sec_notifications')}>
            <Switch
              checked={settings.notifications.enabled}
              onChange={(v) => updateNotifications({ enabled: v })}
              label={t('notif_enable')}
            />
            <div className="field">
              <label>{t('notif_interval')}</label>
              <input
                className="input ltr"
                type="number"
                min={15}
                max={600}
                value={settings.notifications.interval}
                onChange={(e) => updateNotifications({ interval: Math.max(15, Number(e.target.value) || 45) })}
                style={{ maxWidth: 140 }}
              />
            </div>
            <Switch checked={settings.autoRefresh} onChange={(v) => updateSettings({ autoRefresh: v })} label={t('refresh_every') + ' 30 ' + t('seconds')} />
          </Section>
        </div>

        <div>
          <Section icon="spark" title={t('sec_ai')} desc={t('ai_model_hint')}>
            <Switch checked={settings.ai.enabled} onChange={(v) => updateAi({ enabled: v })} label={t('ai_enable')} />
            <div className="row wrap">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  className={'chip' + (settings.ai.baseUrl === p.baseUrl ? ' on' : '')}
                  onClick={() => updateAi({ baseUrl: p.baseUrl || settings.ai.baseUrl, model: p.model || settings.ai.model })}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="field">
              <label>{t('ai_base')}</label>
              <input className="input ltr" value={settings.ai.baseUrl} onChange={(e) => updateAi({ baseUrl: e.target.value })} spellCheck={false} />
            </div>
            <div className="row">
              <div className="field grow">
                <label>{t('ai_model')}</label>
                <input className="input ltr" value={settings.ai.model} onChange={(e) => updateAi({ model: e.target.value })} spellCheck={false} />
              </div>
              <div className="field grow">
                <label>{t('ai_key')}</label>
                <input className="input ltr" type="password" value={settings.ai.apiKey} onChange={(e) => updateAi({ apiKey: e.target.value })} spellCheck={false} />
              </div>
            </div>
            <div className="row">
              <button className="btn" onClick={runAiTest} disabled={aiTesting || !settings.ai.baseUrl}>
                {aiTesting ? <span className="spinner" /> : <Icon name="bolt" />}{t('ai_test')}
              </button>
            </div>
            <div className="hint">{t('ai_local_note')}</div>
          </Section>

          <Section icon="sliders" title={t('sec_appearance')}>
            <div className="row">
              <span className="hint" style={{ minWidth: 60 }}>{t('language')}</span>
              <div className="chips">
                <button className={'chip' + (lang === 'ar' ? ' on' : '')} onClick={() => updateSettings({ lang: 'ar' })}>العربية</button>
                <button className={'chip' + (lang === 'en' ? ' on' : '')} onClick={() => updateSettings({ lang: 'en' })}>English</button>
              </div>
            </div>
          </Section>

          <Section icon="book" title={t('sec_about')}>
            <div className="stack-sm">
              <div className="row between" style={{ fontSize: 12.5 }}><span className="muted">{t('version')}</span><span className="mono">1.0.0</span></div>
              <div className="row between" style={{ fontSize: 12.5 }}><span className="muted">{t('platform')}</span><span className="mono">{info ? (info.electron ? `Electron ${info.electron} · ${info.platform}` : 'PWA / web') : '—'}</span></div>
            </div>
            <div className="row">
              <button className="btn btn-ghost btn-sm" onClick={() => openExternal('https://docs.n8n.io/connect/n8n-api/')}><Icon name="book" size={13} />n8n API</button>
              <button className="btn btn-ghost btn-sm" onClick={() => openExternal('https://docs.n8n.io/hosting/installation/docker/')}><Icon name="server" size={13} />n8n Docker</button>
            </div>
          </Section>
        </div>
      </div>
    </>
  )
}
