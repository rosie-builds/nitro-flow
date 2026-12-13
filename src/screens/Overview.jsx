import React, { useEffect, useMemo, useState } from 'react'
import { useApp } from '../lib/store.jsx'
import { Icon } from '../components/icons.jsx'
import { navigate } from '../components/shell.jsx'
import { StatusPill, Loading, Sparkline, EmptyState } from '../components/ui.jsx'
import { fmtRelative, fmtNumber, fmtDuration, shortId } from '../lib/format.js'

export function useOverviewData () {
  const { client, settings } = useApp()
  const [state, setState] = useState({ loading: true, workflows: [], executions: [], error: null })

  const load = async () => {
    try {
      const [wf, ex] = await Promise.all([
        client.workflows.list({ limit: 100 }),
        client.executions.list({ limit: 100 })
      ])
      setState({ loading: false, workflows: wf.data || [], executions: ex.data || [], error: null })
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: err }))
    }
  }

  useEffect(() => {
    load()
    if (!settings.autoRefresh) return
    const timer = setInterval(load, 30000)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, settings.autoRefresh])

  return { ...state, reload: load }
}

export default function Overview () {
  const { t, lang } = useApp()
  const { loading, workflows, executions, error } = useOverviewData()

  const stats = useMemo(() => {
    const dayAgo = Date.now() - 24 * 60 * 60 * 1000
    const runs24 = executions.filter((e) => new Date(e.startedAt || 0).getTime() >= dayAgo)
    const fails24 = runs24.filter((e) => e.status === 'error' || e.status === 'crashed')
    const finished = runs24.filter((e) => e.status === 'success' || e.status === 'error')
    const successRate = finished.length ? Math.round((finished.filter((e) => e.status === 'success').length / finished.length) * 100) : 100

    const byWorkflow = {}
    for (const e of executions) {
      byWorkflow[e.workflowId] = byWorkflow[e.workflowId] || { count: 0, name: e.workflowName }
      byWorkflow[e.workflowId].count++
    }
    const top = Object.entries(byWorkflow).sort((a, b) => b[1].count - a[1].count).slice(0, 4)
    const max = top.length ? top[0][1].count : 1

    // 7-day sparkline of runs
    const days = new Array(7).fill(0)
    for (const e of executions) {
      const d = Math.floor((Date.now() - new Date(e.startedAt || 0).getTime()) / 86400000)
      if (d >= 0 && d < 7) days[6 - d]++
    }

    return {
      total: workflows.length,
      active: workflows.filter((w) => w.active).length,
      runs24: runs24.length,
      fails24: fails24.length,
      successRate,
      ok24: finished.filter((e) => e.status === 'success').length,
      finished24: finished.length,
      top,
      max,
      days
    }
  }, [workflows, executions])

  const failures = executions.filter((e) => e.status === 'error' || e.status === 'crashed').slice(0, 5)
  const latest = executions.slice(0, 7)

  if (loading) return <Loading />
  if (error) {
    return <EmptyState icon="alert" title={t('error')} text={String(error.message)} />
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h2>{t('overview_title')}</h2>
          <p>{t('overview_sub')}</p>
        </div>
        <div className="actions">
          <button className="btn" onClick={() => navigate('/executions')}><Icon name="activity" />{t('nav_executions')}</button>
          <button className="btn btn-primary" onClick={() => navigate('/ai')}><Icon name="spark" />{t('ai_title')}</button>
        </div>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <div className="stat">
          <div className="k">{t('stat_workflows')}</div>
          <div className="v">{fmtNumber(stats.total, lang)}</div>
          <div className="s"><span className="up">{fmtNumber(stats.active, lang)}</span> {t('stat_active')}</div>
        </div>
        <div className="stat">
          <div className="k">{t('stat_runs_24h')}</div>
          <div className="v">{fmtNumber(stats.runs24, lang)}</div>
          <div className="s">{t('last_24h')}</div>
          <Sparkline values={stats.days} color="#22D3EE" />
        </div>
        <div className="stat">
          <div className="k">{t('stat_success')}</div>
          <div className="v">{fmtNumber(stats.successRate, lang)}%</div>
          <div className="s">{fmtNumber(stats.ok24 || 0, lang)} / {fmtNumber(stats.finished24 || 0, lang)} {t('last_24h')}</div>
        </div>
        <div className="stat">
          <div className="k">{t('stat_failures_24h')}</div>
          <div className="v" style={{ color: stats.fails24 ? 'var(--err)' : undefined }}>{fmtNumber(stats.fails24, lang)}</div>
          <div className="s">{stats.fails24 ? t('recent_failures') : t('none')}</div>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1.5fr 1fr', alignItems: 'start' }}>
        <div className="card">
          <div className="card-head">
            <Icon name="activity" size={15} style={{ color: 'var(--text-3)' }} />
            <h3>{t('recent_runs')}</h3>
            <div className="actions">
              <button className="btn btn-ghost btn-sm" onClick={() => navigate('/executions')}>{t('more')}<Icon name="chevron" size={13} /></button>
            </div>
          </div>
          <div className="card-body tight">
            <table className="table">
              <tbody>
                {latest.map((e) => (
                  <tr key={e.id} className="clickable" onClick={() => navigate('/executions/' + e.id)}>
                    <td style={{ width: 90 }}>
                      <span className="num">#{shortId(e.id, 5)}</span>
                    </td>
                    <td>
                      <div className="name">{e.workflowName || ('Workflow ' + e.workflowId)}</div>
                    </td>
                    <td style={{ width: 110 }}><StatusPill status={e.status} /></td>
                    <td style={{ width: 100 }} className="num">{fmtDuration(e.durationMs)}</td>
                    <td style={{ width: 120 }} className="muted" >{fmtRelative(e.startedAt, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {latest.length === 0 ? <EmptyState icon="activity" title={t('empty')} /> : null}
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head">
              <Icon name="alert" size={15} style={{ color: 'var(--err)' }} />
              <h3>{t('recent_failures')}</h3>
            </div>
            <div className="card-body tight">
              {failures.length === 0 ? (
                <div className="empty" style={{ padding: '26px 16px' }}>
                  <Icon name="check" size={28} style={{ color: 'var(--ok)' }} />
                  <p>{t('none')}</p>
                </div>
              ) : failures.map((e) => (
                <div key={e.id} className="notif" style={{ borderBottom: '1px solid rgba(148,163,184,.07)', cursor: 'pointer' }} onClick={() => navigate('/executions/' + e.id)}>
                  <span className="ico"><Icon name="alert" size={13} /></span>
                  <div style={{ minWidth: 0 }}>
                    <div className="t">{e.workflowName || ('#' + e.id)}</div>
                    <div className="m" style={{ overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{e.errorMessage || t('error')}</div>
                    <div className="m" style={{ opacity: 0.7 }}>{fmtRelative(e.startedAt, lang)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-head"><Icon name="flow" size={15} style={{ color: 'var(--text-3)' }} /><h3>{t('top_workflows')}</h3></div>
            <div className="card-body stack-sm">
              {stats.top.map(([id, info]) => (
                <div key={id} style={{ cursor: 'pointer' }} onClick={() => navigate('/workflows/' + id)}>
                  <div className="row between" style={{ fontSize: 12.5, marginBottom: 5 }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{info.name || id}</span>
                    <span className="mono muted">{info.count}</span>
                  </div>
                  <div className="bar-wrap" style={{ height: 5, borderRadius: 5, background: 'rgba(148,163,184,.1)', overflow: 'hidden' }}>
                    <i style={{ display: 'block', height: '100%', width: Math.round((info.count / stats.max) * 100) + '%', background: 'var(--accent)', borderRadius: 5 }} />
                  </div>
                </div>
              ))}
              {stats.top.length === 0 ? <div className="muted" style={{ fontSize: 12.5 }}>{t('empty')}</div> : null}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
