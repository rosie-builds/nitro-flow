// Optional AI layer: any OpenAI-compatible chat completions endpoint
// (OpenAI, Groq, OpenRouter, Ollama, LM Studio…) returns a workflow JSON.

import { httpRequest } from '../lib/bridge.js'
import { nodeMeta } from './templates.js'

const SYSTEM = `You are Nitro Flow's workflow architect for n8n (version 1.0 and newer).
You answer with ONE JSON object and nothing else: an n8n workflow.

Shape:
{
  "name": "short name in the language of the request",
  "nodes": [
    {
      "id": "uuid-or-short-id",
      "name": "unique human name",
      "type": "n8n-nodes-base.webhook",
      "typeVersion": 2,
      "position": [260, 220],
      "parameters": { }
    }
  ],
  "connections": {
    "Node A": { "main": [[{ "node": "Node B", "type": "main", "index": 0 }]] }
  },
  "settings": { "executionOrder": "v1" }
}

Rules:
- 3 to 8 nodes. Always start with a trigger: n8n-nodes-base.webhook (typeVersion 2), n8n-nodes-base.scheduleTrigger (1.2) or n8n-nodes-base.manualTrigger (1).
- Prefer these node types: n8n-nodes-base.whatsApp, n8n-nodes-base.gmail, n8n-nodes-base.emailSend, n8n-nodes-base.googleSheets, n8n-nodes-base.slack, n8n-nodes-base.telegram, n8n-nodes-base.postgres, n8n-nodes-base.httpRequest, n8n-nodes-base.if, n8n-nodes-base.set, n8n-nodes-base.code, n8n-nodes-base.wait.
- Never include credentials or credential ids. Reference secrets as {{ $env.NAME }} expressions.
- Use n8n expressions like {{ $json.field }} inside string parameter values, prefixed with "=".
- Node names in the request's language; positions on a left-to-right grid with 240px x-steps.
- connections must reference node names that exist.`

export function normalizeWorkflow (input, fallbackName = 'Nitro Flow workflow') {
  const wf = typeof input === 'string' ? JSON.parse(input) : input
  if (!wf || typeof wf !== 'object') throw new Error('AI_DID_NOT_RETURN_WORKFLOW')
  if (!Array.isArray(wf.nodes) || !wf.nodes.length) throw new Error('AI_DID_NOT_RETURN_NODES')

  const used = new Set()
  const nodes = wf.nodes.map((raw, i) => {
    let name = String(raw.name || raw.type || 'Node ' + (i + 1)).trim()
    let candidate = name
    let k = 2
    while (used.has(candidate)) { candidate = name + ' ' + k++; }
    used.add(candidate)
    const type = String(raw.type || 'n8n-nodes-base.noOp')
    return {
      id: String(raw.id || 'nf-' + i + '-' + Math.random().toString(36).slice(2, 7)),
      name: candidate,
      type,
      typeVersion: Number(raw.typeVersion) || 1,
      position: Array.isArray(raw.position) ? [Number(raw.position[0]) || 0, Number(raw.position[1]) || 0] : [260 + (i % 4) * 240, 220 + Math.floor(i / 4) * 200],
      parameters: raw.parameters && typeof raw.parameters === 'object' ? raw.parameters : {},
      ...(raw.disabled ? { disabled: true } : {})
    }
  })

  const names = new Set(nodes.map((n) => n.name))
  const connections = {}
  const rawConn = wf.connections && typeof wf.connections === 'object' ? wf.connections : {}
  for (const [from, value] of Object.entries(rawConn)) {
    if (!names.has(from)) continue
    const main = Array.isArray(value && value.main) ? value.main : []
    const cleaned = main.map((branch) =>
      (Array.isArray(branch) ? branch : [])
        .filter((c) => c && names.has(c.node))
        .map((c) => ({ node: c.node, type: 'main', index: Number(c.index) || 0 }))
    )
    if (cleaned.some((b) => b.length)) connections[from] = { main: cleaned }
  }

  return {
    name: String(wf.name || fallbackName).slice(0, 120),
    nodes,
    connections,
    settings: wf.settings && typeof wf.settings === 'object' ? wf.settings : { executionOrder: 'v1', saveManualExecutions: true },
    staticData: null,
    meta: {
      nitroFlow: { engine: 'ai', createdAt: new Date().toISOString(), version: 1 }
    }
  }
}

export async function buildWithAI ({ ai, prompt, existing = null, lang = 'ar' }) {
  if (!ai || !ai.baseUrl || !ai.model) throw new Error('AI_NOT_CONFIGURED')
  const base = String(ai.baseUrl).replace(/\/+$/, '')
  const url = base.endsWith('/chat/completions') ? base : base + '/chat/completions'

  const userContent = existing
    ? `Current workflow JSON:\n${JSON.stringify({ name: existing.name, nodes: existing.nodes, connections: existing.connections })}\n\nChange requested: ${prompt}\n\nReturn the full updated workflow JSON.`
    : `Build an n8n workflow for this request:\n${prompt}\n\nAnswer in ${lang === 'ar' ? 'Arabic for node names' : 'English'}.`

  const res = await httpRequest({
    url,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(ai.apiKey ? { Authorization: 'Bearer ' + ai.apiKey } : {})
    },
    body: JSON.stringify({
      model: ai.model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: userContent }
      ]
    })
  })

  if (res.status === 0) throw new Error('AI_NETWORK')
  if (!res.ok) {
    let message = 'HTTP ' + res.status
    try { message = JSON.parse(res.body).error?.message || message } catch { /* keep */ }
    const err = new Error(message)
    err.status = res.status
    throw err
  }

  const payload = JSON.parse(res.body)
  const content = payload?.choices?.[0]?.message?.content
  if (!content) throw new Error('AI_EMPTY_RESPONSE')

  let parsed
  try {
    parsed = JSON.parse(content)
  } catch {
    const match = content.match(/\{[\s\S]*\}/)
    if (!match) throw new Error('AI_BAD_JSON')
    parsed = JSON.parse(match[0])
  }

  const workflow = normalizeWorkflow(parsed, 'Nitro Flow workflow')
  workflow.meta.nitroFlow.prompt = prompt
  workflow.meta.nitroFlow.model = ai.model

  const steps = workflow.nodes.map((nd) => ({
    name: nd.name,
    type: nd.type,
    kind: nodeMeta(nd.type).kind,
    label: nodeMeta(nd.type).label[lang] || nd.name
  }))

  const warnings = []
  const credNodes = workflow.nodes.filter((nd) => nodeMeta(nd.type).creds)
  if (credNodes.length) {
    warnings.push({
      code: 'credentials',
      nodes: credNodes.map((nd) => ({ name: nd.name, creds: nodeMeta(nd.type).creds })),
      text: {
        ar: 'محتاج credentials جوه n8n لـ: ' + credNodes.map((nd) => nodeMeta(nd.type).creds).join('، '),
        en: 'Credentials needed inside n8n for: ' + credNodes.map((nd) => nodeMeta(nd.type).creds).join(', ')
      }
    })
  }

  return { workflow, warnings, steps, engine: 'ai', model: ai.model }
}

export async function testAI (ai) {
  const base = String(ai.baseUrl || '').replace(/\/+$/, '')
  if (!base) throw new Error('AI_NOT_CONFIGURED')
  const res = await httpRequest({
    url: base.endsWith('/chat/completions') ? base : base + '/chat/completions',
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(ai.apiKey ? { Authorization: 'Bearer ' + ai.apiKey } : {}) },
    body: JSON.stringify({
      model: ai.model,
      max_tokens: 8,
      messages: [{ role: 'user', content: 'ping' }]
    })
  })
  if (res.status === 0) throw new Error('AI_NETWORK')
  if (!res.ok) {
    let message = 'HTTP ' + res.status
    try { message = JSON.parse(res.body).error?.message || message } catch { /* keep */ }
    throw new Error(message)
  }
  return true
}
