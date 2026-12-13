import React, { useEffect, useRef, useState } from 'react'
import { Icon } from './icons.jsx'
import { useApp } from '../lib/store.jsx'
import { statusKey } from '../lib/i18n.js'

const PILL_CLASS = {
  success: 'ok', error: 'err', running: 'run', waiting: 'wait',
  canceled: 'idle', new: 'idle', crashed: 'err', unknown: 'idle'
}

export function StatusPill ({ status }) {
  const { t } = useApp()
  return (
    <span className={'pill ' + (PILL_CLASS[status] || 'idle')}>
      <span className="dot" />
      {t(statusKey(status))}
    </span>
  )
}

export function ActivePill ({ active }) {
  const { t } = useApp()
  return (
    <span className={'pill ' + (active ? 'ok' : 'idle')}>
      <span className="dot" />
      {active ? t('active') : t('inactive')}
    </span>
  )
}

export function Switch ({ checked, onChange, label, disabled }) {
  return (
    <label className="switch" style={{ opacity: disabled ? 0.5 : 1 }}>
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} disabled={disabled} />
      <span className="track" />
      {label ? <span style={{ fontSize: 12.5, color: 'var(--text-2)' }}>{label}</span> : null}
    </label>
  )
}

export function Modal ({ title, children, onClose, footer, width }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal" style={width ? { width } : undefined}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="btn btn-ghost btn-icon" style={{ marginInlineStart: 'auto' }} onClick={onClose}><Icon name="x" /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-foot">{footer}</div> : null}
      </div>
    </div>
  )
}

export function ConfirmDialog ({ title, message, confirmLabel, danger, onConfirm, onCancel, busy }) {
  const { t } = useApp()
  return (
    <Modal
      title={title}
      onClose={onCancel}
      footer={(
        <>
          <button className="btn btn-ghost" onClick={onCancel}>{t('cancel')}</button>
          <button className={'btn ' + (danger ? 'btn-danger' : 'btn-primary')} onClick={onConfirm} disabled={busy}>
            {busy ? <span className="spinner" /> : null}{confirmLabel || t('delete')}
          </button>
        </>
      )}
    >
      <p style={{ margin: 0, color: 'var(--text-2)', fontSize: 13, lineHeight: 1.7 }}>{message}</p>
    </Modal>
  )
}

export function Toasts () {
  const { toasts } = useApp()
  return (
    <div className="toasts">
      {toasts.map((toast) => (
        <div key={toast.id} className={'toast ' + toast.kind}>
          <span className="bar" />
          <span style={{ flex: 1 }}>{toast.message}</span>
        </div>
      ))}
    </div>
  )
}

export function EmptyState ({ icon = 'box', title, text, action }) {
  return (
    <div className="empty">
      <Icon name={icon} size={46} />
      <h4>{title}</h4>
      {text ? <p>{text}</p> : null}
      {action ? <div style={{ marginTop: 16 }}>{action}</div> : null}
    </div>
  )
}

export function Loading ({ label }) {
  const { t } = useApp()
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '38px 0', justifyContent: 'center', color: 'var(--text-3)' }}>
      <span className="spinner" />
      <span style={{ fontSize: 12.5 }}>{label || t('loading')}</span>
    </div>
  )
}

export function Sparkline ({ values = [], width = 62, height = 22, color = '#7C5CFF' }) {
  if (!values.length) return null
  const max = Math.max(...values, 1)
  const min = Math.min(...values, 0)
  const span = Math.max(1, max - min)
  const step = width / Math.max(1, values.length - 1)
  const points = values.map((v, i) => `${(i * step).toFixed(1)},${(height - ((v - min) / span) * height).toFixed(1)}`).join(' ')
  return (
    <svg className="spark" width={width} height={height} viewBox={`0 0 ${width} ${height}`} fill="none">
      <polyline points={points} stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function CopyButton ({ text, label, className = 'btn btn-sm' }) {
  const { t, toast } = useApp()
  const [done, setDone] = useState(false)
  return (
    <button
      className={className}
      onClick={async (e) => {
        e.stopPropagation()
        try {
          await navigator.clipboard.writeText(text)
        } catch {
          const ta = document.createElement('textarea')
          ta.value = text
          document.body.appendChild(ta)
          ta.select()
          document.execCommand('copy')
          ta.remove()
        }
        setDone(true)
        toast(t('copy_ok'), 'success', 1600)
        setTimeout(() => setDone(false), 1600)
      }}
    >
      <Icon name={done ? 'check' : 'copy'} />{label === false ? null : (label || t('copy'))}
    </button>
  )
}

export function JsonBlock ({ value, maxHeight = 420 }) {
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2)
  return <pre className="code" style={maxHeight ? { maxHeight } : undefined}>{text}</pre>
}

export function useAsync (fn, deps = []) {
  const [state, setState] = useState({ loading: true, data: null, error: null })
  const mounted = useRef(true)
  const run = async () => {
    setState((s) => ({ ...s, loading: true, error: null }))
    try {
      const data = await fn()
      if (mounted.current) setState({ loading: false, data, error: null })
    } catch (err) {
      if (mounted.current) setState({ loading: false, data: null, error: err })
    }
  }
  useEffect(() => {
    mounted.current = true
    run()
    return () => { mounted.current = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return { ...state, reload: run }
}
