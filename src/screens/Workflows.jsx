import React, { useEffect, useMemo, useState } from 'react'
import { useApp } from '../lib/store.jsx'
import { Icon } from '../components/icons.jsx'
import { navigate } from '../components/shell.jsx'
import { StatusPill, ActivePill, Switch, Modal, ConfirmDialog, EmptyState, Loading, CopyButton } from '../components/ui.jsx'
import { fmtRelative, fmtNumber, shortId } from '../lib/format.js'
import { saveTextFile, openJsonFile } from '../lib/bridge.js'
import { nodeMeta } from '../ai/templates.js'

function NewWorkflowModal ({ onClose, onCreate, busy }) {
  const { t } = useApp()
  const [name, setName] = useState('')
  return (
    <Modal
      title={t('new_workflow')}
      onClose={onClose}
      footer={(
        <>
          <button className="btn btn-ghost" onClick={onClose}>{t('cancel')}</button>
          <button className="btn btn-primary" disabled={!name.trim() || busy} onClick={() => onCreate(name.trim())}>
            {busy ? <span className="spinner" /> : <Icon name="plus" />}{t('create')}
          </button>
        </>
      )}
    >
      <div className="field">
        <label>{t('wf_name')}</label>
        <input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: أوردر جديد ← واتساب" />
      </div>
      <div className="hint">{t('create_blank')} — يبدأ بـ manual trigger وعقدة تجهيز بيانات.</div>
    </Modal>
  )
}

export default function Workflows () {
  const { t, client, lang, toast } = useApp()
  const [state, setState] = useState({ loading: true, workflows: [], executions: [] })
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [busyId, setBusyId] = useState(null)
  const [creating, setCreating] = useState(false)
  const [newOpen, setNewOpen] = useState(false)
  const [confirm, setConfirm] = useState(null)

  const load = async () => {
    try {
      const [wf, ex] = await Promise.all([
        client.workflows.list({ limit: 100 }),
        client.executions.list({ limit: 100 })
      ])
      setState({ loading: false, workflows: wf.data || [], executions: ex.data || [] })
    } catch (err) {
      setState({ loading: false, workflows: [], executions: [], error: err })
      toast(String(err.message), 'error')
    }
  }

  useEffect(() => { load() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [client])

  const runCounts = useMemo(() => {
    const map = {}
    for (const e of state.executions) map[e.workflowId] = (map[e.workflowId] || 0) + 1
    return map
  }, [state.executions])

  const list = useMemo(() => {
    let items = state.workflows
    if (filter === 'active') items = items.filter((w) => w.active)
    if (filter === 'inactive') items = items.filter((w) => !w.active)
    if (query.trim()) {
      const q = query.trim().toLowerCase()
      items = items.filter((w) =>
        String(w.name || '').toLowerCase().includes(q) ||
        (w.tags || []).some((tag) => String(tag.name || '').toLowerCase().includes(q))
      )
    }
    return items
  }, [state.workflows, filter, query])

  const counts = useMemo(() => ({
    all: state.workflows.length,
    active: state.workflows.filter((w) => w.active).length,
    inactive: state.workflows.filter((w) => !w.active).length
  }), [state.workflows])

  const toggle = async (wf, value) => {
    setBusyId(wf.id)
    try {
      await client.setActive(wf.id, value)
      setState((s) => ({ ...s, workflows: s.workflows.map((w) => (w.id === wf.id ? { ...w, active: value } : w)) }))
      toast(value ? t('activated') : t('deactivated'), 'success')
    } catch (err) {
      toast(t('failed_toast') + ': ' + err.message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  const exportOne = async (wf) => {
    try {
      const full = await client.workflows.get(wf.id)
      const payload = { name: full.name, nodes: full.nodes, connections: full.connections, settings: full.settings, staticData: full.staticData || null }
      const res = await saveTextFile(`${String(wf.name).replace(/[\\/:*?"<>|]+/g, '-')}.json`, JSON.stringify(payload, null, 2))
      if (res.ok) toast(t('export_ok'), 'success')
    } catch (err) {
      toast(String(err.message), 'error')
    }
  }

  const importJson = async () => {
    const picked = await openJsonFile()
    if (!picked.ok) return
    try {
      const parsed = JSON.parse(picked.content)
      const payload = Array.isArray(parsed) ? parsed[0] : parsed
      const created = await client.workflows.create({
        name: payload.name || 'Imported workflow',
        nodes: payload.nodes || [],
        connections: payload.connections || {},
        settings: payload.settings || { executionOrder: 'v1' }
      })
      toast(t('import_ok'), 'success')
      navigate('/workflows/' + created.id)
    } catch (err) {
      toast(t('invalid_json') + ': ' + err.message, 'error')
    }
  }

  const createWorkflow = async (name) => {
    setCreating(true)
    try {
      const created = await client.workflows.create({
        name,
        nodes: [
          { id: 'nf-trigger', name: 'تشغيل يدوي', type: 'n8n-nodes-base.manualTrigger', typeVersion: 1, position: [260, 260], parameters: {} },
          { id: 'nf-set', name: 'تجهيز البيانات', type: 'n8n-nodes-base.set', typeVersion: 3.4, position: [500, 260], parameters: { mode: 'manual', assignments: { assignments: [] }, options: {} } }
        ],
        connections: { 'تشغيل يدوي': { main: [[{ node: 'تجهيز البيانات', type: 'main', index: 0 }]] } },
        settings: { executionOrder: 'v1' }
      })
      setNewOpen(false)
      navigate('/workflows/' + created.id)
    } catch (err) {
      toast(String(err.message), 'error')
    } finally {
      setCreating(false)
    }
  }

  const removeWorkflow = async () => {
    const wf = confirm
    setConfirm(null)
    try {
      await client.workflows.remove(wf.id)
      setState((s) => ({ ...s, workflows: s.workflows.filter((w) => w.id !== wf.id) }))
      toast(t('deleted'), 'success')
    } catch (err) {
      toast(String(err.message), 'error')
    }
  }

  if (state.loading) return <Loading />

  return (
    <>
      <div className="page-head">
        <div>
          <h2>{t('workflows_title')}</h2>
          <p>{t('workflows_sub')}</p>
        </div>
        <div className="actions">
          <button className="btn" onClick={importJson}><Icon name="upload" />{t('import_json')}</button>
          <button className="btn btn-primary" onClick={() => setNewOpen(true)}><Icon name="plus" />{t('new_workflow')}</button>
        </div>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Icon name="search" />
          <input className="input" placeholder={t('search')} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="chips">
          {[['all', 'filter_all', counts.all], ['active', 'filter_active', counts.active], ['inactive', 'filter_inactive', counts.inactive]].map(([key, label, n]) => (
            <button key={key} className={'chip' + (filter === key ? ' on' : '')} onClick={() => setFilter(key)}>
              {t(label)}<span className="n">{fmtNumber(n, lang)}</span>
            </button>
          ))}
        </div>
        <div style={{ marginInlineStart: 'auto' }}>
          <button className="btn btn-ghost btn-icon" onClick={load} title={t('refresh')}><Icon name="refresh" /></button>
        </div>
      </div>

      <div className="card">
        <div className="card-body tight">
          {list.length === 0 ? (
            <EmptyState
              icon="flow"
              title={t('empty')}
              text={t('workflows_sub')}
              action={<button className="btn btn-primary" onClick={() => setNewOpen(true)}><Icon name="plus" />{t('new_workflow')}</button>}
            />
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>{t('col_name')}</th>
                  <th style={{ width: 120 }}>{t('col_status')}</th>
                  <th style={{ width: 90 }}>{t('col_nodes')}</th>
                  <th style={{ width: 90 }}>{t('col_runs')}</th>
                  <th style={{ width: 130 }}>{t('col_updated')}</th>
                  <th style={{ width: 150 }} />
                </tr>
              </thead>
              <tbody>
                {list.map((wf) => (
                  <tr key={wf.id} className="clickable" onClick={() => navigate('/workflows/' + wf.id)}>
                    <td>
                      <div className="name">
                        <span style={{ display: 'grid', placeItems: 'center', width: 28, height: 28, borderRadius: 8, background: 'rgba(124,92,255,.12)', color: '#c4b5fd' }}>
                          <Icon name="flow" size={14} />
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div>{wf.name}</div>
                          <div className="sub">
                            {(wf.tags || []).slice(0, 3).map((tag) => <span className="tag" key={tag.id || tag.name} style={{ marginInlineEnd: 4 }}>{tag.name}</span>)}
                            <span className="mono">#{shortId(wf.id, 6)}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td><ActivePill active={wf.active} /></td>
                    <td className="num">{(wf.nodes || []).length}</td>
                    <td className="num">{fmtNumber(runCounts[wf.id] || 0, lang)}</td>
                    <td className="muted" style={{ fontSize: 12 }}>{fmtRelative(wf.updatedAt, lang)}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="cell-actions">
                        <button
                          className="btn btn-ghost btn-sm"
                          title={t('run')}
                          onClick={async () => {
                            try {
                              const res = await client.workflows.run(wf.id, {})
                              toast(t('run') + ' → #' + (res.executionId || res.id || ''), 'success')
                              setTimeout(load, 1200)
                            } catch (err) {
                              toast(err.status === 409 ? t('run_hint') : String(err.message), 'error', 6000)
                            }
                          }}
                        >
                          <Icon name="play" size={13} />
                        </button>
                        <button className="btn btn-ghost btn-sm" title={t('export_json')} onClick={() => exportOne(wf)}><Icon name="download" size={13} /></button>
                        <button className="btn btn-ghost btn-sm" title={t('delete')} onClick={() => setConfirm(wf)}><Icon name="trash" size={13} /></button>
                        <Switch checked={wf.active} disabled={busyId === wf.id} onChange={(v) => toggle(wf, v)} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {newOpen ? <NewWorkflowModal onClose={() => setNewOpen(false)} onCreate={createWorkflow} busy={creating} /> : null}
      {confirm ? (
        <ConfirmDialog
          title={t('delete')}
          message={t('confirm_delete_wf') + ' — ' + confirm.name}
          onCancel={() => setConfirm(null)}
          onConfirm={removeWorkflow}
          danger
        />
      ) : null}
    </>
  )
}
