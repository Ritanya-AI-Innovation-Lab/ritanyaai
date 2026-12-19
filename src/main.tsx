import { useState, useEffect, useMemo, useRef, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  LayoutDashboard,
  ScanLine,
  ClipboardCheck,
  FileCheck2,
  FileBarChart2,
  Settings2,
  AlertTriangle,
  Camera,
  ClipboardList,
  Check,
  ChevronDown,
  ChevronRight,
  Factory,
  PanelLeft,
  Globe2,
  Bell,
  ShieldCheck,
  ArrowRight,
  Video,
  LogOut,
  History,
  MessagesSquare,
  Calculator,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react'
import '@fontsource-variable/inter'
import '@fontsource-variable/noto-sans-bengali'
import '@fontsource-variable/noto-sans-devanagari'
import './style.css'
import { Copilot, Connections } from './copilot'
import {
  AppContext,
  useApp,
  locale,
  languages,
  api,
  examples,
  titleId,
  type Page,
  type State,
  type Lang,
  type Modal,
  type InspectionDraft,
} from './model'
import { Dialog, Empty, PageHead, Badge } from './ui'
import { Dashboard, Report, History as List } from './dashboard'
import { Inspection, Details, Trial } from './inspection'
import { FactoryTools } from './factory'
import './brand.css'
import { Activation, DesktopLanguage, LicenseForm } from './desktop'
const pages = {
  tools: Calculator,
  copilot: MessagesSquare,
  home: LayoutDashboard,
  vision: ScanLine,
  history: ClipboardList,
  issues: AlertTriangle,
  manual: ClipboardCheck,
  audit: FileCheck2,
  report: FileBarChart2,
  devices: Camera,
  log: History,
  settings: Settings2,
}
const desktop = window.ritanyaDesktop
const saved = (k: string, fallback: string) =>
  desktop?.prefs[k] || localStorage.getItem('rqc-' + k) || fallback
const persist = (k: string, v: string) => {
  localStorage.setItem('rqc-' + k, v)
  desktop?.savePreference(k, v)
}
const company = 'Ritanya AI Innovation Pvt Ltd'
function Brand() {
  return (
    <div className="brand" title="Ritanya AI · Garment QC">
      <img src="/mark.svg" alt="" width="43" height="43" />
      <span>
        Ritanya <b>AI</b>
        <small>Garment QC</small>
      </span>
    </div>
  )
}
type Theme = 'light' | 'dark' | 'system'
function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    const value = saved('theme', 'system')
    return value === 'dark' || value === 'light' ? value : 'system'
  })
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  const dark = theme === 'system' ? systemDark : theme === 'dark'
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b1420' : '#087f73')
  }, [dark])
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const change = () => setSystemDark(mq.matches)
    mq.addEventListener('change', change)
    return () => mq.removeEventListener('change', change)
  }, [])
  return {
    theme,
    dark,
    chooseTheme: (next: Theme) => {
      persist('theme', next)
      setTheme(next)
    },
  }
}
function Appearance({ theme, chooseTheme }: ReturnType<typeof useTheme>) {
  const { t } = useApp()
  const options = [
    ['system', Monitor, t('সিস্টেম', 'System', 'सिस्टम')],
    ['light', Sun, t('লাইট', 'Light', 'लाइट')],
    ['dark', Moon, t('ডার্ক', 'Dark', 'डार्क')],
  ] as const
  return (
    <div className="appearance" role="group" aria-label={t('থিম', 'Theme', 'थीम')}>
      {options.map(([value, Icon, label]) => (
        <button key={value} aria-pressed={theme === value} onClick={() => chooseTheme(value)}>
          <Icon size={17} />
          {label}
        </button>
      ))}
    </div>
  )
}
function Languages() {
  const { lang, setLang } = useApp()
  return (
    <div className="choices">
      {Object.entries(languages).map(([code, name]) => (
        <button
          className={'choice ' + (lang === code ? 'chosen' : '')}
          key={code}
          onClick={() => setLang(code as Lang)}
        >
          <Globe2 size={18} />
          <b>{name}</b>
          {lang === code && <Check size={18} />}
        </button>
      ))}
    </div>
  )
}
function License() {
  const { t, state, date, lang } = useApp()
  return (
    <div className="stack">
      <h2>
        <ShieldCheck />
        Ritanya QC Enterprise
      </h2>
      <span>{company}</span>
      {state.license ? (
        <>
          <p>
            {state.license.holder} · {state.license.id}
          </p>
          <p>
            {t('মেয়াদ শেষ', 'Expires', 'समाप्ति')} · {date(state.license.until)}
          </p>
          {desktop && state.user.role === 'admin' && <LicenseForm lang={lang} renew />}
        </>
      ) : (
        <div className="notice">
          {t(
            'মূল্যায়ন সংস্করণ। বাণিজ্যিক ব্যবহারের জন্য রিতান্যার স্বাক্ষরিত লাইসেন্স প্রয়োজন।',
            'Evaluation edition. Commercial deployment requires a signed Ritanya license.',
            'मूल्यांकन संस्करण। व्यावसायिक उपयोग के लिए हस्ताक्षरित Ritanya लाइसेंस आवश्यक है।',
          )}
        </div>
      )}
      <small>
        {t(
          'Cognex হার্ডওয়্যার ও সফটওয়্যারের লাইসেন্স আলাদা।',
          'Cognex hardware and software licenses are separate.',
          'Cognex हार्डवेयर और सॉफ़्टवेयर लाइसेंस अलग हैं।',
        )}
      </small>
    </div>
  )
}
function Mode() {
  const { w, t, samples, setSamples } = useApp()
  return (
    <div className="stack">
      <p>{w('demoInfo')}</p>
      <button className="btn primary" onClick={() => setSamples(!samples)}>
        {samples
          ? t('শুধু নিজের রেকর্ড দেখুন', 'Show saved records only', 'केवल अपने रिकॉर्ड देखें')
          : t('ডেমো ডেটা দেখুন', 'Include demo data', 'डेमो डेटा दिखाएँ')}
      </button>
    </div>
  )
}
function More({ page, appearance }: { page: Page; appearance: ReturnType<typeof useTheme> }) {
  const { w, t, state, plant, site, show, date, time } = useApp()
  const c = state.camera
  return (
    <>
      <PageHead title={w(page)} />
      {page === 'log' ? (
        <section className="card pad">
          {state.log.length ? (
            state.log.map(({ ts, actor, action, id, digest }) => (
              <div className="listrow" key={digest}>
                <span>
                  {date(ts)} · {time(ts)}
                </span>
                <strong>{actor}</strong>
                <span>
                  {action === 'create'
                    ? w('new')
                    : action !== 'resolve'
                      ? action
                      : t('সমাধান', 'Resolved', 'समाधान')}{' '}
                  · QC-{id.slice(0, 7).toUpperCase()}
                </span>
                <code title={digest}>{digest.slice(0, 12)}…</code>
              </div>
            ))
          ) : (
            <Empty />
          )}
        </section>
      ) : (
        <div className="form-layout">
          {page === 'settings' ? (
            <>
              <section className="card pad stack">
                <h2>
                  <Sun />
                  {t('থিম', 'Theme', 'थीम')}
                </h2>
                <Appearance {...appearance} />
                <h2>
                  <Globe2 />
                  {w('lang')}
                </h2>
                <Languages />
                {state.demo && (
                  <>
                    <h2>{w('demo')}</h2>
                    <Mode />
                  </>
                )}
              </section>
              <div className="stack">
                <section className="card pad">
                  <License />
                </section>
                <Connections />
              </div>
            </>
          ) : (
            <>
              <section className="card pad stack">
                <div className="between">
                  <h2>
                    <Video />
                    Cognex In-Sight
                  </h2>
                  <span className={'badge ' + (c?.connected ? 'pass' : 'review')}>
                    {c?.connected
                      ? t('সংযুক্ত', 'Connected', 'जुड़ा है')
                      : c
                        ? t('সংযোগ বিচ্ছিন্ন', 'Disconnected', 'डिस्कनेक्ट')
                        : t('কনফিগার করা হয়নি', 'Unconfigured', 'कॉन्फ़िगर नहीं है')}
                  </span>
                </div>
                <div className="notice">
                  {t(
                    'In-Sight এর ফলাফল TCP/IP দিয়ে গ্রহণ করুন। ক্যামেরায় আগে থেকেই পরীক্ষার জব ও মেসেজ ফরম্যাট সেট করতে হবে।',
                    'Receive In-Sight results over TCP/IP. Configure the inspection job and output format on the camera first.',
                    'TCP/IP से In-Sight परिणाम लें। कैमरे पर पहले जॉब और आउटपुट प्रारूप सेट करें।',
                  )}
                </div>
                {c && (
                  <>
                    <span>
                      {t('গৃহীত / বাতিল', 'Received / rejected', 'प्राप्त / अस्वीकृत')} · {c.received} /{' '}
                      {c.rejected}
                    </span>
                    <span>{c.last ? date(c.last) + ' ' + time(c.last) : '—'}</span>
                  </>
                )}
                <h3>{t('মেসেজের উদাহরণ', 'Example result', 'उदाहरण संदेश')} · CRLF</h3>
                <code>RQC1|SN00452|PO-9012|03|inline|FAIL|stitch|DS-01</code>
                <p>
                  {t(
                    'সার্ভারে RQC_CAMERA_HOST, RQC_CAMERA_PORT ও RQC_CAMERA_SITE সেট করুন।',
                    'Set RQC_CAMERA_HOST, RQC_CAMERA_PORT and RQC_CAMERA_SITE on the server.',
                    'सर्वर पर RQC_CAMERA_HOST, RQC_CAMERA_PORT और RQC_CAMERA_SITE सेट करें।',
                  )}
                </p>
                <a
                  className="link"
                  href="https://support.cognex.com/en/help-articles/in-sight-2d-test-tcp-ip-communication-with-in-sight-vision-suite-on-spreadsheet"
                  target="_blank"
                  rel="noreferrer"
                >
                  Cognex · In-Sight Vision Suite <ArrowRight size={16} />
                </a>
              </section>
              <section className="card pad stack">
                <img className="plant" src={'/' + site + '.webp'} />
                <h2>
                  <Factory />
                  {plant}
                </h2>
                <button className="btn" onClick={() => show('factory')}>
                  {t('কারখানা নির্বাচন', 'Switch factory', 'फ़ैक्टरी चुनें')}
                  <ChevronDown size={15} />
                </button>
              </section>
            </>
          )}
        </div>
      )}
    </>
  )
}
function Login({ lang, reload, set }: { lang: Lang; reload: () => void; set: (next: Lang) => void }) {
  const { t } = locale(lang)
  const [user, setUser] = useState(''),
    [pass, setPass] = useState(''),
    [err, setError] = useState(false)
  return (
    <div className="splash desktop-login">
      <form
        className="card pad stack"
        onSubmit={async (e) => {
          e.preventDefault()
          try {
            await api('login', { name: user, password: pass })
            reload()
          } catch {
            setError(true)
          }
        }}
      >
        <DesktopLanguage lang={lang} set={set} />
        <Brand />
        <label>
          {t('ব্যবহারকারীর নাম', 'Username', 'उपयोगकर्ता')}
          <input autoComplete="username" required value={user} onChange={(e) => setUser(e.target.value)} />
        </label>
        <label>
          {t('পাসওয়ার্ড', 'Password', 'पासवर्ड')}
          <input
            autoComplete="current-password"
            required
            type="password"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
          />
        </label>
        {err && <span>{t('সাইন ইন করা যায়নি', 'Sign in failed', 'साइन इन विफल')}</span>}
        <button className="btn primary">{t('সাইন ইন', 'Sign in', 'साइन इन')}</button>
      </form>
    </div>
  )
}
const pageFromHash = () =>
  Object.hasOwn(pages, location.hash.slice(1)) ? (location.hash.slice(1) as Page) : 'home'
function App() {
  const appearance = useTheme()
  const [lang, language] = useState<Lang>(() =>
    Object.hasOwn(languages, saved('lang', '')) ? (saved('lang', 'bn') as Lang) : 'bn',
  )
  const [site, factory] = useState(saved('site', 'dhaka') === 'la' ? 'la' : 'dhaka')
  const [state, update] = useState<State | null>(null)
  const [page, navigate] = useState<Page>(pageFromHash)
  const [draft, setDraft] = useState<InspectionDraft>()
  useEffect(() => {
    setDraft(undefined)
  }, [page, site])
  const [modal, show] = useState<Modal>(null)
  const [collapsed, collapse] = useState(false),
    [mobile, drawer] = useState(false)
  const [error, fail] = useState(''),
    [msg, notify] = useState('')
  const [demo, setDemo] = useState(saved('samples', '1') === '1')
  const request = useRef(0)
  const locals = locale(lang),
    { t, w } = locals
  const generated = useMemo(() => examples(site), [site, Math.floor(Date.now() / 60000)])
  const samples = !!state?.demo && demo
  const rows = useMemo(
    () =>
      [...(state?.records || []), ...(samples ? generated : [])].sort(
        (a, b) => Number(!!a.example) - Number(!!b.example) || b.ts - a.ts,
      ),
    [state, generated, samples],
  )
  const alerts = rows.filter((r) => r.status !== 'pass' && !r.resolution)
  const go = (p: Page) => {
    location.hash = p
    navigate(p)
    show(null)
    drawer(false)
    window.scrollTo(0, 0)
  }
  const toast = (s: string) => {
    notify(s)
    window.setTimeout(() => notify((prev) => (prev === s ? '' : prev)), 4000)
  }
  const setLang = (val: Lang) => {
    language(val)
    persist('lang', val)
    show(null)
  }
  const setSamples = (val: boolean) => {
    setDemo(val)
    persist('samples', val ? '1' : '0')
    show(null)
  }
  async function refresh() {
    const n = ++request.current
    try {
      const data = await api('state?site=' + site)
      if (n === request.current) {
        update(data)
        fail('')
      }
    } catch (e) {
      if (n === request.current) {
        const code = (e as Error).message
        fail(code)
        if (code === '401' || code === '402') {
          update(null)
          show(null)
        }
      }
    }
  }
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  useEffect(() => {
    if (desktop?.locked) return
    refresh()
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') refresh()
    }, 10000)
    return () => clearInterval(interval)
  }, [site])
  useEffect(() => {
    const change = () => {
      navigate(pageFromHash())
      show(null)
      drawer(false)
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  async function save(r: object) {
    try {
      await api('records?site=' + site, r)
      setSamples(false)
      await refresh()
      go('history')
      toast(w('saved'))
    } catch {
      toast(w('invalid'))
    }
  }
  if (desktop && (desktop.locked || error === '402'))
    return <Activation lang={lang} set={setLang} expired={error === '402'} />
  if (!state && error === '401') return <Login lang={lang} reload={refresh} set={setLang} />
  if (!state)
    return (
      <div className="splash">
        <div className="stack">
          <Brand />
          {error && (
            <>
              <p>
                {error === '402' ? t('লাইসেন্সের মেয়াদ শেষ', 'License expired', 'लाइसेंस समाप्त') : w('offline')}
              </p>
              <button className="btn" onClick={refresh}>
                {w('retry')}
              </button>
            </>
          )}
        </div>
      </div>
    )
  const canEdit = state.user.role !== 'viewer'
  const plantName = (k: string) =>
    state.siteNames[k] || (state.demo ? w(k) : k === 'dhaka' ? 'Plant 01' : 'Plant 02')
  const plant = plantName(site)
  const legalPage =
    (!canEdit && ['vision', 'manual', 'audit'].includes(page)) ||
    (page === 'log' && state.user.role !== 'admin')
      ? 'home'
      : page
  const group = (label: string, items: Page[]) => (
    <div className="navgroup">
      <h4>{label}</h4>
      {items.map((key) => {
        const Icon = pages[key]
        if (
          (!canEdit && ['vision', 'manual', 'audit'].includes(key)) ||
          (key === 'log' && state.user.role !== 'admin')
        )
          return null
        return (
          <a
            key={key}
            href={'#' + key}
            onClick={(e) => {
              e.preventDefault()
              go(key)
            }}
            className={legalPage === key ? 'active' : ''}
            aria-current={legalPage === key ? 'page' : undefined}
            title={w(key)}
          >
            <Icon />
            <span>{w(key)}</span>
            {key === 'issues' && alerts.filter((r) => !r.example).length > 0 && (
              <em>{alerts.filter((r) => !r.example).length}</em>
            )}
          </a>
        )
      })}
    </div>
  )
  const avatar = state.demo ? 'AR' : state.user.name.slice(0, 2).toUpperCase()
  const name = state.demo ? t('আরিফ রহমান', 'Arif Rahman', 'आरिफ रहमान') : state.user.name
  const modes: Page[] = ['vision', 'manual', 'audit']
  const switchTheme = appearance.dark
    ? t('লাইট মোড', 'Light mode', 'लाइट मोड')
    : t('ডার্ক মোড', 'Dark mode', 'डार्क मोड')
  return (
    <AppContext.Provider
      value={{
        ...locals,
        site,
        plant,
        state,
        rows,
        samples,
        canEdit,
        setSamples,
        setLang,
        go,
        show,
        refresh,
        save,
        toast,
      }}
    >
      <div className={'app' + (collapsed ? ' collapsed' : '') + (mobile ? ' opened' : '')}>
        {mobile && <button className="scrim" onClick={() => drawer(false)} aria-label={w('close')} />}
        <aside>
          <Brand />
          <nav>
            {group(t('মূল মেনু', 'Main menu', 'मुख्य मेनू'), ['home', 'vision', 'history', 'issues'])}
            {group(t('মান নিয়ন্ত্রণ', 'Quality control', 'गुणवत्ता नियंत्रण'), [
              'manual',
              'audit',
              'copilot',
              'report',
              'tools',
            ])}
            {group(t('সিস্টেম', 'System', 'सिस्टम'), ['devices', 'log', 'settings'])}
          </nav>
          <div className="side-bottom">
            <button onClick={() => show('license')} className="license" title={w('license')}>
              <ShieldCheck size={21} />
              <span>
                Enterprise{' '}
                <small>
                  {state.demo
                    ? t('মূল্যায়ন সংস্করণ', 'Evaluation edition', 'मूल्यांकन संस्करण')
                    : w('license') + ' · ' + state.license?.id}
                </small>
              </span>
              <ChevronRight size={15} />
            </button>
            <small>{company}</small>
          </div>
        </aside>
        <div className="workspace">
          <div className="topbar">
            <button
              className="icon toggle"
              aria-label={t('মেনু', 'Menu', 'मेनू')}
              onClick={() => (window.innerWidth <= 850 ? drawer(!mobile) : collapse(!collapsed))}
            >
              <PanelLeft size={20} />
            </button>
            <span className="divider first" />
            <button className="plant-select" onClick={() => show('factory')}>
              <Factory size={19} />
              <span>{plant}</span>
              <ChevronDown size={15} />
            </button>
            {state.demo && (
              <button className="mode" onClick={() => show('mode')}>
                <i />
                {samples ? w('demo') : t('স্থানীয় ডেটা', 'Local data', 'स्थानीय डेटा')}
              </button>
            )}
            <div className="spacer" />
            <button
              type="button"
              className="icon theme-toggle"
              title={switchTheme}
              aria-label={switchTheme}
              onClick={() => appearance.chooseTheme(appearance.dark ? 'light' : 'dark')}
            >
              {appearance.dark ? <Sun size={20} /> : <Moon size={19} />}
            </button>
            <button className="language" onClick={() => show('language')} aria-label={w('lang')}>
              <Globe2 size={18} />
              <span>{languages[lang]}</span>
              <ChevronDown size={14} />
            </button>
            <button
              className="icon bell"
              aria-label={t('বিজ্ঞপ্তি', 'Notifications', 'सूचनाएँ')}
              onClick={() => show('alerts')}
            >
              <Bell size={20} />
              {alerts.length > 0 && <i />}
            </button>
            <span className="divider" />
            <button className="profile" aria-label={name} onClick={() => show('account')}>
              <span className="avatar">{avatar}</span>
              <span>
                {name}
                <small>{w(state.user.role)}</small>
              </span>
              <ChevronDown size={15} />
            </button>
          </div>
          <main key={site + legalPage}>
            {error && (
              <div className="notice warning">
                {w('offline')}
                <button className="link" onClick={refresh}>
                  {w('retry')}
                </button>
              </div>
            )}
            {state.limited && (
              <div className="notice">
                {t(
                  'সর্বশেষ ৫০০০ রেকর্ড দেখানো হচ্ছে',
                  'Showing latest 5,000 records',
                  'पिछले 5000 रिकॉर्ड दिखाए गए हैं',
                )}
              </div>
            )}
            {legalPage === 'copilot' ? (
              <Copilot key={lang} />
            ) : legalPage === 'home' ? (
              <Dashboard />
            ) : legalPage === 'history' || legalPage === 'issues' ? (
              <List issues={legalPage === 'issues'} />
            ) : legalPage === 'vision' || legalPage === 'manual' || legalPage === 'audit' ? (
              <Inspection kind={legalPage} draft={draft} />
            ) : legalPage === 'tools' ? (
              <FactoryTools
                onStart={(values) => {
                  setDraft(values)
                  go(values.audit ? 'audit' : 'manual')
                }}
              />
            ) : legalPage === 'report' ? (
              <Report />
            ) : (
              <More page={legalPage} appearance={appearance} />
            )}
          </main>
        </div>
      </div>
      {modal === 'language' && (
        <Dialog title={w('lang')}>
          <Languages />
        </Dialog>
      )}
      {modal === 'license' && (
        <Dialog title={w('license')}>
          <License />
        </Dialog>
      )}
      {modal === 'mode' && (
        <Dialog title={w('demo')}>
          <Mode />
        </Dialog>
      )}
      {modal === 'new' && (
        <Dialog title={w('new')}>
          <div className="choices inspection-choices">
            {modes.map((k, i) => {
              return (
                <button className="choice" key={k} onClick={() => go(k)}>
                  <img src={'/ritanya-' + k + '.webp'} alt="" />
                  <b>
                    {w(k)}
                    <small>
                      {
                        [
                          t(
                            'ছবি আপলোড করুন অথবা ক্যামেরা ব্যবহার করুন',
                            'Upload a photo or use a camera',
                            'फ़ोटो अपलोड करें या कैमरे का उपयोग करें',
                          ),
                          t('৮টি বিষয়ে পরীক্ষা নথিভুক্ত করুন', 'Record eight quality checks', 'आठ जाँच दर्ज करें'),
                          t('চূড়ান্ত লট যাচাই করুন', 'Check a final lot', 'अंतिम लॉट जाँचें'),
                        ][i]
                      }
                    </small>
                  </b>
                  <ChevronRight size={17} />
                </button>
              )
            })}
          </div>
        </Dialog>
      )}
      {modal === 'factory' && (
        <Dialog title={t('কারখানা নির্বাচন', 'Select factory', 'फ़ैक्टरी चुनें')}>
          <div className="choices">
            {['dhaka', 'la'].map((k) => (
              <button
                key={k}
                className={'choice ' + (site === k ? 'chosen' : '')}
                onClick={() => {
                  if (k !== site) {
                    update(null)
                    factory(k)
                    persist('site', k)
                    go('home')
                  }
                  show(null)
                }}
              >
                {state.demo ? <img src={'/' + k + '.webp'} /> : <Factory />}
                <b>{plantName(k)}</b>
                {site === k && <Check />}
              </button>
            ))}
          </div>
        </Dialog>
      )}
      {modal === 'account' && (
        <Dialog title={name}>
          <div className="stack">
            <span>
              {w(state.user.role)} · {plant}
            </span>
            <button className="btn" onClick={() => go('settings')}>
              <Settings2 size={16} />
              {w('settings')}
            </button>
            {!state.demo && (
              <button
                className="btn"
                onClick={async () => {
                  await api('logout', {})
                  await refresh()
                }}
              >
                <LogOut size={16} />
                {t('সাইন আউট', 'Sign out', 'साइन आउट')}
              </button>
            )}
          </div>
        </Dialog>
      )}
      {modal === 'alerts' && (
        <Dialog title={w('issues')}>
          <div className="choices">
            {alerts.length ? (
              alerts.slice(0, 5).map((r) => (
                <button key={r.id} className="choice" onClick={() => show(r)}>
                  <b>
                    {titleId(r)} · {r.example ? w(r.style) : r.style}
                  </b>
                  <Badge status={r.status} />
                </button>
              ))
            ) : (
              <Empty />
            )}
            <button className="btn" onClick={() => go('issues')}>
              {w('issues')}
              <ArrowRight size={16} />
            </button>
          </div>
        </Dialog>
      )}
      {modal === 'expand' && <Trial />}
      {modal && typeof modal === 'object' && <Details record={modal} />}
      {msg && (
        <div role="status" className="toast">
          {msg}
        </div>
      )}
    </AppContext.Provider>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
