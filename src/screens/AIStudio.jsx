import React, { useState } from 'react'
import { useApp } from '../lib/store.jsx'
import { Icon } from '../components/icons.jsx'
import { navigate } from '../components/shell.jsx'
import { EmptyState, JsonBlock, CopyButton } from '../components/ui.jsx'
import { buildFromText, EXAMPLES } from '../ai/engine.js'
import { buildWithAI } from '../ai/llm.js'
import { nodeMeta, NODE_GLYPH } from '../ai/templates.js'

export default function AIStudio () {
  const { t, lang, settings, client, toast } = useApp()
  const [prompt, setPrompt] = useState('')
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showJson, setShowJson] = useState(false)
  const [refine, setRefine] = useState('')
  const [note, setNote] = useState(null)

  const aiOn = settings.ai.enabled && settings.ai.baseUrl && settings.ai.model

  const build = async () => {
    if (!prompt.trim()) {
      toast(t('ai_nothing'), 'error')
      return
    }
    setBusy(true)
    setNote(null)
    try {
      if (aiOn) {
        try {
          const res = await buildWithAI({ ai: settings.ai, prompt, lang })
          setResult(res)
        } catch (err) {
          const fallback = buildFromText(prompt, { lang })
          setResult(fallback)
          setNote({ kind: 'warn', text: (lang === 'ar' ? 'الذكاء الاصطناعي مش راضي يرد (' : 'AI call failed (') + err.message + (lang === 'ar' ? ') — بنيت الوركفلو بالمحرك المحلي.' : ') — built with the local engine.') })
        }
      } else {
        setResult(buildFromText(prompt, { lang }))
      }
    } catch (err) {
      toast(String(err.message), 'error')
    } finally {
      setBusy(false)
    }
  }

  const applyRefine = async () => {
    if (!result || !refine.trim()) return
    setBusy(true)
    try {
      if (aiOn) {
        try {
          const res = await buildWithAI({ ai: settings.ai, prompt: refine, existing: result.workflow, lang })
          setResult(res)
          setRefine('')
          return
        } catch { /* fall through to local */ }
      }
      const res = buildFromText(refine, { existing: result.workflow, lang })
      setResult(res)
      setRefine('')
    } finally {
      setBusy(false)
    }
  }

  const save = async (activate) => {
    if (!result) return
    setSaving(true)
    try {
      const created = await client.workflows.create({
        name: result.workflow.name,
        nodes: result.workflow.nodes,
        connections: result.workflow.connections,
        settings: result.workflow.settings,
        staticData: null
      })
      if (activate) {
        try { await client.setActive(created.id, true) } catch { /* some instances need publish review */ }
      }
      toast(t('ai_saved'), 'success')
      navigate('/workflows/' + created.id)
    } catch (err) {
      toast(String(err.message), 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h2>{t('ai_title')}</h2>
          <p>{t('ai_sub')}</p>
        </div>
        <div className="actions">
          <span className={'pill ' + (aiOn ? 'ok' : 'idle')}>
            <span className="dot" />
            {aiOn ? `${t('ai_engine_ai')} · ${settings.ai.model}` : t('ai_engine_local')}
          </span>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: result ? '1fr 1.15fr' : '1fr', alignItems: 'start' }}>
        <div className="card">
          <div className="card-head">
            <Icon name="spark" size={15} style={{ color: 'var(--violet)' }} />
            <h3>{t('ai_build')}</h3>
          </div>
          <div className="card-body stack">
            <textarea
              className="textarea"
              style={{ minHeight: 130, fontSize: 14, lineHeight: 1.8 }}
              placeholder={t('ai_placeholder')}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') build() }}
            />
            <div className="row wrap">
              <button className="btn btn-primary" onClick={build} disabled={busy} style={{ height: 38 }}>
                {busy ? <><span className="spinner" />{t('ai_building')}</> : <><Icon name="bolt" />{t('ai_build')}</>}
              </button>
              {result ? <button className="btn" onClick={() => { setResult(null); setShowJson(false) }}><Icon name="x" />{t('cancel')}</button> : null}
            </div>
            <div className="stack-sm">
              <div className="hint">{t('ai_examples')}</div>
              <div className="chips">
                {(EXAMPLES[lang] || EXAMPLES.ar).map((ex) => (
                  <button key={ex} className="chip" onClick={() => setPrompt(ex)} style={{ height: 'auto', padding: '6px 10px', fontSize: 11.5, textAlign: 'start', lineHeight: 1.5 }}>
                    {ex.length > 62 ? ex.slice(0, 62) + '…' : ex}
                  </button>
                ))}
              </div>
            </div>
            {!aiOn ? <div className="hint" style={{ borderTop: '1px solid var(--line)', paddingTop: 10 }}>{t('ai_local_note')}</div> : null}
          </div>
        </div>

        {result ? (
          <div className="stack">
            {note ? <div className={note.kind === 'warn' ? 'form-error' : 'form-ok'} style={{ borderColor: 'rgba(251,191,36,.35)', background: 'rgba(251,191,36,.08)', color: '#fde68a' }}>{note.text}</div> : null}

            <div className="card">
              <div className="card-head">
                <Icon name="flow" size={15} style={{ color: 'var(--text-3)' }} />
                <h3>{t('ai_plan')}</h3>
                <span className="pill idle" style={{ marginInlineStart: 'auto', height: 22, fontSize: 10.5 }}>
                  {result.engine === 'ai' ? (result.model || 'AI') : t('ai_engine_local')}
                </span>
              </div>
              <div className="card-body">
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 16, marginBottom: 12 }}>{result.workflow.name}</div>
                <div className="flow">
                  {result.workflow.nodes.map((node) => {
                    const meta = nodeMeta(node.type)
                    return (
                      <div className="flow-step" key={node.id}>
                        <div className="rail">
                          <span className="dot" style={{ color: meta.color, borderColor: meta.color + '55', background: meta.color + '14' }}>
                            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={NODE_GLYPH[meta.glyph] || NODE_GLYPH.box} /></svg>
                          </span>
                          <span className="line" />
                        </div>
                        <div className="body">
                          <div className="n">{node.name}</div>
                          <div className="t">{node.type.replace('n8n-nodes-base.', '')}</div>
                        </div>
                      </div>
                    )
                  })}
                </div>

                {result.warnings && result.warnings.length ? (
                  <div className="stack-sm" style={{ marginTop: 14 }}>
                    <div className="hint" style={{ color: 'var(--warn)' }}>{t('ai_warnings')}</div>
                    {result.warnings.map((w, i) => (
                      <div key={i} className="hint" style={{ background: 'rgba(251,191,36,.07)', border: '1px solid rgba(251,191,36,.2)', borderRadius: 8, padding: '8px 10px' }}>
                        {w.text[lang] || w.text.ar}
                      </div>
                    ))}
                  </div>
                ) : null}

                <div className="row" style={{ marginTop: 16, flexWrap: 'wrap' }}>
                  <button className="btn btn-primary" onClick={() => save(false)} disabled={saving}>
                    {saving ? <span className="spinner" /> : <Icon name="download" />}{t('ai_save')}
                  </button>
                  <button className="btn" onClick={() => save(true)} disabled={saving}><Icon name="bolt" />{t('ai_save_activate')}</button>
                  <button className="btn btn-ghost" onClick={() => setShowJson(!showJson)}><Icon name="code" />JSON</button>
                  <CopyButton text={JSON.stringify(result.workflow, null, 2)} label={false} className="btn btn-ghost btn-icon" />
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-head"><Icon name="sliders" size={15} style={{ color: 'var(--text-3)' }} /><h3>{t('ai_refine')}</h3></div>
              <div className="card-body">
                <div className="row">
                  <input
                    className="input"
                    placeholder={lang === 'ar' ? 'مثال: زود خطوة إرسال إيميل، وغيّر الميعاد لـ 7 الصبح' : 'e.g. add an email step and move it to 7am'}
                    value={refine}
                    onChange={(e) => setRefine(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') applyRefine() }}
                  />
                  <button className="btn" onClick={applyRefine} disabled={busy || !refine.trim()}>{t('ai_refine_btn')}</button>
                </div>
              </div>
            </div>

            {showJson ? (
              <div className="card">
                <div className="card-head"><h3>workflow.json</h3><div className="actions"><CopyButton text={JSON.stringify(result.workflow, null, 2)} /></div></div>
                <div className="card-body"><JsonBlock value={result.workflow} maxHeight={360} /></div>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="card" style={{ marginTop: 0 }}>
            <EmptyState
              icon="spark"
              title={t('ai_preview')}
              text={lang === 'ar' ? 'لسه مفيش وركفلو مبني. اكتب جملة واحدة فوق واضغط «ابني الوركفلو» — هتشوف الخطة والعقد والوصلات هنا قبل أي حفظ.' : 'Nothing built yet. Describe it in one line above and press Build — the plan, nodes and connections show up here before anything is saved.'}
            />
          </div>
        )}
      </div>
    </>
  )
}
