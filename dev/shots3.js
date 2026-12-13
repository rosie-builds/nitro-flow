'use strict'
const { app, BrowserWindow } = require('electron')
const path = require('node:path'); const fs = require('node:fs'); const http = require('node:http')
const OUT = process.env.SHOT_DIR || '/downloads/nitro-flow-shots'
const DIST = path.join(__dirname, '..', 'dist')
const PORT = 4190
app.commandLine.appendSwitch('no-sandbox'); app.commandLine.appendSwitch('disable-dev-shm-usage')
app.disableHardwareAcceleration()
const wait = (ms) => new Promise(r => setTimeout(r, ms))
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.json': 'application/json' }
function serve () {
  const server = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0])
    let f = path.join(DIST, u === '/' ? 'index.html' : u)
    if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html')
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' })
    fs.createReadStream(f).pipe(res)
  })
  return new Promise(r => server.listen(PORT, '127.0.0.1', () => r(server)))
}
async function shot (win, name) { await wait(600); fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, name + '.png'), (await win.webContents.capturePage()).toPNG()); console.log('shot', name) }
async function js (win, code) { try { return await win.webContents.executeJavaScript(code, true) } catch (e) { console.log('js err', e.message); return null } }
const clickText = (txt) => `(() => { const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim().includes(${JSON.stringify(txt)})); if(b){b.click(); return true} return false })()`

app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1440, height: 900, show: true, backgroundColor: '#070A12', webPreferences: { sandbox: false, contextIsolation: true, preload: path.join(__dirname, '..', 'electron', 'preload.js') } })
  const errors = []
  win.webContents.on('console-message', (e, level, message) => { if (level >= 2) errors.push(message.slice(0, 200)) })
  await win.loadFile(path.join(DIST, 'index.html'))
  await wait(900)
  await js(win, 'localStorage.clear(); location.reload(); true')
  await wait(1400)
  await js(win, clickText('وضع العرض'))
  await wait(1400)
  await js(win, "(() => { window.location.hash = '/ai'; return 1 })()")
  await wait(900)
  await js(win, `(() => {
    const ta = document.querySelector('textarea');
    const set = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
    set.call(ta, 'لما يجي أوردر جديد من الموقع، ابعت رسالة واتساب للعميل وسجّل الأوردر في جوجل شيت');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    return true })()`)
  await wait(400)
  await js(win, clickText('ابني الوركفلو'))
  await wait(1600)
  const plan = await js(win, `(() => { const n=[...document.querySelectorAll('.flow-step .body .n')].map(x=>x.textContent); return JSON.stringify(n) })()`)
  console.log('PLAN', plan)
  await shot(win, '08-ai-studio')
  await js(win, clickText('حفظ في n8n'))
  await wait(2200)
  console.log('HASH', await js(win, 'location.hash'))
  await shot(win, '09-ai-saved-workflow')
  console.log('CONSOLE_ERRORS', JSON.stringify(errors.slice(0, 5)))

  // genuine web build over http (same bundle the PWA serves)
  let webOk = false
  const web = new BrowserWindow({ width: 1440, height: 900, show: true, backgroundColor: '#070A12', webPreferences: { sandbox: true, contextIsolation: true } })
  try {
    await serve()
    await web.loadURL('http://127.0.0.1:' + PORT + '/')
    webOk = true
  } catch (e) { console.log('WEB_LOAD_FAIL', e.message) }
  if (webOk) {
    await wait(1200)
    await js(web, 'localStorage.clear(); location.reload(); true')
    await wait(1600)
    await js(web, clickText('وضع العرض'))
    await wait(1800)
    await shot(web, '11-web-desktop')
    console.log('SW', await js(web, 'navigator.serviceWorker.getRegistrations().then(r=>r.length).catch(()=>-1)'))
    await js(web, "(() => { window.location.hash='/ai'; return 1 })()")
    await wait(900)
    await shot(web, '13-web-ai')
  }
  app.exit(0)
}).catch(e => { console.error('FAILED', e); app.exit(1) })
