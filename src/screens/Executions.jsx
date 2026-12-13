import React, { useEffect, useMemo, useState } from 'react'
import { useApp } from '../lib/store.jsx'
import { Icon } from '../components/icons.jsx'
import { navigate } from '../components/shell.jsx'
import { StatusPill, Loading, EmptyState, ConfirmDialog } from '../components/ui.jsx'
import { fmtRelative, fmtDuration, fmtDate, shortId, fmtNumber } from '../lib/format.js'

const STATUSES = ['', 'success', 'error', 'running', 'waiting', 'canceled']

export default function Executions () {
  const { t, client, lang, toast, settings } = useApp()
  const [rows, setRows] = useState([])
  const [workflows, setWorkflows] = useState([])
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState('')
  const [workflowId, setWorkflowId] = useState('')
  const [auto, setAuto] = useState(settings.autoRefresh)
  const [confirm, setConfirm] = useState(null)
  const [error, setError] = useState(null)

  const load = async (silent) => {
    if (!silent) setLoading(true)
    try {
      const res = await client.executions.list({ limit: 100, status: status || undefined, workflowId: workflowId || undefined })
      setRows(res.data || [])
      setError(null)
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [client, status, workflowId])
  useEffect(() => {
    client.workflows.list({ limit: 100 }).then((res) => setWorkflows(res.data || [])).catch(() => {})
  }, [client])

  useEffect(() => {
    if (!auto) return
    const timer = setInterval(() => load(true), 12000)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, client, status, workflowId])

  const counts = useMemo(() => {
    const map = { '': rows.length }
    for (const r of rows) map[r.status] = (map[r.status] || 0) + 1
    return map
  }, [rows])

  const retry = async (e) => {
    try {
      const res = await client.executions.retry(e.id, {})
      toast(t('retried') + ' → #' + (res.id || res.executionId || ''), 'success')
      setTimeout(() => load(true), 1200)
    } catch (err) {
      toast(String(err.message), 'error')
    }
  }

  const stop = async (e) => {
    try {
      await client.executions.stop(e.id)
      toast(t('stopped'), 'success')
      load(true)
    } catch (err) {
      toast(String(err.message), 'error')
    }
  }

  const remove = async () => {
    const target = confirm
    setConfirm(null)
    try {
      await client.executions.remove(target.id)
      setRows((r) => r.filter((x) => x.id !== target.id))
      toast(t('deleted'), 'success')
    } catch (err) {
      toast(String(err.message), 'error')
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h2>{t('executions_title')}</h2>
          <p>{t('executions_sub')}</p>
        </div>
        <div className="actions">
          <button className={'btn ' + (auto ? 'btn-primary' : '')} onClick={() => setAuto(!auto)}>
            <Icon name="refresh" />{auto ? t('on') : t('off')}
          </button>
          <button className="btn" onClick={() => load()}><Icon name="refresh" />{t('refresh')}</button>
        </div>
      </div>

      <div className="toolbar">
        <div className="chips">
          {STATUSES.map((s) => (
            <button key={s || 'all'} className={'chip' + (status === s ? ' on' : '')} onClick={() => setStatus(s)}>
              {s ? t('s_' + s) : t('all')}
              {s ? <span className="n">{fmtNumber(counts[s] || 0, lang)}</span> : <span className="n">{fmtNumber(rows.length, lang)}</span>}
            </button>
          ))}
        </div>
        <select className="select" style={{ maxWidth: 260 }} value={workflowId} onChange={(e) => setWorkflowId(e.target.value)}>
          <option value="">{t('workflow')} — {t('all')}</option>
          {workflows.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
      </div>

      {loading ? <Loading /> : error ? <EmptyState icon="alert" title={t('error')} text={String(error.message)} /> : (
        <div className="card">
          <div className="card-body tight">
            {rows.length === 0 ? <EmptyState icon="activity" title={t('empty')} text={t('executions_sub')} /> : (
              <table className="table">
                <thead>
                  <tr>
                    <th style={{ width: 80 }}>#</th>
                    <th>{t('workflow')}</th>
                    <th style={{ width: 110 }}>{t('status')}</th>
                    <th style={{ width: 90 }}>{t('mode')}</th>
                    <th style={{ width: 150 }}>{t('started')}</th>
                    <th style={{ width: 90 }}>{t('duration')}</th>
                    <th style={{ width: 120 }} />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((e) => (
                    <tr key={e.id} className="clickable" onClick={() => navigate('/executions/' + e.id)}>
                      <td className="num">#{shortId(e.id, 5)}</td>
                      <td>
                        <div className="name">{e.workflowName || ('Workflow ' + e.workflowId)}</div>
                        {e.errorMessage ? <div className="sub" style={{ color: '#fca5a5', fontSize: 11, maxWidth: 460, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.errorMessage}</div> : null}
                      </td>
                      <td><StatusPill status={e.status} /></td>
                      <td className="muted mono" style={{ fontSize: 11 }}>{e.mode}</td>
                      <td className="muted" style={{ fontSize: 12 }}>{fmtDate(e.startedAt, lang)}<div style={{ opacity: 0.65, fontSize: 11 }}>{fmtRelative(e.startedAt, lang)}</div></td>
                      <td className="num">{fmtDuration(e.durationMs)}</td>
                      <td onClick={(ev) => ev.stopPropagation()}>
                        <div className="cell-actions">
                          {e.status === 'error' ? <button className="btn btn-ghost btn-sm" title={t('retry')} onClick={() => retry(e)}><Icon name="refresh" size={13} /></button> : null}
                          {e.status === 'running' || e.status === 'waiting' ? <button className="btn btn-ghost btn-sm" title={t('stop')} onClick={() => stop(e)}><Icon name="stop" size={13} /></button> : null}
                          <button className="btn btn-ghost btn-sm" title={t('delete')} onClick={() => setConfirm(e)}><Icon name="trash" size={13} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {confirm ? (
        <ConfirmDialog
          title={t('delete')}
          message={t('confirm_delete_exec') + ' #' + confirm.id}
          danger
          onCancel={() => setConfirm(null)}
          onConfirm={remove}
        />
      ) : null}
    </>
  )
}
