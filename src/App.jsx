import React, { useEffect, useState } from 'react'
import { AppProvider, useApp } from './lib/store.jsx'
import { Sidebar, Topbar, NotificationDrawer, useRoute, navigate } from './components/shell.jsx'
import { Toasts } from './components/ui.jsx'
import Connect from './screens/Connect.jsx'
import Overview from './screens/Overview.jsx'
import Workflows from './screens/Workflows.jsx'
import WorkflowDetail from './screens/WorkflowDetail.jsx'
import Executions from './screens/Executions.jsx'
import ExecutionDetail from './screens/ExecutionDetail.jsx'
import AIStudio from './screens/AIStudio.jsx'
import Settings from './screens/Settings.jsx'

function Routes ({ route }) {
  switch (route.section) {
    case 'workflows':
      return route.id ? <WorkflowDetail id={route.id} /> : <Workflows />
    case 'executions':
      return route.id ? <ExecutionDetail id={route.id} /> : <Executions />
    case 'ai':
      return <AIStudio />
    case 'settings':
      return <Settings />
    case 'overview':
    default:
      return <Overview />
  }
}

const TITLES = {
  overview: ['overview_title', 'overview_sub'],
  workflows: ['workflows_title', 'workflows_sub'],
  executions: ['executions_title', 'executions_sub'],
  ai: ['ai_title', 'ai_sub'],
  settings: ['settings_title', 'settings_sub']
}

function Shell ({ route }) {
  const { t, connection } = useApp()
  const [bellOpen, setBellOpen] = useState(false)

  useEffect(() => {
    if (!connection.demo && connection.state !== 'connected') navigate('/')
  }, [connection])

  const [tk, sk] = TITLES[route.section] || TITLES.overview
  const sub = route.id && route.section === 'workflows'
    ? t('detail_overview')
    : route.id && route.section === 'executions'
      ? t('exec_detail')
      : t(sk)

  return (
    <div className="app-shell">
      <Sidebar route={route} />
      <div className="main">
        <Topbar title={t(tk)} subtitle={sub} onBell={() => setBellOpen(true)} />
        <div className="content">
          <div className="content-inner">
            <Routes route={route} />
          </div>
        </div>
      </div>
      {bellOpen ? <NotificationDrawer onClose={() => setBellOpen(false)} /> : null}
    </div>
  )
}

function Root () {
  const route = useRoute()
  const { client, connection } = useApp()
  const connected = client && (connection.state === 'connected')
  return (
    <>
      {connected ? <Shell route={route} /> : <Connect />}
      <Toasts />
    </>
  )
}

export default function App () {
  return (
    <AppProvider>
      <Root />
    </AppProvider>
  )
}
