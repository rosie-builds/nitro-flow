import React, { useEffect, useState } from 'react'
import { Icon, LogoMark } from './icons.jsx'
import { useApp } from '../lib/store.jsx'
import { fmtRelative } from '../lib/format.js'

export const NAV = [
  { key: 'overview', path: '/', icon: 'overview' },
  { key: 'workflows', path: '/workflows', icon: 'flow' },
  { key: 'executions', path: '/executions', icon: 'activity' },
  { key: 'ai', path: '/ai', icon: 'spark' },
  { key: 'settings', path: '/settings', icon: 'gear' }
]

export function navigate (to) {
  if (window.location.hash.slice(1) === to) return
  window.location.hash = to
}

export function useRoute () {
  const [hash, setHash] = useState(() => window.location.hash.slice(1) || '/')
  useEffect(() => {
    const onHash = () => setHash(window.location.hash.slice(1) || '/')
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const parts = hash.split('/').filter(Boolean)
  return { path: hash, parts, section: parts[0] || 'overview', id: parts[1] || null }
}

export function Sidebar ({ route }) {
  const { t, connection, settings, disconnect, client } = useApp()
  const host = connection.demo ? t('demo_mode') : (client && client.base ? client.base.replace(/^https?:\/\//, '') : settings.serverUrl)
  return (
    <aside className="sidebar">
      <div className="brand">
        <LogoMark />
        <div className="brand-text">
          <span className="brand-name">Nitro Flow</span>
          <span className="brand-sub">n8n console</span>
        </div>
      </div>

      <div className="nav-group-label">{t('nav_overview')}</div>
      {NAV.slice(0, 4).map((item) => (
        <a
          key={item.key}
          className={'nav-item' + (route.section === item.key || (item.key === 'overview' && route.path === '/') ? ' active' : '')}
          href={'#' + item.path}
        >
          <Icon name={item.icon} />
          <span className="label">{t('nav_' + item.key)}</span>
        </a>
      ))}
      <div className="nav-group-label">{t('settings_title')}</div>
      <a className={'nav-item' + (route.section === 'settings' ? ' active' : '')} href="#/settings">
        <Icon name="gear" />
        <span className="label">{t('nav_settings')}</span>
      </a>

      <div className="sidebar-foot">
        <div className="server-card">
          <div className="row">
            <span className={'pill ' + (connection.demo ? 'wait' : connection.state === 'connected' ? 'ok' : 'err')} style={{ height: 20, padding: '0 8px', fontSize: 10.5 }}>
              <span className="dot" />
              {connection.demo ? t('demo_mode') : connection.state === 'connected' ? t('connected_to') : t('error')}
            </span>
          </div>
          <div className="server-host" title={host}>{host || '—'}</div>
          <div className="server-state">
            <Icon name="server" size={12} />
            <span>{t('version')} 1.0.0</span>
            <button className="btn btn-ghost btn-sm" style={{ marginInlineStart: 'auto', height: 22, padding: '0 6px' }} onClick={disconnect}>
              <Icon name="logout" size={12} />
            </button>
          </div>
        </div>
      </div>
    </aside>
  )
}

export function Topbar ({ title, subtitle, actions, onBell }) {
  const { t, settings, updateSettings, unread } = useApp()
  return (
    <header className="topbar">
      <div className="topbar-title">
        <h1>{title}</h1>
        {subtitle ? <span>{subtitle}</span> : null}
      </div>
      <div className="topbar-spacer" />
      {actions}
      <button
        className="btn btn-ghost btn-sm"
        onClick={() => updateSettings({ lang: settings.lang === 'ar' ? 'en' : 'ar' })}
        title={t('language')}
      >
        {settings.lang === 'ar' ? 'EN' : 'ع'}
      </button>
      <button className="btn btn-ghost btn-icon bell" onClick={onBell} title={t('bell')}>
        <Icon name="bell" />
        {unread > 0 ? <span className="badge">{unread > 9 ? '9+' : unread}</span> : null}
      </button>
    </header>
  )
}

export function NotificationDrawer ({ onClose }) {
  const { t, notifications, clearNotifications, markNotificationsRead, lang } = useApp()
  useEffect(() => { markNotificationsRead() }, [markNotificationsRead])
  return (
    <div className="overlay" style={{ placeItems: 'stretch', padding: 0 }} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="drawer">
        <div className="drawer-head">
          <Icon name="bell" />
          <strong style={{ fontSize: 13.5 }}>{t('bell')}</strong>
          <div style={{ marginInlineStart: 'auto', display: 'flex', gap: 6 }}>
            <button className="btn btn-ghost btn-sm" onClick={clearNotifications}>{t('clear')}</button>
            <button className="btn btn-ghost btn-icon btn-sm" onClick={onClose}><Icon name="x" size={14} /></button>
          </div>
        </div>
        <div className="drawer-body">
          {notifications.length === 0 ? (
            <div className="empty" style={{ padding: '60px 20px' }}>
              <Icon name="bell" size={38} />
              <p>{t('no_notifications')}</p>
            </div>
          ) : notifications.map((n) => (
            <div className="notif" key={n.id} onClick={() => { navigate('/executions/' + n.executionId); onClose() }} style={{ cursor: 'pointer' }}>
              <span className="ico"><Icon name="alert" size={14} /></span>
              <div>
                <div className="t">{n.workflowName || ('#' + n.executionId)}</div>
                <div className="m">{n.message || t('error')}</div>
                <div className="m" style={{ opacity: 0.7 }}>{fmtRelative(n.at, lang)}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
