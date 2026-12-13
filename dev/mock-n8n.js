// Minimal fake n8n public API v1 for local testing: node dev/mock-n8n.js
const http = require('node:http')
const PORT = process.env.PORT || 5678
const KEY = process.env.API_KEY || 'nf_test_key'

const wf = (id, name, active, nodes) => ({
  id, name, active, createdAt: new Date(Date.now() - 864e5 * 9).toISOString(),
  updatedAt: new Date(Date.now() - 36e5 * 3).toISOString(),
  tags: [{ id: 't1', name: 'demo' }], nodes, connections: {}, settings: { executionOrder: 'v1' }, staticData: null
})
const workflows = [
  wf('1', 'أوردر جديد ← واتساب', true, [
    { id: 'n1', name: 'استقبال الحدث', type: 'n8n-nodes-base.webhook', typeVersion: 2, position: [260, 220], parameters: { path: 'new-order', httpMethod: 'POST' } },
    { id: 'n2', name: 'إرسال واتساب', type: 'n8n-nodes-base.whatsApp', typeVersion: 1, position: [520, 220], parameters: {} }
  ]),
  wf('2', 'تقرير يومي', false, [
    { id: 'n3', name: 'كل يوم ٩', type: 'n8n-nodes-base.scheduleTrigger', typeVersion: 1.2, position: [260, 220], parameters: {} }
  ])
]
workflows[0].connections = { 'استقبال الحدث': { main: [[{ node: 'إرسال واتساب', type: 'main', index: 0 }]] } }
const executions = Array.from({ length: 12 }, (_, i) => ({
  id: String(900 + i), workflowId: i % 3 === 0 ? '2' : '1', workflowName: i % 3 === 0 ? 'تقرير يومي' : 'أوردر جديد ← واتساب',
  mode: 'webhook', status: i % 5 === 0 ? 'error' : 'success',
  startedAt: new Date(Date.now() - i * 36e5).toISOString(),
  stoppedAt: new Date(Date.now() - i * 36e5 + 2400).toISOString(),
  durationMs: 2400, finished: true,
  errorMessage: i % 5 === 0 ? 'Node "إرسال واتساب" failed: 401 Unauthorized' : null
}))

const json = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)) }

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x')
  if (!url.pathname.startsWith('/api/v1')) return json(res, 404, { message: 'Not found' })
  if (req.headers['x-n8n-api-key'] !== KEY) return json(res, 401, { message: 'Unauthorized' })
  const p = url.pathname.replace('/api/v1', '')
  let m
  if (p === '/workflows' && req.method === 'GET') return json(res, 200, { data: workflows, nextCursor: null })
  if (p === '/workflows' && req.method === 'POST') {
    let body = ''
    req.on('data', (c) => { body += c })
    return req.on('end', () => {
      const parsed = JSON.parse(body || '{}')
      const created = wf(String(workflows.length + 1), parsed.name || 'New workflow', false, parsed.nodes || [])
      created.connections = parsed.connections || {}
      workflows.push(created)
      json(res, 201, created)
    })
  }
  if ((m = p.match(/^\/workflows\/([^/]+)$/))) {
    const found = workflows.find((w) => w.id === m[1])
    if (!found) return json(res, 404, { message: 'Workflow not found' })
    if (req.method === 'GET') return json(res, 200, found)
    if (req.method === 'DELETE') { workflows.splice(workflows.indexOf(found), 1); return json(res, 200, found) }
    if (req.method === 'PUT') { let b = ''; req.on('data', (c) => { b += c }); return req.on('end', () => { Object.assign(found, JSON.parse(b || '{}')); json(res, 200, found) }) }
  }
  if ((m = p.match(/^\/workflows\/([^/]+)\/(publish|unpublish|activate|deactivate)$/))) {
    const found = workflows.find((w) => w.id === m[1])
    if (!found) return json(res, 404, { message: 'Workflow not found' })
    found.active = m[2] === 'publish' || m[2] === 'activate'
    return json(res, 200, found)
  }
  if (p === '/executions' && req.method === 'GET') {
    let list = executions.slice()
    const status = url.searchParams.get('status')
    const workflowId = url.searchParams.get('workflowId')
    if (status) list = list.filter((e) => e.status === status)
    if (workflowId) list = list.filter((e) => e.workflowId === workflowId)
    return json(res, 200, { data: list.slice(0, Number(url.searchParams.get('limit') || 100)), nextCursor: null })
  }
  if ((m = p.match(/^\/executions\/([^/]+)$/))) {
    const found = executions.find((e) => e.id === m[1])
    if (!found) return json(res, 404, { message: 'Execution not found' })
    if (req.method === 'GET') {
      const workflow = workflows.find((w) => w.id === found.workflowId)
      return json(res, 200, {
        ...found,
        workflowData: workflow,
        data: { resultData: { runData: Object.fromEntries((workflow?.nodes || []).map((n, i) => [n.name, [{ startTime: i * 200, executionTime: 180 + i * 90, data: { main: [[{ json: { ok: true, node: n.name } }]] } }]])) } }
      })
    }
    if (req.method === 'DELETE') return json(res, 200, found)
  }
  if (p === '/tags') return json(res, 200, { data: [{ id: 't1', name: 'demo' }], nextCursor: null })
  return json(res, 404, { message: 'Not found: ' + req.method + ' ' + p })
}).listen(PORT, () => console.log('mock n8n on http://localhost:' + PORT + ' (API key: ' + KEY + ')'))
