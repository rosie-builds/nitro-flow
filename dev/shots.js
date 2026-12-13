'use strict'
// Screenshot harness: drives the real built app in Electron and in a plain
// browser window (PWA mode), then saves PNGs. Run: npm run shots
const { app, BrowserWindow } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const http = require('node:http')

const OUT = process.env.SHOT_DIR || '/downloads/nitro-flow-shots'
const DIST = path.join(__dirname, '..', 'dist')
const PORT = 4181

app.commandLine.appendSwitch('no-sandbox')
app.commandLine.appendSwitch('disable-gpu')
app.commandLine.appendSwitch('disable-dev-shm-usage')
app.disableHardwareAcceleration()

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2', '.json': 'application/json'
}

function serve () {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = decodeURIComponent(req.url.split('?')[0])
      let file = path.join(DIST, url === '/' ? 'index.html' : url)
      if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html')
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' })
      fs.createReadStream(file).pipe(res)
    })
    server.listen(PORT, '127.0.0.1', () => resolve(server))
  })
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

async function shot (win, name) {
  await wait(650)
  const img = await win.webContents.capturePage()
  fs.mkdirSync(OUT, { recursive: true })
  const file = path.join(OUT, name + '.png')
  fs.writeFileSync(file, img.toPNG())
  const size = fs.statSync(file).size
  console.log('shot', name, size)
}

async function js (win, code) {
  try {
    return await win.webContents.executeJavaScript(code, true)
  } catch (err) {
    console.log('js error:', err.message)
    return null
  }
}

const clickByText = (text) => `
(() => {
  const els = [...document.querySelectorAll('button, a, .chip, .nav-item, .tab, tbody tr')];
  const el = els.find(e => (e.textContent || '').trim().includes(${JSON.stringify(text)}));
  if (el) { el.click(); return true; } return false;
})()`

const go = (hash) => `(() => { window.location.hash = ${JSON.stringify(hash)}; return true })()`

async function main () {
  await serve()
  const win = new BrowserWindow({
    width: 1440, height: 900, show: true, backgroundColor: '#070A12',
    webPreferences: { preload: path.join(__dirname, '..', 'electron', 'preload.js'), contextIsolation: true, sandbox: false }
  })
  await win.loadFile(path.join(DIST, 'index.html'))
  await wait(700)
  await js(win, 'localStorage.clear(); location.reload(); true')
  await wait(1400)

  await shot(win, '01-connect')

  await js(win, clickByText('وضع العرض'))
  await wait(1500)
  await shot(win, '02-overview')

  await js(win, go('/workflows'))
  await wait(900)
  await shot(win, '03-workflows')

  await js(win, clickByText('أوردر جديد'))
  await wait(1100)
  await shot(win, '04-workflow-detail')

  await js(win, clickByText('JSON'))
  await wait(700)
  await shot(win, '05-workflow-json')

  await js(win, go('/executions'))
  await wait(900)
  await shot(win, '06-executions')

  await js(win, clickByText('فشل'))
  await wait(900)
  await js(win, "document.querySelector('tbody tr')?.click(); true")
  await wait(1300)
  await shot(win, '07-execution-detail')

  await js(win, go('/ai'))
  await wait(800)
  await js(win, `(() => {
    const ta = document.querySelector('textarea');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
    setter.call(ta, 'لما يجي أوردر جديد من الموقع، ابعت رسالة واتساب للعميل وسجّل الأوردر في جوجل شيت');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`)
  await wait(400)
  await js(win, clickByText('ابني الوركفلو'))
  await wait(1400)
  await shot(win, '08-ai-studio')

  await js(win, go('/settings'))
  await wait(900)
  await shot(win, '09-settings')

  // English / LTR variant of the overview
  await js(win, go('/'))
  await wait(600)
  await js(win, "(() => { const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='EN'); if(b) b.click(); return true })()")
  await wait(1100)
  await shot(win, '10-overview-en')

  // PWA in a plain browser window (no Electron bridge)
  const web = new BrowserWindow({
    width: 1440, height: 900, show: true, backgroundColor: '#070A12',
    webPreferences: { contextIsolation: true, sandbox: true }
  })
  await web.loadURL(`http://127.0.0.1:${PORT}/`)
  await wait(1200)
  await js(web, 'localStorage.clear(); location.reload(); true')
  await wait(1500)
  await js(web, clickByText('وضع العرض'))
  await wait(1600)
  await js(web, go('/workflows'))
  await wait(900)
  await shot(web, '11-pwa-workflows')

  const mobile = new BrowserWindow({
    width: 430, height: 880, show: true, backgroundColor: '#070A12',
    webPreferences: { contextIsolation: true, sandbox: true }
  })
  await mobile.loadURL(`http://127.0.0.1:${PORT}/`)
  await wait(1200)
  await js(mobile, clickByText('وضع العرض'))
  await wait(1600)
  await shot(mobile, '12-pwa-mobile')

  const sw = await js(web, `navigator.serviceWorker.getRegistrations().then(r => r.length)`)
  console.log('service workers registered:', sw)

  app.quit()
}

app.whenReady().then(main).catch((err) => { console.error('FAILED', err); app.exit(1) })
