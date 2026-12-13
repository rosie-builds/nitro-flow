import React, { useEffect, useMemo, useState } from 'react'
import { useApp } from '../lib/store.jsx'
import { Icon } from '../components/icons.jsx'
import { navigate } from '../components/shell.jsx'
import { StatusPill, Loading, EmptyState, JsonBlock, CopyButton, ConfirmDialog } from '../components/ui.jsx'
import { fmtDate, fmtDuration, fmtRelative, shortId } from '../lib/format.js'
import { nodeMeta, NODE_GLYPH } from '../ai/templates.js'

export default function ExecutionDetail ({ id }) {
  const { t, client, lang, toast } = useApp()
  const [exec, setExec] = useState(null)
  const [error, setError] = useState(null)
  const [openNode, setOpenNode] = useState(null)
  const [raw, setRaw] = useState(false)
  const [confirm, setConfirm] = useState(false)

  const load = async () => {
    try {
      const data = await client.executions.get(id, true)
      setExec(data)
    } catch (err) {
      setError(err)
    }
  }

  useEffect(() => { load() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id])

  const runData = exec?.data?.resultData?.runData || {}
  const nodes = useMemo(() => {
    const entries = Object.entries(runData)
    const total = entries.reduce((sum, [, arr]) => sum + (arr?.[0]?.executionTime || 0), 0) || 1
    return entries.map(([name, arr]) => {
      const first = arr?.[0] || {}
      return {
        name,
        time: first.executionTime || 0,
        start: first.startTime || 0,
        error: first.error || null,
        output: first.data?.main?.[0]?.[0]?.json ?? first.data?.main?.[0] ?? null,
        pct: Math.max(4, Math.round(((first.executionTime || 0) / total) * 100))
      }
    }).sort((a, b) => a.start - b.start)
  }, [runData])

  const execError = exec?.data?.resultData?.error

  const retry = async () => {
    try {
      const res = await client.executions.retry(id, {})
      toast(t('retried') + ' → #' + (res.id || res.executionId || ''), 'success')
    } catch (err) {
      toast(String(err.message), 'error')
    }
  }

  const remove = async () => {
    setConfirm(false)
    try {
      await client.executions.remove(id)
      toast(t('deleted'), 'success')
      navigate('/executions')
    } catch (err) {
      toast(String(err.message), 'error')
    }
  }

  if (error) return <EmptyState icon="alert" title={t('error')} text={String(error.message)} />
  if (!exec) return <Loading />

  return (
    <>
      <div className="page-head">
        <div>
          <button className="btn btn-ghost btn-sm" style={{ marginBottom: 6, paddingInline: 6 }} onClick={() => navigate('/executions')}>
            <Icon name="back" size={13} />{t('executions_title')}
          </button>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="mono">#{shortId(exec.id, 8)}</span>
            <StatusPill status={exec.status} />
          </h2>
          <p>
            {exec.workflowName ? <a href={'#/workflows/' + exec.workflowId} style={{ color: 'var(--text-2)' }}>{exec.workflowName}</a> : 'Workflow ' + exec.workflowId}
            {' · '}{exec.mode}{' · '}{fmtDate(exec.startedAt, lang)}{' · '}{fmtDuration(exec.durationMs)}
          </p>
        </div>
        <div className="actions">
          {exec.status === 'error' ? <button className="btn btn-primary" onClick={retry}><Icon name="refresh" />{t('retry')}</button> : null}
          <button className="btn" onClick={() => setRaw(!raw)}><Icon name="code" />{t('raw_json')}</button>
          <button className="btn btn-danger btn-icon" onClick={() => setConfirm(true)}><Icon name="trash" /></button>
        </div>
      </div>

      {execError ? (
        <div className="card" style={{ borderColor: 'rgba(248,113,113,.35)', marginBottom: 16 }}>
          <div className="card-head">
            <Icon name="alert" size={15} style={{ color: 'var(--err)' }} />
            <h3 style={{ color: '#fecaca' }}>{t('exec_error')}</h3>
            {execError.node?.name ? <span className="tag" style={{ marginInlineStart: 'auto' }}>{execError.node.name}</span> : null}
          </div>
          <div className="card-body">
            <div style={{ fontSize: 13, color: '#fecaca', lineHeight: 1.7 }}>{execError.message || String(execError)}</div>
            {execError.stack ? <pre className="code" style={{ marginTop: 10, maxHeight: 160 }}>{execError.stack}</pre> : null}
          </div>
        </div>
      ) : null}

      {raw ? (
        <div className="card">
          <div className="card-head">
            <h3>{t('raw_json')}</h3>
            <div className="actions"><CopyButton text={JSON.stringify(exec, null, 2)} /></div>
          </div>
          <div className="card-body"><JsonBlock value={exec} maxHeight={640} /></div>
        </div>
      ) : (
        <div className="grid" style={{ gridTemplateColumns: '1.4fr 1fr', alignItems: 'start' }}>
          <div className="card">
            <div className="card-head">
              <Icon name="flow" size={15} style={{ color: 'var(--text-3)' }} />
              <h3>{t('nodes')}</h3>
              <span className="muted mono" style={{ marginInlineStart: 'auto', fontSize: 11 }}>{nodes.length}</span>
            </div>
            <div className="card-body tight">
              {nodes.length === 0 ? <EmptyState icon="flow" title={t('empty')} text={t('run_hint')} /> : nodes.map((node) => {
                const meta = nodeMeta(exec.workflowData?.nodes?.find((n) => n.name === node.name)?.type || '')
                return (
                  <div key={node.name}>
                    <div className="node-row" style={{ cursor: 'pointer' }} onClick={() => setOpenNode(openNode === node.name ? null : node.name)}>
                      <span style={{ color: node.error ? 'var(--err)' : meta.color, display: 'grid', placeItems: 'center', width: 26, height: 26, borderRadius: 7, background: (node.error ? '#F87171' : meta.color) + '18' }}>
                        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={NODE_GLYPH[meta.glyph] || NODE_GLYPH.box} /></svg>
                      </span>
                      <span className="nm" style={{ color: node.error ? '#fecaca' : undefined }}>{node.name}</span>
                      <span className="bar-wrap"><i className={node.error ? 'err' : ''} style={{ width: node.pct + '%' }} /></span>
                      <span className="ms">{fmtDuration(node.time)}</span>
                      <Icon name={openNode === node.name ? 'chevron' : 'chevron'} size={13} style={{ transform: openNode === node.name ? 'rotate(90deg)' : 'none', opacity: 0.5 }} />
                    </div>
                    {openNode === node.name ? (
                      <div style={{ padding: '0 14px 14px' }}>
                        {node.error ? <div className="form-error" style={{ marginBottom: 8 }}>{node.error.message || String(node.error)}</div> : null}
                        <JsonBlock value={node.output ?? {}} maxHeight={220} />
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </div>

          <div className="card">
            <div className="card-head"><Icon name="sliders" size={15} style={{ color: 'var(--text-3)' }} /><h3>{t('details')}</h3></div>
            <div className="card-body stack-sm">
              <Row label={t('status')} value={<StatusPill status={exec.status} />} />
              <Row label={t('workflow')} value={exec.workflowName || exec.workflowId} />
              <Row label={t('mode')} value={<span className="mono">{exec.mode}</span>} />
              <Row label={t('started')} value={fmtDate(exec.startedAt, lang)} />
              <Row label={t('duration')} value={<span className="mono">{fmtDuration(exec.durationMs)}</span>} />
              {exec.stoppedAt ? <Row label="stopped" value={fmtRelative(exec.stoppedAt, lang)} /> : null}
              {exec.retryOf ? <Row label="retry of" value={'#' + exec.retryOf} /> : null}
              {exec.data?.resultData?.lastNodeExecuted ? <Row label={t('last_node')} value={exec.data.resultData.lastNodeExecuted} /> : null}
              {exec.waitTill ? <Row label="wait till" value={fmtDate(exec.waitTill, lang)} /> : null}
            </div>
          </div>
        </div>
      )}

      {confirm ? (
        <ConfirmDialog title={t('delete')} message={t('confirm_delete_exec')} danger onCancel={() => setConfirm(false)} onConfirm={remove} />
      ) : null}
    </>
  )
}

function Row ({ label, value }) {
  return (
    <div className="row between" style={{ padding: '7px 0', borderBottom: '1px solid rgba(148,163,184,.07)', fontSize: 12.5 }}>
      <span className="muted">{label}</span>
      <span style={{ textAlign: 'end' }}>{value}</span>
    </div>
  )
}
