import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles/base.css'
import './styles/ui.css'

const boot = document.getElementById('boot')
if (boot) boot.remove()

createRoot(document.getElementById('root')).render(<App />)

// PWA: register the service worker when served over http(s)
if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
  window.addEventListener('load', () => {
    import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true })).catch(() => {})
  })
}
