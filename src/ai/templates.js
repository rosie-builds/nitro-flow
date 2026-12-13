// Node catalog used by the workflow builder and the visual plan view.

export const NODE_META = {
  'n8n-nodes-base.webhook': { label: { ar: 'ويب هوك', en: 'Webhook' }, glyph: 'webhook', color: '#22D3EE', kind: 'trigger' },
  'n8n-nodes-base.scheduleTrigger': { label: { ar: 'مُشغّل مجدول', en: 'Schedule' }, glyph: 'clock', color: '#A78BFA', kind: 'trigger' },
  'n8n-nodes-base.manualTrigger': { label: { ar: 'تشغيل يدوي', en: 'Manual trigger' }, glyph: 'play', color: '#94A3B8', kind: 'trigger' },
  'n8n-nodes-base.whatsApp': { label: { ar: 'واتساب', en: 'WhatsApp' }, glyph: 'chat', color: '#34D399', kind: 'action', creds: 'WhatsApp Business Cloud' },
  'n8n-nodes-base.gmail': { label: { ar: 'جيميل', en: 'Gmail' }, glyph: 'mail', color: '#F87171', kind: 'action', creds: 'Gmail OAuth2' },
  'n8n-nodes-base.emailSend': { label: { ar: 'بريد SMTP', en: 'SMTP email' }, glyph: 'mail', color: '#FCA5A5', kind: 'action', creds: 'SMTP' },
  'n8n-nodes-base.googleSheets': { label: { ar: 'جوجل شيت', en: 'Google Sheets' }, glyph: 'grid', color: '#4ADE80', kind: 'action', creds: 'Google Sheets OAuth2' },
  'n8n-nodes-base.slack': { label: { ar: 'سلاك', en: 'Slack' }, glyph: 'hash', color: '#FBBF24', kind: 'action', creds: 'Slack API' },
  'n8n-nodes-base.telegram': { label: { ar: 'تيليجرام', en: 'Telegram' }, glyph: 'send', color: '#38BDF8', kind: 'action', creds: 'Telegram Bot' },
  'n8n-nodes-base.postgres': { label: { ar: 'Postgres', en: 'Postgres' }, glyph: 'database', color: '#60A5FA', kind: 'action', creds: 'Postgres' },
  'n8n-nodes-base.httpRequest': { label: { ar: 'طلب HTTP', en: 'HTTP request' }, glyph: 'globe', color: '#818CF8', kind: 'action' },
  'n8n-nodes-base.if': { label: { ar: 'شرط', en: 'IF' }, glyph: 'branch', color: '#F59E0B', kind: 'logic' },
  'n8n-nodes-base.set': { label: { ar: 'تجهيز بيانات', en: 'Set fields' }, glyph: 'sliders', color: '#64748B', kind: 'logic' },
  'n8n-nodes-base.code': { label: { ar: 'كود', en: 'Code' }, glyph: 'code', color: '#94A3B8', kind: 'logic' },
  'n8n-nodes-base.wait': { label: { ar: 'انتظار', en: 'Wait' }, glyph: 'clock', color: '#A3A3A3', kind: 'logic' },
  '@n8n/n8n-nodes-langchain.openAi': { label: { ar: 'ذكاء اصطناعي', en: 'OpenAI' }, glyph: 'spark', color: '#C084FC', kind: 'action', creds: 'OpenAI' },
  'n8n-nodes-base.splitInBatches': { label: { ar: 'دفعات', en: 'Batch' }, glyph: 'layers', color: '#7DD3FC', kind: 'logic' }
}

export function nodeMeta (type) {
  return NODE_META[type] || { label: { ar: 'عقدة', en: 'Node' }, glyph: 'box', color: '#94A3B8', kind: 'action' }
}

export const NODE_GLYPH = {
  webhook: 'M4 12h4l2-6 3 12 2-6h5',
  clock: 'M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z',
  play: 'M8 5l11 7-11 7z',
  chat: 'M21 12a8 8 0 01-8 8H7l-4 3v-5a8 8 0 018-11 8 8 0 0110 5z',
  mail: 'M3 7l9 6 9-6M4 5h16v14H4z',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  hash: 'M9 4L7 20M17 4l-2 16M4 9h16M3 15h16',
  send: 'M22 3L2 11l7 3 3 7 10-18z',
  database: 'M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6',
  globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c2.5 2.4 4 5.6 4 9s-1.5 6.6-4 9c-2.5-2.4-4-5.6-4-9s1.5-6.6 4-9z',
  branch: 'M6 4v7a4 4 0 004 4h8M18 11l4 4-4 4',
  sliders: 'M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6',
  code: 'M9 8l-4 4 4 4M15 8l4 4-4 4',
  spark: 'M12 3l1.9 5.6L19 10l-5.1 1.4L12 17l-1.9-5.6L5 10l5.1-1.4z',
  layers: 'M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5',
  box: 'M4 7l8-4 8 4v10l-8 4-8-4z'
}
