'use strict'
const { app, BrowserWindow, ipcMain } = require('electron')
const path = require('node:path'); const fs = require('node:fs'); const http = require('node:http')
const OUT = process.env.SHOT_DIR || '/downloads/nitro-flow-shots'
const DIST = path.join(__dirname, '..', 'dist')
const AI_PORT = 4192
app.commandLine.appendSwitch('no-sandbox'); app.commandLine.appendSwitch('disable-dev-shm-usage')
app.disableHardwareAcceleration()
const wait = (ms) => new Promise(r => setTimeout(r, ms))

const mockWorkflow = {
  name: 'أوردر جديد ← واتساب وشيت',
  nodes: [
    { id: 'a', name: 'استقبال الأوردر', type: 'n8n-nodes-base.webhook', typeVersion: 2, position: [260, 220], parameters: { path: 'order', httpMethod: 'POST' } },
    { id: 'b', name: 'أوردر أكبر من ١٠٠٠؟', type: 'n8n-nodes-base.if', typeVersion: 2.2, position: [500, 220], parameters: {} },
    { id: 'c', name: 'تأكيد واتساب', type: 'n8n-nodes-base.whatsApp', typeVersion: 1, position: [740, 120], parameters: {} },
    { id: 'd', name: 'تسجيل في الشيت', type: 'n8n-nodes-base.googleSheets', typeVersion: 4.5, position: [980, 120], parameters: {} }
  ],
  connections: {
    'استقبال الأوردر': { main: [[{ node: 'أوردر أكبر من ١٠٠٠؟', type: 'main', index: 0 }]] },
    'أوردر أكبر من ١٠٠٠؟': { main: [[{ node: 'تأكيد واتساب', type: 'main', index: 0 }]] },
    'تأكيد واتساب': { main: [[{ node: 'تسجيل في الشيت', type: 'main', index: 0 }]] }
  },
  settings: { executionOrder: 'v1' }
}

function mockAI () {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let body = ''
      req.on('data', (c) => { body += c })
      req.on('end', () => {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: JSON.stringify(mockWorkflow) } }] }))
      })
    })
    srv.listen(AI_PORT, '127.0.0.1', () => resolve(srv))
  })
}

ipcMain.handle('nf:request', async (_e, { url, method = 'GET', headers = {}, body = null }) => {
  const target = new URL(url)
  const mod = target.protocol === 'https:' ? require('node:https') : require('node:http')
  const buf = body == null ? null : Buffer.from(String(body), 'utf8')
  const h = Object.assign({}, headers)
  if (buf) h['content-length'] = String(buf.length)
  return new Promise((resolve) => {
    const req = mod.request({ protocol: target.protocol, hostname: target.hostname, port: target.port || 80, path: target.pathname + target.search, method, headers: h }, (res) => {
      const chunks = []
      res.on('data', (c) => chunks.push(c))
      res.on('end', () => resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }))
    })
    req.on('error', (err) => resolve({ ok: false, status: 0, error: err.code || 'ERR', message: err.message }))
    if (buf) req.write(buf)
    req.end()
  })
})
ipcMain.handle('nf:store-key', () => ({ ok: true }))
ipcMain.handle('nf:load-key', () => ({ ok: true, key: null }))
ipcMain.handle('nf:app-info', () => ({ version: '1.0.0', platform: 'linux', electron: process.versions.electron }))

async function shot (win, name) { await wait(700); fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, name + '.png'), (await win.webContents.capturePage()).toPNG()); console.log('shot', name) }
async function js (win, code) { try { return await win.webContents.executeJavaScript(code, true) } catch (e) { console.log('js err', e.message); return null } }
const clickText = (txt) => `(() => { const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim().includes(${JSON.stringify(txt)})); if(b){b.click(); return true} return false })()`

app.whenReady().then(async () => {
  await mockAI()
  const win = new BrowserWindow({ width: 1440, height: 900, show: true, backgroundColor: '#070A12', webPreferences: { sandbox: false, contextIsolation: true, preload: path.join(__dirname, '..', 'electron', 'preload.js') } })
  await win.loadFile(path.join(DIST, 'index.html'))
  await wait(900)
  await js(win, `localStorage.clear(); localStorage.setItem('nitro-flow.settings.v1', JSON.stringify({ demo: true, lang: 'ar', serverUrl: '', apiKey: '', allowSelfSigned: false, autoRefresh: true, notifications: { enabled: true, interval: 45 }, ai: { enabled: true, baseUrl: 'http://127.0.0.1:${AI_PORT}/v1', model: 'gpt-4o-mini', apiKey: 'sk-test' } })); location.reload(); true`)
  await wait(2200)
  await js(win, "(() => { window.location.hash='/ai'; return 1 })()")
  await wait(900)
  await js(win, `(() => { const ta=document.querySelector('textarea'); const set=Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,'value').set; set.call(ta,'لما يجي أوردر جديد، لو أكبر من 1000 جنيه ابعت واتساب وسجّله في الشيت'); ta.dispatchEvent(new Event('input',{bubbles:true})); return 1 })()`)
  await wait(400)
  await js(win, clickText('ابني الوركفلو'))
  await wait(2000)
  console.log('PLAN', await js(win, `JSON.stringify([...document.querySelectorAll('.flow-step .body .n')].map(x=>x.textContent))`))
  console.log('BADGE', await js(win, `(() => { const p=[...document.querySelectorAll('.pill')].map(x=>x.textContent.trim()); return JSON.stringify(p.slice(0,3)) })()`))
  console.log('NOTE', await js(win, `(() => { const e=document.querySelector('.form-error'); return e ? e.textContent.trim().slice(0,300) : 'no note' })()`))
  await shot(win, '10-ai-with-llm')
  app.exit(0)
}).catch(e => { console.error('FAILED', e); app.exit(1) })
