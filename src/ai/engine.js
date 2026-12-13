// Local intent → n8n workflow engine.
// Runs with no API key so the AI Studio always produces something real.

import { nodeMeta } from './templates.js'

const AR_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' }

export function normalize (text) {
  return String(text || '')
    .replace(/[٠-٩]/g, (d) => AR_DIGITS[d])
    .replace(/[إأآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[ًٌٍَُِّْـ]/g, '')
    .toLowerCase()
}

const has = (text, words) => words.some((w) => text.includes(w))

let seq = 0
const uid = () => 'nf-' + (++seq) + '-' + Math.random().toString(36).slice(2, 7)

function mkNode (name, type, typeVersion, position, parameters) {
  return { id: uid(), name, type, typeVersion, position, parameters }
}

const ACTIONS = [
  {
    key: 'whatsapp',
    words: ['واتس', 'واتساب', 'whatsapp', 'wa '],
    build: () => mkNode('إرسال واتساب', 'n8n-nodes-base.whatsApp', 1, [0, 0], {
      operation: 'send',
      phoneNumberId: '={{ $env.WHATSAPP_PHONE_NUMBER_ID }}',
      recipientPhoneNumber: '={{ $json.phone || $json.phone_number || "" }}',
      textBody: '=' + 'أهلاً {{$json.customer || $json.name || "بيك"}} 👋\nتم استلام طلبك بنجاح، وهنكلمك في أقرب وقت.'
    })
  },
  {
    key: 'email',
    words: ['ايميل', 'بريد', 'email', 'gmail', 'جيميل', 'ميل'],
    build: () => mkNode('إرسال بريد', 'n8n-nodes-base.gmail', 2.1, [0, 0], {
      sendTo: '={{ $env.NOTIFY_EMAIL || "you@example.com" }}',
      subject: '=تنبيه: {{$json.order_id || $json.subject || "حدث جديد"}}',
      message: '=التفاصيل:\n{{ JSON.stringify($json, null, 2) }}',
      options: {}
    })
  },
  {
    key: 'sheets',
    words: ['شيت', 'شيتس', 'جوجل شيت', 'sheets', 'spreadsheet', 'اكسل', 'excel', 'سجل', 'سجّل'],
    build: () => mkNode('تسجيل في الشيت', 'n8n-nodes-base.googleSheets', 4.5, [0, 0], {
      operation: 'append',
      documentId: { __rl: true, value: '={{ $env.SHEET_ID }}', mode: 'id' },
      sheetName: { __rl: true, value: 'Sheet1', mode: 'name' },
      columns: { mappingMode: 'autoMapInputData', value: {} },
      options: {}
    })
  },
  {
    key: 'slack',
    words: ['سلاك', 'slack'],
    build: () => mkNode('رسالة سلاك', 'n8n-nodes-base.slack', 2.2, [0, 0], {
      resource: 'message', operation: 'post',
      select: 'channel', channelId: { __rl: true, value: '={{ $env.SLACK_CHANNEL }}', mode: 'id' },
      text: '=حدث جديد: {{ JSON.stringify($json) }}'
    })
  },
  {
    key: 'telegram',
    words: ['تيليجرام', 'تلجرام', 'telegram'],
    build: () => mkNode('رسالة تيليجرام', 'n8n-nodes-base.telegram', 1.2, [0, 0], {
      resource: 'message', operation: 'sendMessage',
      chatId: '={{ $env.TELEGRAM_CHAT_ID }}',
      text: '=تنبيه: {{ JSON.stringify($json) }}'
    })
  },
  {
    key: 'database',
    words: ['داتابيز', 'قاعده بيانات', 'postgres', 'mysql', 'داتا بيس', 'sql'],
    build: () => mkNode('حفظ في الداتابيز', 'n8n-nodes-base.postgres', 2.5, [0, 0], {
      operation: 'insert',
      schema: { __rl: true, value: 'public', mode: 'name' },
      table: { __rl: true, value: 'events', mode: 'name' },
      columns: { mappingMode: 'autoMapInputData', value: {} },
      options: {}
    })
  },
  {
    key: 'ai',
    words: ['ذكاء اصطناعي', 'ذكاء', 'ai', 'gpt', 'تحليل', 'لخص', 'summary', 'openai'],
    build: () => mkNode('تحليل بالذكاء الاصطناعي', '@n8n/n8n-nodes-langchain.openAi', 1.8, [0, 0], {
      resource: 'text', operation: 'message',
      modelId: { __rl: true, value: 'gpt-4o-mini', mode: 'list' },
      messages: { values: [{ content: '=لخص البيانات دي في سطرين:\n{{ JSON.stringify($json) }}', role: 'user' }] },
      options: {}
    })
  },
  {
    key: 'http',
    words: ['api', 'لينك', 'رابط', 'http', 'webhook اخر', 'نداء'],
    build: () => mkNode('طلب HTTP', 'n8n-nodes-base.httpRequest', 4.2, [0, 0], {
      method: 'POST',
      url: '={{ $env.TARGET_API_URL }}',
      sendBody: true,
      specifyBody: 'json',
      jsonBody: '={{ JSON.stringify($json) }}',
      options: {}
    })
  }
]

const TRIGGER_WORDS = {
  webhook: ['اوردر', 'طلب', 'رساله', 'رسالة', 'فورم', 'form', 'order', 'ويب هوك', 'webhook', 'دفع', 'payment', 'لما يجي', 'لما يوصل', 'عند استلام', 'عندما', 'when', 'ييجي'],
  schedule: ['كل يوم', 'كل ساعه', 'كل ساعة', 'كل اسبوع', 'كل اسبوعين', 'كل دقيقه', 'كل 15', 'كل ربع', 'مجدول', 'schedule', 'every day', 'every hour', 'every week', 'daily', 'cron', 'الساعه', 'صباحا', 'الصبح'],
  manual: ['يدوي', 'manual', 'تشغيل يدوي']
}

function detectTrigger (text) {
  if (has(text, TRIGGER_WORDS.schedule)) {
    let expression = '0 9 * * *'
    let label = 'كل يوم ٩ الصبح'
    if (has(text, ['كل ساعه', 'كل ساعة', 'every hour'])) { expression = '0 * * * *'; label = 'كل ساعة' }
    else if (has(text, ['كل اسبوع', 'every week'])) { expression = '0 9 * * 1'; label = 'كل أسبوع' }
    else if (has(text, ['كل 15', 'كل ربع'])) { expression = '*/15 * * * *'; label = 'كل ربع ساعة' }
    else if (has(text, ['كل دقيقه', 'كل دقيقة'])) { expression = '* * * * *'; label = 'كل دقيقة' }
    const hourMatch = text.match(/(?:الساعه|الساعة|at)\s*(\d{1,2})/)
    if (hourMatch && expression === '0 9 * * *') {
      const h = Math.min(23, Number(hourMatch[1]))
      expression = `0 ${h} * * *`
      label = `كل يوم الساعة ${h}`
    }
    return {
      node: mkNode(label, 'n8n-nodes-base.scheduleTrigger', 1.2, [0, 0], {
        rule: { interval: [{ field: 'cronExpression', expression }] }
      }),
      kind: 'schedule',
      summary: { ar: label, en: 'Scheduled: ' + expression }
    }
  }
  if (has(text, TRIGGER_WORDS.webhook) || has(text, TRIGGER_WORDS.manual) === false) {
    const path = has(text, ['دفع', 'payment'])
      ? 'payment-event'
      : has(text, ['رساله', 'رسالة', 'واتس'])
        ? 'inbound-message'
        : 'new-order'
    return {
      node: mkNode('استقبال الحدث', 'n8n-nodes-base.webhook', 2, [0, 0], {
        path, httpMethod: 'POST', responseMode: 'onReceived', options: {}
      }),
      kind: 'webhook',
      summary: { ar: 'ويب هوك يستقبل الحدث على /' + path, en: 'Webhook on /' + path }
    }
  }
  return {
    node: mkNode('تشغيل يدوي', 'n8n-nodes-base.manualTrigger', 1, [0, 0], {}),
    kind: 'manual',
    summary: { ar: 'تشغيل يدوي', en: 'Manual trigger' }
  }
}

function titleFor (text, nodes = []) {
  const trimmed = String(text || '').trim().replace(/\s+/g, ' ')
  if (trimmed.length > 3 && trimmed.length <= 60) return trimmed
  const labels = nodes
    .filter((nd) => nodeMeta(nd.type).kind !== 'trigger')
    .map((nd) => nodeMeta(nd.type).label.ar)
  if (labels.length) return 'وركفلو: ' + labels.slice(0, 2).join(' + ')
  return trimmed.length > 60 ? trimmed.slice(0, 57) + '…' : 'وركفلو جديد'
}

export function buildFromText (prompt, { existing = null, lang = 'ar' } = {}) {
  const text = normalize(prompt)
  if (!text.trim()) throw new Error('EMPTY_PROMPT')

  const isRefine = Boolean(existing)

  // Refine mode: keep the existing trigger, append the new actions
  const trigger = isRefine && existing.nodes && existing.nodes[0]
    ? existing.nodes[0]
    : detectTrigger(text).node
  const triggerInfo = isRefine
    ? { kind: 'existing', summary: { ar: trigger.name, en: trigger.name } }
    : detectTrigger(text)

  const chosen = []
  for (const action of ACTIONS) {
    if (has(text, action.words)) chosen.push(action)
  }
  if (!chosen.length) {
    // A bare trigger request still deserves something useful: acknowledge and log
    chosen.push(ACTIONS[2])
  }

  const wantsCondition = has(text, ['لو ', 'اذا ', 'إذا ', 'اكبر من', 'أكبر من', 'اقل من', 'أقل من', 'if '])
  const wantsWait = has(text, ['استني', 'استنى', 'بعد ساعه', 'بعد ساعة', 'wait', 'بعد يوم'])
  const wantsPrepare = chosen.length > 1

  const nodes = []
  if (isRefine) {
    nodes.push(...existing.nodes.map((nd) => ({ ...nd })))
  } else {
    nodes.push(trigger)
    if (wantsPrepare) {
      nodes.push(mkNode('تجهيز البيانات', 'n8n-nodes-base.set', 3.4, [0, 0], {
        mode: 'manual',
        assignments: { assignments: [{ id: uid(), name: 'received_at', value: '={{ $now.toISO() }}', type: 'string' }] },
        options: {}
      }))
    }
  }

  for (const action of chosen) {
    nodes.push(action.build())
    if (wantsCondition && action === chosen[0]) {
      nodes.push(mkNode('شرط', 'n8n-nodes-base.if', 2.2, [0, 0], {
        conditions: {
          options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' },
          conditions: [{ id: uid(), leftValue: '={{ $json.total || 0 }}', rightValue: 1000, operator: { type: 'number', operation: 'gte' } }],
          combinator: 'and'
        },
        options: {}
      }))
    }
    if (wantsWait && action === chosen[chosen.length - 1]) {
      nodes.push(mkNode('انتظار', 'n8n-nodes-base.wait', 1.1, [0, 0], { resume: 'timeInterval', amount: 1, unit: 'hours' }))
    }
  }

  // Lay the nodes out on a 4-column grid
  nodes.forEach((nd, i) => {
    nd.position = [260 + (i % 4) * 240, 220 + Math.floor(i / 4) * 200]
    nd.id = nd.id || uid()
  })

  const connections = {}
  for (let i = 0; i < nodes.length - 1; i++) {
    connections[nodes[i].name] = { main: [[{ node: nodes[i + 1].name, type: 'main', index: 0 }]] }
  }

  const warnings = []
  const credNodes = nodes.filter((nd) => nodeMeta(nd.type).creds)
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
  if (nodes.some((nd) => nd.type === 'n8n-nodes-base.webhook')) {
    const hook = nodes.find((nd) => nd.type === 'n8n-nodes-base.webhook')
    warnings.push({
      code: 'webhook',
      text: {
        ar: `رابط الويب هوك بعد التفعيل: /webhook/${hook.parameters.path} — قبل التفعيل: /webhook-test/${hook.parameters.path}`,
        en: `Webhook URL when active: /webhook/${hook.parameters.path} — test URL: /webhook-test/${hook.parameters.path}`
      }
    })
  }

  const workflow = {
    name: isRefine ? (existing.name || titleFor(prompt, nodes)) : titleFor(prompt, nodes),
    nodes,
    connections,
    settings: { executionOrder: 'v1', saveManualExecutions: true },
    staticData: null,
    meta: {
      nitroFlow: {
        engine: 'local',
        prompt,
        createdAt: new Date().toISOString(),
        version: 1
      }
    }
  }

  const steps = nodes.map((nd) => ({
    name: nd.name,
    type: nd.type,
    kind: nodeMeta(nd.type).kind,
    label: nodeMeta(nd.type).label[lang] || nodeMeta(nd.type).label.ar
  }))

  return { workflow, warnings, steps, trigger: triggerInfo, engine: 'local' }
}

export const EXAMPLES = {
  ar: [
    'لما يجي أوردر جديد من الموقع، ابعت رسالة واتساب للعميل وسجّل الأوردر في جوجل شيت',
    'كل يوم الساعة 9 ابعت تقرير المبيعات على الإيميل',
    'لما الدفع يفشل ابعت تنبيه على سلاك',
    'كل ربع ساعة اسحب البيانات من الـAPI وسجّلها في الشيت'
  ],
  en: [
    'When a new order arrives, send the customer a WhatsApp message and log it in Google Sheets',
    'Every day at 9 send the sales report by email',
    'When a payment fails, send a Slack alert',
    'Every 15 minutes pull data from the API and log it to the sheet'
  ]
}
