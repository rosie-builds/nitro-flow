import React, { useEffect, useMemo, useState } from 'react'
import { useApp } from '../lib/store.jsx'
import { Icon } from '../components/icons.jsx'
import { navigate } from '../components/shell.jsx'
import { ActivePill, StatusPill, Loading, EmptyState, CopyButton, ConfirmDialog, Switch } from '../components/ui.jsx'
import { fmtRelative, fmtDuration, fmtDate, shortId } from '../lib/format.js'
import { nodeMeta, NODE_GLYPH } from '../ai/templates.js'
import { saveTextFile } from '../lib/bridge.js'
import { httpRequest } from '../lib/bridge.js'

export default function WorkflowDetail ({ id }) {
  const { t, client, lang, toast } = useApp()
  const [wf, setWf] = useState(null)
  const [execs, setExecs] = useState([])
  const [tab, setTab] = useState('overview')
  const [jsonText, setJsonText] = useState('')
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState(null)

  const load = async () => {
    try {
      const data = await client.workflows.get(id)
      setWf(data)
      setJsonText(JSON.stringify({ name: data.name, nodes: data.nodes, connections: data.connections, settings: data.settings, staticData: data.staticData || null }, null, 2))
      setDirty(false)
      const runs = await client.executions.list({ workflowId: id, limit: 30 })
      setExecs(runs.data || [])
    } catch (err) {
      setError(err)
    }
  }

  useEffect(() => { load() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id])

  const webhookNode = useMemo(() => (wf?.nodes || []).find((n) => n.type === 'n8n-nodes-base.webhook'), [wf])
  const webhookUrl = useMemo(() => {
    if (!webhookNode) return null
    const base = client.base
    const path = webhookNode.parameters?.path || ''
    const prefix = wf?.active ? '/webhook/' : '/webhook-test/'
    return base + prefix + path
  }, [webhookNode, client, wf])

  const saveJson = async () => {
    let parsed
    try {
      parsed = JSON.parse(jsonText)
    } catch (err) {
      toast(t('invalid_json') + ': ' + err.message, 'error')
      return
    }
    setBusy(true)
    try {
      const updated = await client.workflows.update(id, parsed)
      setWf((w) => ({ ...w, ...updated }))
      setDirty(false)
      toast(t('saved'), 'success')
    } catch (err) {
      toast(String(err.message), 'error')
    } finally {
      setBusy(false)
    }
  }

  const formatJson = () => {
    try {
      setJsonText(JSON.stringify(JSON.parse(jsonText), null, 2))
      toast(t('format') + ' ✓', 'success', 1400)
    } catch (err) {
      toast(t('invalid_json'), 'error')
    }
  }

  const toggle = async (value) => {
    try {
      await client.setActive(id, value)
      setWf((w) => ({ ...w, active: value }))
      toast(value ? t('activated') : t('deactivated'), 'success')
    } catch (err) {
      toast(String(err.message), 'error')
    }
  }

  const runNow = async () => {
    try {
      const res = await client.workflows.run(id, {})
      toast(t('run') + ' → #' + (res.executionId || res.id || ''), 'success')
      setTimeout(load, 1400)
    } catch (err) {
      toast(err.status === 409 ? t('run_hint') : String(err.message), 'error', 6500)
    }
  }

  const fireWebhook = async () => {
    if (!webhookUrl) return
    const res = await httpRequest({
      url: webhookUrl,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source: 'nitro-flow', test: true, at: new Date().toISOString() }),
      allowSelfSigned: false
    })
    if (res.ok || res.status === 200) toast(t('fire_webhook') + ' → ' + res.status, 'success')
    else toast(t('failed_toast') + ' — HTTP ' + (res.status || res.error), 'error')
  }

  const exportJson = async () => {
    const res = await saveTextFile(`${String(wf.name).replace(/[\\/:*?"<>|]+/g, '-')}.json`, jsonText)
    if (res.ok) toast(t('export_ok'), 'success')
  }

  const remove = async () => {
    setConfirm(false)
    try {
      await client.workflows.remove(id)
      toast(t('deleted'), 'success')
      navigate('/workflows')
    } catch (err) {
      toast(String(err.message), 'error')
    }
  }

  if (error) return <EmptyState icon="alert" title={t('error')} text={String(error.message)} action={<button className="btn" onClick={() => navigate('/workflows')}>{t('back')}</button>} />
  if (!wf) return <Loading />

  const nodes = wf.nodes || []
  const ordered = []
  const seen = new Set()
  let cursorName = nodes.find((n) => !Object.values(wf.connections || {}).some((c) => (c.main || []).flat().some((x) => x && x.node === n.name)))?.name || nodes[0]?.name
  while (cursorName && !seen.has(cursorName)) {
    seen.add(cursorName)
    const node = nodes.find((n) => n.name === cursorName)
    if (!node) break
    ordered.push(node)
    const next = (wf.connections?.[cursorName]?.main || []).flat().find(Boolean)
    cursorName = next?.node
  }
  const leftover = nodes.filter((n) => !seen.has(n.name))
  const flowNodes = [...ordered, ...leftover]

  return (
    <>
      <div className="page-head">
        <div style={{ minWidth: 0 }}>
          <button className="btn btn-ghost btn-sm" style={{ marginBottom: 6, paddingInline: 6 }} onClick={() => navigate('/workflows')}>
            <Icon name="back" size={13} />{t('workflows_title')}
          </button>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {wf.name}
            <ActivePill active={wf.active} />
          </h2>
          <p>
            <span className="mono">#{shortId(wf.id, 8)}</span> · {nodes.length} {t('nodes_count')} · {t('updated')} {fmtRelative(wf.updatedAt, lang)}
          </p>
        </div>
        <div className="actions">
          <Switch checked={wf.active} onChange={toggle} label={wf.active ? t('active') : t('inactive')} />
          <button className="btn" onClick={runNow}><Icon name="play" />{t('run_now')}</button>
          <button className="btn" onClick={exportJson}><Icon name="download" />{t('export_json')}</button>
          <button className="btn btn-danger btn-icon" onClick={() => setConfirm(true)} title={t('delete')}><Icon name="trash" /></button>
        </div>
      </div>

      <div className="tabs">
        {[['overview', 'detail_overview'], ['json', 'detail_json'], ['runs', 'detail_runs']].map(([key, label]) => (
          <button key={key} className={'tab' + (tab === key ? ' on' : '')} onClick={() => setTab(key)}>{t(label)}</button>
        ))}
      </div>

      {tab === 'overview' ? (
        <div className="grid" style={{ gridTemplateColumns: '1.35fr 1fr', alignItems: 'start' }}>
          <div className="card">
            <div className="card-head"><Icon name="flow" size={15} style={{ color: 'var(--text-3)' }} /><h3>{t('ai_plan')}</h3><span className="muted mono" style={{ marginInlineStart: 'auto', fontSize: 11 }}>{flowNodes.length} {t('nodes_count')}</span></div>
            <div className="card-body">
              <div className="flow">
                {flowNodes.map((node, i) => {
                  const meta = nodeMeta(node.type)
                  return (
                    <div className="flow-step" key={node.id || node.name}>
                      <div className="rail">
                        <span className="dot" style={{ color: meta.color, borderColor: meta.color + '55', background: meta.color + '14' }}>
                          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={NODE_GLYPH[meta.glyph] || NODE_GLYPH.box} /></svg>
                        </span>
                        <span className="line" />
                      </div>
                      <div className="body" style={{ minWidth: 0 }}>
                        <div className="n">{node.name}</div>
                        <div className="t">{node.type.replace('n8n-nodes-base.', '').replace('@n8n/n8n-nodes-langchain.', '')} · v{node.typeVersion}</div>
                      </div>
                      <div style={{ marginInlineStart: 'auto', alignSelf: 'center' }}>
                        {meta.kind === 'trigger' ? <span className="pill wait" style={{ height: 20, fontSize: 10.5 }}>{t('trigger')}</span> : null}
                        {meta.creds ? <span className="tag">{meta.creds}</span> : null}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="stack">
            {webhookUrl ? (
              <div className="card">
                <div className="card-head"><Icon name="webhook" size={15} style={{ color: 'var(--cyan)' }} /><h3>{t('webhook_url')}</h3></div>
                <div className="card-body stack-sm">
                  <div className="mono" style={{ fontSize: 11.5, wordBreak: 'break-all', color: 'var(--text-2)' }}>{webhookUrl}</div>
                  <div className="row" style={{ marginTop: 6 }}>
                    <CopyButton text={webhookUrl} label={t('copy')} />
                    <button className="btn btn-sm" onClick={fireWebhook}><Icon name="bolt" size={13} />{t('fire_webhook')}</button>
                  </div>
                  <div className="hint">{t('run_hint')}</div>
                </div>
              </div>
            ) : null}

            <div className="card">
              <div className="card-head"><Icon name="activity" size={15} style={{ color: 'var(--text-3)' }} /><h3>{t('detail_runs')}</h3></div>
              <div className="card-body tight">
                {execs.length === 0 ? <div className="muted" style={{ padding: 14, fontSize: 12.5 }}>{t('empty')}</div> : execs.slice(0, 8).map((e) => (
                  <div key={e.id} className="node-row" style={{ cursor: 'pointer' }} onClick={() => navigate('/executions/' + e.id)}>
                    <span className="mono muted" style={{ minWidth: 56 }}>#{shortId(e.id, 5)}</span>
                    <StatusPill status={e.status} />
                    <span className="ms">{fmtDuration(e.durationMs)}</span>
                    <span className="muted" style={{ fontSize: 11.5, marginInlineStart: 'auto' }}>{fmtRelative(e.startedAt, lang)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {tab === 'json' ? (
        <div className="card">
          <div className="card-head">
            <Icon name="code" size={15} style={{ color: 'var(--text-3)' }} />
            <h3>{t('detail_json')}</h3>
            <div className="actions">
              <button className="btn btn-sm" onClick={formatJson}>{t('format')}</button>
              <CopyButton text={jsonText} label={t('copy')} />
              <button className="btn btn-primary btn-sm" onClick={saveJson} disabled={busy || !dirty}>
                {busy ? <span className="spinner" /> : <Icon name="check" size={13} />}{t('save_json')}
              </button>
            </div>
          </div>
          <div className="card-body">
            <textarea
              className="textarea mono"
              value={jsonText}
              onChange={(e) => { setJsonText(e.target.value); setDirty(true) }}
              style={{ minHeight: 460, direction: 'ltr', textAlign: 'left', fontSize: 12 }}
              spellCheck={false}
            />
          </div>
        </div>
      ) : null}

      {tab === 'runs' ? (
        <div className="card">
          <div className="card-body tight">
            {execs.length === 0 ? <EmptyState icon="activity" title={t('empty')} /> : (
              <table className="table">
                <thead><tr><th>#</th><th>{t('status')}</th><th>{t('mode')}</th><th>{t('started')}</th><th>{t('duration')}</th></tr></thead>
                <tbody>
                  {execs.map((e) => (
                    <tr key={e.id} className="clickable" onClick={() => navigate('/executions/' + e.id)}>
                      <td className="num">#{shortId(e.id, 6)}</td>
                      <td><StatusPill status={e.status} /></td>
                      <td className="muted">{e.mode}</td>
                      <td className="muted">{fmtDate(e.startedAt, lang)}</td>
                      <td className="num">{fmtDuration(e.durationMs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : null}

      {confirm ? (
        <ConfirmDialog
          title={t('delete')}
          message={t('confirm_delete_wf') + ' — ' + wf.name}
          danger
          onCancel={() => setConfirm(false)}
          onConfirm={remove}
        />
      ) : null}
    </>
  )
}
