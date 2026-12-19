import { useState } from 'react'
import { FileKey2, ShieldCheck, Globe2, RotateCw, FolderOpen } from 'lucide-react'
import { locale, languages, type Lang } from './model'
import './desktop.css'

type Entitlement = { holder: string; until: number; id: string; registered: boolean }
declare global {
  interface Window {
    ritanyaDesktop?: {
      prefs: Record<string, string>
      locked: boolean
      reason?: 'missing' | 'invalid' | 'accounts'
      selectLicense: () => Promise<Entitlement | { invalid: true } | null>
      activate: (fields?: { name: string; password: string }) => Promise<boolean>
      savePreference: (key: string, value: string) => void
      restart: () => void
    }
  }
}
export function DesktopLanguage({ lang, set }: { lang: Lang; set: (next: Lang) => void }) {
  const { w } = locale(lang)
  return (
    <label className="desktop-language">
      <Globe2 size={17} />
      <select value={lang} aria-label={w('lang')} onChange={(e) => set(e.target.value as Lang)}>
        {Object.entries(languages).map(([key, name]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </select>
    </label>
  )
}
export function LicenseForm({ lang, renew = false }: { lang: Lang; renew?: boolean }) {
  const api = window.ritanyaDesktop!
  const { t, date } = locale(lang)
  const [selected, show] = useState<Entitlement>()
  const [busy, wait] = useState(false)
  const [message, error] = useState('')
  const [complete, done] = useState(false)
  const [name, user] = useState('')
  const [pw, password] = useState('')
  const [repeat, confirm] = useState('')
  const invalid = t(
    'লাইসেন্সটি অবৈধ বা মেয়াদোত্তীর্ণ।',
    'The license is invalid or expired.',
    'लाइसेंस अमान्य है या समाप्त हो गया है।',
  )
  async function choose() {
    wait(true)
    error('')
    show(undefined)
    user('')
    password('')
    confirm('')
    try {
      const result = await api.selectLicense()
      if (result && 'invalid' in result) error(invalid)
      else if (result) show(result)
    } catch {
      error(invalid)
    } finally {
      wait(false)
    }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy || !selected) return
    if (!selected.registered && (pw !== repeat || !pw.trim())) {
      error(t('পাসওয়ার্ড দুটি মিলিয়ে নিন।', 'Enter matching passwords.', 'दोनों पासवर्ड मिलाएँ।'))
      return
    }
    wait(true)
    error('')
    try {
      if (!(await api.activate(selected.registered ? undefined : { name, password: pw }))) throw Error()
      password('')
      confirm('')
      done(true)
    } catch {
      error(
        t(
          'লাইসেন্স ও সংরক্ষণের অনুমতি যাচাই করুন।',
          'Check the license, account name and storage permissions.',
          'लाइसेंस, खाता और स्टोरेज अनुमति जाँचें।',
        ),
      )
    } finally {
      wait(false)
    }
  }
  if (complete)
    return (
      <div className="stack" role="status">
        <div className="notice">
          {t(
            'লাইসেন্স সংরক্ষিত হয়েছে। সাইন ইন করতে অ্যাপ আবার খুলুন।',
            'License saved. Restart to sign in.',
            'लाइसेंस सहेजा गया। साइन इन के लिए फिर से शुरू करें।',
          )}
        </div>
        <button type="button" className="btn primary" onClick={() => api.restart()}>
          <RotateCw size={17} />
          {t('আবার চালু করুন', 'Restart application', 'फिर से शुरू करें')}
        </button>
      </div>
    )
  return (
    <form className="stack desktop-license" onSubmit={submit}>
      <button
        type="button"
        className={'btn ' + (!selected && !renew ? 'primary' : '')}
        disabled={busy}
        onClick={choose}
      >
        <FolderOpen size={18} />
        {renew
          ? t('লাইসেন্স নবায়ন', 'Renew license', 'लाइसेंस नवीनीकृत करें')
          : t('লাইসেন্স ফাইল বাছুন (.lic)', 'Choose license file (.lic)', 'लाइसेंस फ़ाइल चुनें (.lic)')}
      </button>
      {selected && (
        <>
          <div className="notice">
            <strong>
              <ShieldCheck size={16} /> {selected.holder}
            </strong>
            <br />
            {selected.id} · {t('মেয়াদ', 'Expires', 'समाप्ति')} {date(selected.until)}
          </div>
          {!selected.registered ? (
            <>
              <h3>{t('স্থানীয় অ্যাডমিন তৈরি করুন', 'Create a local administrator', 'स्थानीय एडमिन बनाएँ')}</h3>
              <label>
                {t('ব্যবহারকারীর নাম', 'Username', 'उपयोगकर्ता नाम')}
                <input
                  required
                  autoComplete="username"
                  value={name}
                  maxLength={60}
                  pattern="[A-Za-z0-9][A-Za-z0-9._\\-]{0,59}"
                  placeholder="admin"
                  onChange={(e) => user(e.target.value)}
                />
                <small>
                  {t(
                    'ইংরেজি অক্ষর বা সংখ্যা দিয়ে শুরু করুন।',
                    'Begin with a letter A–Z or a digit. Use letters, digits, dots, dashes or underscores.',
                    'अंग्रेज़ी अक्षर या अंक से शुरू करें।',
                  )}
                </small>
              </label>
              <label>
                {t('পাসওয়ার্ড (অন্তত ১৪ অক্ষর)', 'Password (14 or more characters)', 'पासवर्ड (कम से कम 14 अक्षर)')}
                <input
                  type="password"
                  autoComplete="new-password"
                  value={pw}
                  minLength={14}
                  maxLength={300}
                  required
                  onChange={(e) => password(e.target.value)}
                />
              </label>
              <label>
                {t('পাসওয়ার্ড আবার লিখুন', 'Confirm password', 'पासवर्ड दोहराएँ')}
                <input
                  type="password"
                  autoComplete="new-password"
                  value={repeat}
                  minLength={14}
                  maxLength={300}
                  required
                  onChange={(e) => confirm(e.target.value)}
                />
              </label>
            </>
          ) : (
            <p>
              {t(
                'বর্তমান অ্যাকাউন্ট ও রেকর্ড রাখা হবে।',
                'Existing accounts and records will be kept.',
                'मौजूदा खाते और रिकॉर्ड सुरक्षित रहेंगे।',
              )}
            </p>
          )}
          <button className="btn primary" disabled={busy}>
            <FileKey2 size={17} />
            {t('লাইসেন্স চালু করুন', 'Activate license', 'लाइसेंस सक्रिय करें')}
          </button>
        </>
      )}
      {message && (
        <div role="alert" className="notice warning">
          {message}
        </div>
      )}
    </form>
  )
}
export function Activation({
  lang,
  set,
  expired,
}: {
  lang: Lang
  set: (next: Lang) => void
  expired: boolean
}) {
  const { t } = locale(lang)
  return (
    <div className="activation">
      <div className="activation-photo">
        <img src="/ritanya-ai-dark.svg" alt="Ritanya AI" />
        <b>Garment QC</b>
        <span>Ritanya AI Innovation Pvt Ltd</span>
      </div>
      <section>
        <div className="stack">
          <div className="between">
            <span className="edition">
              <ShieldCheck size={18} /> Enterprise
            </span>
            <DesktopLanguage lang={lang} set={set} />
          </div>
          <h1>{t('লাইসেন্স সক্রিয় করুন', 'Activate Ritanya QC', 'लाइसेंस सक्रिय करें')}</h1>
          <p>
            {t(
              'রিতান্যা থেকে পাওয়া স্বাক্ষরিত লাইসেন্স ফাইলটি বেছে নিন। ইন্টারনেট ছাড়াই যাচাই হবে।',
              'Select the signed license file supplied by Ritanya. Verification works offline.',
              'रितन्या की हस्ताक्षरित लाइसेंस फ़ाइल चुनें। सत्यापन ऑफ़लाइन होता है।',
            )}
          </p>
          {(expired || window.ritanyaDesktop?.reason === 'invalid') && (
            <div className="notice warning">
              {t(
                'লাইসেন্সটি অবৈধ বা মেয়াদোত্তীর্ণ। নবায়ন করুন।',
                'License invalid or expired. Choose a replacement.',
                'लाइसेंस अमान्य है या समाप्त हो गया है। नया लाइसेंस चुनें।',
              )}
            </div>
          )}
          <LicenseForm lang={lang} />
        </div>
      </section>
    </div>
  )
}
