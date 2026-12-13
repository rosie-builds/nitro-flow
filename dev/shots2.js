'use strict'
const { app, BrowserWindow } = require('electron')
const path = require('node:path'); const fs = require('node:fs')
const OUT = process.env.SHOT_DIR || '/downloads/nitro-flow-shots'
const DIST = path.join(__dirname, '..', 'dist')
app.commandLine.appendSwitch('no-sandbox'); app.commandLine.appendSwitch('disable-dev-shm-usage')
app.disableHardwareAcceleration()
const wait = (ms) => new Promise(r => setTimeout(r, ms))
async function shot (win, name) { await wait(600); const img = await win.webContents.capturePage(); fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, name + '.png'), img.toPNG()); console.log('shot', name) }
async function js (win, code) { try { return await win.webContents.executeJavaScript(code, true) } catch (e) { console.log('js err', e.message); return null } }
const demo = `(() => { const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').includes('وضع العرض')); if(b) b.click(); return !!b })()`
const go = (h) => `(() => { window.location.hash = ${JSON.stringify(h)}; return 1 })()`

app.whenReady().then(async () => {
  const mk = (w, h, preload) => new BrowserWindow({ width: w, height: h, show: true, backgroundColor: '#070A12', webPreferences: { sandbox: false, contextIsolation: true, preload: preload ? path.join(__dirname, '..', 'electron', 'preload.js') : undefined } })
  const win = mk(1440, 900, true)
  await win.loadFile(path.join(DIST, 'index.html'))
  await wait(900)
  await js(win, 'localStorage.clear(); location.reload(); true')
  await wait(1400)
  await js(win, demo)
  await wait(1300)
  await js(win, go('/workflows/wf-1'))
  await wait(1200)
  await shot(win, '04-workflow-detail')
  await js(win, "(() => { const t=[...document.querySelectorAll('.tab')].find(x=>x.textContent.trim()==='JSON'); if(t){ t.click(); return 'clicked' } return 'none' })()")
  await wait(1200)
  await shot(win, '05-workflow-json')

  const mobile = mk(430, 880, false)
  await mobile.loadFile(path.join(DIST, 'index.html'))
  await wait(1000)
  await js(mobile, 'localStorage.clear(); location.reload(); true')
  await wait(1500)
  await js(mobile, demo)
  await wait(1600)
  await shot(mobile, '12-web-mobile')

  const web = mk(1440, 900, false)
  await web.loadFile(path.join(DIST, 'index.html'))
  await wait(1000)
  await js(web, 'localStorage.clear(); location.reload(); true')
  await wait(1500)
  await js(web, demo)
  await wait(1500)
  await js(web, go('/workflows'))
  await wait(900)
  await shot(web, '11-web-desktop')
  app.exit(0)
}).catch(e => { console.error('FAILED', e); app.exit(1) })
