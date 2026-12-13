// Demo dataset + an in-memory client with the same surface as the real n8n
// client. Used by "وضع العرض" so the console can be explored without a server,
// and by the screenshot harness.

import { ApiError } from './api.js'

const now = Date.now()
const iso = (msAgo) => new Date(now - msAgo).toISOString()

const n = (id, name, type, typeVersion, position, parameters) => ({
  id,
  name,
  type,
  typeVersion,
  position,
  parameters
})

const NODE_SAMPLES = {
  'n8n-nodes-base.webhook': { headers: { 'content-type': 'application/json' }, query: {}, body: { order_id: 'ORD-10428', customer: 'سارة أحمد', phone: '+201001234567', total: 1450, items: 3, city: 'المنصورة' } },
  'n8n-nodes-base.set': { order_id: 'ORD-10428', customer: 'سارة أحمد', total: 1450, currency: 'EGP', priority: 'high', formatted_total: '1,450 ج.م' },
  'n8n-nodes-base.whatsApp': { messaging_product: 'whatsapp', contacts: [{ input: '+201001234567', wa_id: '201001234567' }], messages: [{ id: 'wamid.HBgNMjAxMDAxMjM0NTY3' }] },
  'n8n-nodes-base.googleSheets': { spreadsheetId: '1AbCdEfGhIjKlMnOpQrStUvWxYz', updatedRange: 'Orders!A2:F2', updatedRows: 1 },
  'n8n-nodes-base.if': { passed: true },
  'n8n-nodes-base.gmail': { id: '19b2f0c4a1d2e3f4', threadId: '19b2f0c4a1d2e3f4', labelIds: ['SENT'] },
  'n8n-nodes-base.scheduleTrigger': { timestamp: iso(1000 * 60 * 60 * 9) },
  'n8n-nodes-base.postgres': [{ order_date: '2026-12-13', orders: 184, revenue: 96540, avg_order: 524.7 }],
  'n8n-nodes-base.httpRequest': { statusCode: 200, headers: { 'content-type': 'application/json' }, body: { synced: 42, skipped: 3 } },
  'n8n-nodes-base.slack': { ok: true, channel: 'C0PAYMENTS', ts: '1765600000.001200' },
  'n8n-nodes-base.code': { summary: [{ region: 'القاهرة', orders: 612, revenue: 384120 }, { region: 'الإسكندرية', orders: 289, revenue: 191450 }] },
  'n8n-nodes-base.emailSend': { accepted: ['management@hassa.dev'], response: '250 OK' }
}

const NODE_POSITIONS = (i) => [260 + (i % 4) * 220, 200 + Math.floor(i / 4) * 190]

function chain (nodes) {
  const connections = {}
  nodes.forEach((node, i) => {
    if (i === nodes.length - 1) return
    connections[node.name] = { main: [[{ node: nodes[i + 1].name, type: 'main', index: 0 }]] }
  })
  return connections
}

function wf (id, name, tags, active, nodes, extra = {}) {
  return {
    id,
    name,
    active,
    createdAt: iso(1000 * 60 * 60 * 24 * 40),
    updatedAt: iso(1000 * 60 * 60 * (6 + Number(id.replace(/\D/g, '')) * 5)),
    tags: tags.map((t, i) => ({ id: 'tag-' + i, name: t })),
    nodes,
    connections: chain(nodes),
    settings: { executionOrder: 'v1', saveManualExecutions: true },
    staticData: null,
    versionId: 'v-' + id,
    meta: { templateCredsSetupCompleted: true },
    ...extra
  }
}

export const DEMO_WORKFLOWS = [
  wf('wf-1', 'أوردر جديد ← واتساب + شيت', ['مبيعات', 'واتساب'], true, [
    n('a1', 'أوردر جديد', 'n8n-nodes-base.webhook', 2, NODE_POSITIONS(0), { path: 'new-order', httpMethod: 'POST', responseMode: 'onReceived' }),
    n('a2', 'تجهيز البيانات', 'n8n-nodes-base.set', 3.4, NODE_POSITIONS(1), { mode: 'manual' }),
    n('a3', 'تأكيد واتساب', 'n8n-nodes-base.whatsApp', 1, NODE_POSITIONS(2), { operation: 'send', textBody: 'تم استلام أوردرك يا {{$json.customer}} ✅' }),
    n('a4', 'تسجيل في الشيت', 'n8n-nodes-base.googleSheets', 4.5, NODE_POSITIONS(3), { operation: 'append', sheetName: 'Orders' }),
    n('a5', 'أوردر كبير؟', 'n8n-nodes-base.if', 2.2, NODE_POSITIONS(4), { conditions: { number: [{ value1: '={{$json.total}}', operation: 'larger', value2: 1000 }] } }),
    n('a6', 'تنبيه المبيعات', 'n8n-nodes-base.gmail', 2.1, NODE_POSITIONS(5), { sendTo: 'sales@hassa.dev', subject: 'أوردر كبير جديد' })
  ]),
  wf('wf-2', 'تقرير المبيعات اليومي', ['تقارير'], true, [
    n('b1', 'كل يوم ٩ صباحًا', 'n8n-nodes-base.scheduleTrigger', 1.2, NODE_POSITIONS(0), { rule: { interval: [{ field: 'cronExpression', expression: '0 9 * * *' }] } }),
    n('b2', 'إجمالي اليوم', 'n8n-nodes-base.postgres', 2.5, NODE_POSITIONS(1), { operation: 'executeQuery', query: 'select count(*) orders, sum(total) revenue from orders where created_at::date = current_date' }),
    n('b3', 'تنسيق التقرير', 'n8n-nodes-base.set', 3.4, NODE_POSITIONS(2), { mode: 'manual' }),
    n('b4', 'إرسال بالبريد', 'n8n-nodes-base.gmail', 2.1, NODE_POSITIONS(3), { sendTo: 'management@hassa.dev', subject: 'تقرير المبيعات اليومي' })
  ]),
  wf('wf-3', 'مزامنة المخزون كل ربع ساعة', ['مخزون', 'متجر'], true, [
    n('c1', 'كل ١٥ دقيقة', 'n8n-nodes-base.scheduleTrigger', 1.2, NODE_POSITIONS(0), { rule: { interval: [{ field: 'minutes', minutesInterval: 15 }] } }),
    n('c2', 'جلب من المتجر', 'n8n-nodes-base.httpRequest', 4.2, NODE_POSITIONS(1), { method: 'GET', url: 'https://shop.example.com/api/inventory' }),
    n('c3', 'فيه فرق؟', 'n8n-nodes-base.if', 2.2, NODE_POSITIONS(2), { conditions: {} }),
    n('c4', 'تحديث الشيت', 'n8n-nodes-base.googleSheets', 4.5, NODE_POSITIONS(3), { operation: 'update', sheetName: 'Stock' })
  ]),
  wf('wf-4', 'تنبيه فشل الدفع', ['مدفوعات', 'تنبيهات'], false, [
    n('d1', 'إشعار من بوابة الدفع', 'n8n-nodes-base.webhook', 2, NODE_POSITIONS(0), { path: 'payment-failed', httpMethod: 'POST' }),
    n('d2', 'فشل فعلاً؟', 'n8n-nodes-base.if', 2.2, NODE_POSITIONS(1), { conditions: {} }),
    n('d3', 'تنبيه سلاك', 'n8n-nodes-base.slack', 2.2, NODE_POSITIONS(2), { resource: 'message', operation: 'post', channelId: 'C0PAYMENTS' })
  ]),
  wf('wf-5', 'ملخص أسبوعي للإدارة', ['تقارير', 'إدارة'], false, [
    n('e1', 'كل جمعة', 'n8n-nodes-base.scheduleTrigger', 1.2, NODE_POSITIONS(0), { rule: { interval: [{ field: 'cronExpression', expression: '0 18 * * 5' }] } }),
    n('e2', 'تجميع المناطق', 'n8n-nodes-base.code', 2, NODE_POSITIONS(1), { jsCode: 'return items.map(i => i.json)' }),
    n('e3', 'إرسال الملخص', 'n8n-nodes-base.emailSend', 2.1, NODE_POSITIONS(2), { toEmail: 'management@hassa.dev' })
  ]),
  wf('wf-6', 'رد آلي على رسائل العملاء', ['دعم', 'ذكاء اصطناعي'], true, [
    n('f1', 'رسالة واتساب', 'n8n-nodes-base.webhook', 2, NODE_POSITIONS(0), { path: 'wa-inbound', httpMethod: 'POST' }),
    n('f2', 'تحليل الرسالة', 'n8n-nodes-base.httpRequest', 4.2, NODE_POSITIONS(1), { method: 'POST', url: 'https://api.openai.com/v1/chat/completions' }),
    n('f3', 'الرد على العميل', 'n8n-nodes-base.whatsApp', 1, NODE_POSITIONS(2), { operation: 'send' })
  ])
]

const WORKFLOW_BY_ID = Object.fromEntries(DEMO_WORKFLOWS.map((w) => [w.id, w]))

function mulberry (seed) {
  let a = seed
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const ERRORS = [
  { message: 'Node "إرسال بالبريد" failed: 401 Unauthorized — Gmail credential expired', node: 'إرسال بالبريد' },
  { message: 'Node "جلب من المتجر" failed: connect ETIMEDOUT 51.20.14.88:443', node: 'جلب من المتجر' },
  { message: 'Node "تنبيه سلاك" failed: channel_not_found (C0PAYMENTS)', node: 'تنبيه سلاك' },
  { message: 'Node "تأكيد واتساب" failed: 131030 Recipient phone number not in allowed list', node: 'تأكيد واتساب' },
  { message: 'Node "تحديث الشيت" failed: Quota exceeded for quota metric sheets.googleapis.com', node: 'تحديث الشيت' }
]

function buildRunData (workflow, rnd, failed) {
  const runData = {}
  let cursor = 0
  workflow.nodes.forEach((node, index) => {
    const isFailureNode = failed && failed.node === node.name
    const duration = 40 + Math.floor(rnd() * 420)
    const start = cursor
    cursor += duration + 30
    const sample = NODE_SAMPLES[node.type]
    const entry = {
      startTime: start,
      executionTime: duration,
      source: [],
      data: { main: [[{ json: Array.isArray(sample) ? sample[0] : (sample || { ok: true }) }]] }
    }
    if (isFailureNode) {
      entry.error = { message: failed.message, name: 'NodeOperationError', description: failed.message }
    }
    runData[node.name] = [entry]
    if (isFailureNode) return
  })
  return runData
}

function buildExecutions () {
  const rnd = mulberry(20261213)
  const list = []
  const statuses = [
    ['success', 0.74], ['error', 0.13], ['running', 0.04], ['waiting', 0.05], ['canceled', 0.04]
  ]
  let id = 48210
  for (let i = 0; i < 54; i++) {
    const workflow = DEMO_WORKFLOWS[Math.floor(rnd() * DEMO_WORKFLOWS.length)]
    const roll = rnd()
    let acc = 0
    let status = 'success'
    for (const [s, p] of statuses) { acc += p; if (roll <= acc) { status = s; break } }
    const minutesAgo = Math.floor(rnd() * 60 * 24 * 7) + i * 3
    const startedAt = iso(minutesAgo * 60 * 1000)
    const failed = status === 'error' ? ERRORS[Math.floor(rnd() * ERRORS.length)] : null
    const durationMs = status === 'running' ? null : 900 + Math.floor(rnd() * 6400)
    list.push({
      id: String(id--),
      workflowId: workflow.id,
      workflowName: workflow.name,
      mode: rnd() > 0.82 ? 'trigger' : rnd() > 0.5 ? 'webhook' : 'manual',
      status,
      startedAt,
      stoppedAt: durationMs ? new Date(new Date(startedAt).getTime() + durationMs).toISOString() : null,
      durationMs,
      waitTill: status === 'waiting' ? new Date(Date.now() + 1000 * 60 * 42).toISOString() : null,
      finished: status === 'success' || status === 'error' || status === 'canceled',
      retryOf: null,
      retrySuccessId: null,
      errorMessage: failed ? failed.message : null,
      _failed: failed
    })
  }
  return list
}

const DEMO_EXECUTIONS = buildExecutions()

export function createDemoClient () {
  const state = {
    workflows: JSON.parse(JSON.stringify(DEMO_WORKFLOWS)),
    executions: DEMO_EXECUTIONS.slice()
  }
  let nextId = 9000

  const delay = (ms = 160) => new Promise((r) => setTimeout(r, ms))

  function paginate (arr, { limit = 100, cursor } = {}) {
    const start = cursor ? Number(cursor) : 0
    const page = arr.slice(start, start + limit)
    const next = start + limit < arr.length ? String(start + limit) : null
    return { data: page, nextCursor: next }
  }

  return {
    base: 'https://n8n.yourserver.com',
    demo: true,
    async ping () { await delay(90); return { ok: true, count: state.workflows.length } },
    workflows: {
      async list (params = {}) {
        await delay()
        let items = state.workflows.slice()
        if (params.active === 'true' || params.active === true) items = items.filter((w) => w.active)
        if (params.active === 'false' || params.active === false) items = items.filter((w) => !w.active)
        if (params.name) items = items.filter((w) => w.name.toLowerCase().includes(String(params.name).toLowerCase()))
        return paginate(items, params)
      },
      async get (id) {
        await delay(120)
        const found = state.workflows.find((w) => w.id === id)
        if (!found) throw new ApiError('Workflow not found', 404)
        return JSON.parse(JSON.stringify(found))
      },
      async create (wf) {
        await delay(300)
        const created = {
          ...JSON.parse(JSON.stringify(wf)),
          id: 'wf-' + (++nextId),
          active: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          tags: (wf.tags || []).map((t, i) => (typeof t === 'string' ? { id: 'tag-' + i, name: t } : t))
        }
        state.workflows.unshift(created)
        return created
      },
      async update (id, wf) {
        await delay(260)
        const idx = state.workflows.findIndex((w) => w.id === id)
        if (idx < 0) throw new ApiError('Workflow not found', 404)
        state.workflows[idx] = { ...state.workflows[idx], ...JSON.parse(JSON.stringify(wf)), updatedAt: new Date().toISOString() }
        return state.workflows[idx]
      },
      async remove (id) {
        await delay(220)
        state.workflows = state.workflows.filter((w) => w.id !== id)
        return { ok: true }
      },
      async publish (id) { return this.setActiveInternal(id, true) },
      async unpublish (id) { return this.setActiveInternal(id, false) },
      async activate (id) { return this.setActiveInternal(id, true) },
      async deactivate (id) { return this.setActiveInternal(id, false) },
      async setActiveInternal (id, active) {
        await delay(240)
        const found = state.workflows.find((w) => w.id === id)
        if (!found) throw new ApiError('Workflow not found', 404)
        found.active = active
        found.updatedAt = new Date().toISOString()
        return found
      },
      async archive (id) {
        await delay(180)
        const found = state.workflows.find((w) => w.id === id)
        if (found) found.isArchived = true
        return found || { ok: true }
      },
      async unarchive (id) {
        await delay(180)
        const found = state.workflows.find((w) => w.id === id)
        if (found) found.isArchived = false
        return found || { ok: true }
      },
      async run (id, body = {}) {
        await delay(420)
        const workflow = state.workflows.find((w) => w.id === id)
        if (!workflow) throw new ApiError('Workflow not found', 404)
        const hasTrigger = workflow.nodes.some((nd) => nd.type === 'n8n-nodes-base.webhook')
        if (hasTrigger && !body.runData) {
          const err = new ApiError('This workflow waits for an external event (webhook). Send run data or trigger the webhook URL.', 409)
          throw err
        }
        const exec = {
          id: String(++nextId),
          workflowId: id,
          workflowName: workflow.name,
          mode: 'manual',
          status: 'running',
          startedAt: new Date().toISOString(),
          stoppedAt: null,
          durationMs: null,
          finished: false,
          _failed: null
        }
        state.executions.unshift(exec)
        setTimeout(() => {
          exec.status = 'success'
          exec.stoppedAt = new Date().toISOString()
          exec.durationMs = 1840
          exec.finished = true
        }, 2500)
        return { executionId: exec.id }
      },
      async tags () { return { data: [] } }
    },
    executions: {
      async list (params = {}) {
        await delay(140)
        let items = state.executions.slice()
        if (params.status) items = items.filter((e) => e.status === params.status)
        if (params.workflowId) items = items.filter((e) => e.workflowId === params.workflowId)
        items = items.map(({ _failed, ...rest }) => rest)
        return paginate(items, params)
      },
      async get (id, includeData = true) {
        await delay(200)
        const exec = state.executions.find((e) => e.id === id)
        if (!exec) throw new ApiError('Execution not found', 404)
        const workflow = state.workflows.find((w) => w.id === exec.workflowId) || DEMO_WORKFLOWS[0]
        const { _failed, ...rest } = exec
        if (!includeData) return rest
        return {
          ...rest,
          workflowData: workflow,
          data: {
            resultData: {
              runData: buildRunData(workflow, mulberry(Number(id) || 7), _failed),
              error: _failed ? { message: _failed.message, stack: 'Error: ' + _failed.message + '\n    at WorkflowExecute.runNode (WorkflowExecute.ts:1120)', node: { name: _failed.node } } : undefined,
              lastNodeExecuted: workflow.nodes[workflow.nodes.length - 1].name
            }
          }
        }
      },
      async remove (id) {
        await delay(160)
        state.executions = state.executions.filter((e) => e.id !== id)
        return { ok: true }
      },
      async retry (id) {
        await delay(400)
        const exec = state.executions.find((e) => e.id === id)
        if (!exec) throw new ApiError('Execution not found', 404)
        const fresh = { ...exec, id: String(++nextId), status: 'running', startedAt: new Date().toISOString(), stoppedAt: null, durationMs: null, retryOf: id, finished: false }
        state.executions.unshift(fresh)
        setTimeout(() => { fresh.status = 'success'; fresh.finished = true; fresh.durationMs = 2100; fresh.stoppedAt = new Date().toISOString() }, 3000)
        return { id: fresh.id }
      },
      async stop (id) {
        await delay(260)
        const exec = state.executions.find((e) => e.id === id)
        if (exec) { exec.status = 'canceled'; exec.stoppedAt = new Date().toISOString(); exec.finished = true }
        return { ok: true }
      }
    },
    /** Test-only helper used by the screenshot harness. */
    _injectFailure () {
      const exec = {
        id: String(++nextId),
        workflowId: 'wf-4',
        workflowName: 'تنبيه فشل الدفع',
        mode: 'webhook',
        status: 'error',
        startedAt: new Date().toISOString(),
        stoppedAt: new Date().toISOString(),
        durationMs: 2100,
        finished: true,
        errorMessage: 'Node "تنبيه سلاك" failed: channel_not_found',
        _failed: ERRORS[2]
      }
      state.executions.unshift(exec)
      return exec
    }
  }
}
