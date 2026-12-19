import { useState } from 'react'
import { BookOpenText, Send, ArrowUpRight, Database, FileCheck2, MessagesSquare, Link2 } from 'lucide-react'
import { api, useApp, type Entry } from './model'
import { PageHead } from './ui'
type Reply = { answer: string; mode: string; sources: { id: string; text: string }[] }
export function Copilot() {
  const { t, w, plant, site, lang, toast } = useApp()
  const [q, change] = useState(''),
    [answer, set] = useState<Reply | null>(null),
    [busy, wait] = useState(false)
  const topics = [
    t('আলগা সুতার জন্য কী করব?', 'How do I handle loose thread?', 'ढीला धागा कैसे जाँचें?'),
    t('কাপড়ে তেলের দাগ হলে কী করব?', 'How do I check oil stains?', 'तेल के दाग कैसे जाँचें?'),
    t('AQL অডিট কীভাবে শুরু করব?', 'How do I start an AQL audit?', 'AQL ऑडिट कैसे करें?'),
    t('CAPA কীভাবে লিখব?', 'How do I document CAPA?', 'CAPA कैसे लिखें?'),
  ]
  async function ask(question: string) {
    if (!question.trim() || busy) return
    change(question)
    wait(true)
    set(null)
    try {
      set(await api('ask?site=' + site, { lang, question }))
    } catch {
      toast(w('offline'))
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <PageHead title={w('copilot')} />
      <div className="form-layout">
        <section className="card pad stack">
          <h2>
            <MessagesSquare />
            {plant}
          </h2>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              ask(q)
            }}
          >
            <label>
              {t('আপনার প্রশ্ন', 'Your question', 'आपका प्रश्न')}
              <textarea
                rows={3}
                maxLength={600}
                value={q}
                disabled={busy}
                placeholder={topics[0]}
                onChange={(e) => {
                  change(e.target.value)
                  set(null)
                }}
              />
            </label>
            <button className="btn primary" disabled={busy || !q.trim()}>
              <Send size={17} />
              {busy ? w('busy') : t('জিজ্ঞাসা করুন', 'Ask assistant', 'पूछें')}
            </button>
          </form>
          {answer && (
            <div className="stack" aria-live="polite">
              {answer.mode === 'empty' ? (
                <p>
                  {t(
                    'মিল পাওয়া যায়নি। অন্য শব্দ ব্যবহার করুন অথবা সুপারভাইজারের সাহায্য নিন।',
                    'No matching evidence. Try a different term or ask your supervisor.',
                    'जानकारी नहीं मिली। दूसरे शब्द आज़माएँ या पर्यवेक्षक से पूछें।',
                  )}
                </p>
              ) : (
                <>
                  <h3>
                    {answer.mode === 'llm'
                      ? t('এআই খসড়া', 'AI draft', 'एआई मसौदा')
                      : answer.mode === 'fallback'
                        ? t(
                            'এলএলএম অনুপলব্ধ · উৎসের পাঠ্য',
                            'LLM unavailable · retrieved text',
                            'एलएलएम उपलब्ध नहीं · स्रोत का पाठ',
                          )
                        : t('উৎস থেকে প্রাপ্ত নির্দেশনা', 'Retrieved guidance', 'स्रोत से निर्देश')}
                  </h3>
                  <div className="notice" style={{ whiteSpace: 'pre-wrap' }}>
                    {answer.answer}
                  </div>
                  <h3>{t('তথ্যসূত্র', 'Sources', 'स्रोत')}</h3>
                  {answer.sources.map(({ id, text }) => (
                    <details key={id}>
                      <summary>
                        {id} · {id.startsWith('SOP-') ? plant : 'Ritanya QC'}
                      </summary>
                      <p>{text}</p>
                    </details>
                  ))}
                </>
              )}
            </div>
          )}
        </section>
        <section className="card pad stack">
          <h2>
            <BookOpenText />
            {t('নমুনা প্রশ্ন', 'Suggested questions', 'नमूना प्रश्न')}
          </h2>
          {topics.map((s) => (
            <button key={s} className="choice" disabled={busy} onClick={() => ask(s)}>
              <b>{s}</b>
              <ArrowUpRight size={17} />
            </button>
          ))}
          <small>
            {t(
              'নির্দেশনা যাচাই করে নিন। পণ্য ছাড়ের সিদ্ধান্ত অনুমোদিত পরিদর্শকের।',
              'Check the sources. Only an authorised inspector can release a product.',
              'स्रोत जाँचें। केवल अधिकृत निरीक्षक उत्पाद जारी कर सकता है।',
            )}
          </small>
        </section>
      </div>
    </>
  )
}
export function Connections() {
  const { t, state } = useApp()
  const { atlas, destinations, assistant } = state.integrations
  const enabled = t('কনফিগার করা হয়েছে', 'Configured', 'कॉन्फ़िगर किया गया')
  const off = t('সেট করা হয়নি', 'Not configured', 'सेट नहीं है')
  return (
    <section className="card pad stack">
      <h2>
        <Link2 />
        {t('ইন্টিগ্রেশন', 'Integrations', 'इंटीग्रेशन')}
      </h2>
      {Object.entries({
        'MongoDB Atlas': atlas.configured
          ? (atlas.online ? t('সংযুক্ত', 'Connected', 'जुड़ा') : t('অপেক্ষমাণ', 'Waiting', 'प्रतीक्षा')) +
            ' · ' +
            atlas.pending
          : off,
        'Spring Boot': assistant ? enabled : off,
        'GitHub Issues': destinations.github || off,
        'Jira Cloud': destinations.jira || off,
      }).map(([k, v]) => (
        <div className="between" key={k}>
          <strong>{k}</strong>
          <small>{v}</small>
        </div>
      ))}
    </section>
  )
}
export function Escalate({ r }: { r: Entry }) {
  const { t, state, site, refresh, toast } = useApp()
  const [busy, lock] = useState(false)
  if (state.user.role !== 'admin' || r.example || r.status === 'pass') return null
  const { links, destinations } = state.integrations
  async function send(provider: string, confirm: string) {
    if (
      !window.confirm(
        t(
          'শুধু আইডি, ফলাফল, লাইন, ধাপ ও ত্রুটির সংখ্যা পাঠিয়ে ইস্যু তৈরি করবেন?',
          'Create an issue using only the ID, result, line, stage and defect total?',
          'आईडी, नतीजा, लाइन, चरण और दोष संख्या के साथ टिकट बनाएँ?',
        ) +
          '\n' +
          confirm,
      )
    )
      return
    lock(true)
    try {
      await api('ticket?site=' + site, { id: r.id, provider, confirm })
    } catch {
      toast(t('ইস্যু যাচাই করুন', 'Check issue status', 'टिकट जाँचें'))
    } finally {
      await refresh()
      lock(false)
    }
  }
  return (
    <div className="actions">
      {Object.entries(destinations).map(([provider, name]) => {
        const href = links[r.id]?.[provider]
        const label = provider === 'github' ? 'GitHub' : 'Jira'
        if (href === 'pending')
          return (
            <small key={provider}>
              {label} · {t('যাচাই প্রয়োজন', 'Check delivery', 'पुष्टि आवश्यक')}
            </small>
          )
        if (href)
          return (
            <a className="link" key={provider} target="_blank" rel="noreferrer" href={href}>
              {label}
              <ArrowUpRight size={16} />
            </a>
          )
        if (!name || r.resolution) return null
        return (
          <button key={provider} className="btn" disabled={busy} onClick={() => send(provider, name)}>
            {label} · {t('ইস্যু তৈরি', 'Create issue', 'टिकट बनाएँ')}
          </button>
        )
      })}
    </div>
  )
}
