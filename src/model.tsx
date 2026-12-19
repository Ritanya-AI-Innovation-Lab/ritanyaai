import { createContext, useContext } from 'react'
import { inlineDhu } from '../server/factory.mjs'
export const languages = { bn: 'বাংলা', en: 'English', hi: 'हिन्दी' }
export type Lang = keyof typeof languages
export type Triple = [string, string, string]
export type Status = 'pass' | 'review' | 'fail'
export type Box = { x: number; y: number; w: number; h: number; type: string; score: number }
export type Audit = {
  reference?: { level: string; majorAql: number; minorAql: number; letter: string }
  lot: number
  produced: number
  packed: number
  sample: number
  cartons: number
  draw: number
  ids: number[]
  major: number
  minor: number
  critical: number
  maxMajor: number
  maxMinor: number
  plan: string
}
export type InspectionDraft = {
  audit?: Pick<Audit, 'lot' | 'sample' | 'maxMajor' | 'maxMinor' | 'reference'>
  bundleId?: string
}
export type Entry = {
  bundleId?: string
  id: string
  ts: number
  actor: string
  site: string
  po: string
  style: string
  line: number
  gate: string
  kind: string
  qty: number
  counts: number[]
  status: Status
  notes: string
  checks?: string[]
  audit?: Audit
  media?: boolean
  boxes?: Box[]
  example?: boolean
  reference?: boolean
  resolution?: { ts: number; note: string; actor: string }
}
export type State = {
  integrations: {
    assistant: boolean
    atlas: { online: boolean; configured: boolean; pending: number }
    destinations: Record<string, string | null>
    links: Record<string, Record<string, string>>
  }
  user: { name: string; role: string }
  license: null | { holder: string; id: string; until: number }
  demo: boolean
  siteNames: Record<string, string>
  limited: boolean
  records: Entry[]
  log: { actor: string; ts: number; action: string; digest: string; id: string }[]
  camera?: { connected: boolean; received: number; rejected: number; last: number }
}
export const words: Record<string, Triple> = {
  copilot: ['কিউসি সহকারী', 'QC assistant', 'QC सहायक'],
  home: ['ড্যাশবোর্ড', 'Dashboard', 'डैशबोर्ड'],
  vision: ['এআই ভিশন', 'AI vision', 'एआई विज़न'],
  history: ['পরিদর্শন লগ', 'Inspections', 'निरीक्षण लॉग'],
  issues: ['ত্রুটি ব্যবস্থাপনা', 'Defect management', 'दोष प्रबंधन'],
  tools: ['ফ্যাক্টরি টুলস', 'Factory tools', 'फ़ैक्टरी टूल्स'],
  bundleId: ['বান্ডেল আইডি', 'Bundle ID', 'बंडल आईडी'],
  audit: ['AQL অডিট', 'AQL audit', 'AQL ऑडिट'],
  report: ['রিপোর্ট ও বিশ্লেষণ', 'Reports & analytics', 'रिपोर्ट और विश्लेषण'],
  settings: ['সেটিংস', 'Settings', 'सेटिंग्स'],
  devices: ['ক্যামেরা ও ডিভাইস', 'Cameras & devices', 'कैमरे और डिवाइस'],
  manual: ['কিউসি চেকলিস্ট', 'QC checklist', 'QC चेकलिस्ट'],
  log: ['অডিট লগ', 'Audit trail', 'ऑडिट लॉग'],
  pass: ['পাস', 'Passed', 'पास'],
  fail: ['ফেল', 'Failed', 'फेल'],
  review: ['পুনঃপরীক্ষা', 'Review', 'पुनः जाँच'],
  na: ['প্রযোজ্য নয়', 'N/A', 'लागू नहीं'],
  dhaka: ['ঢাকা অ্যাপারেলস', 'Dhaka Apparels', 'ढाका अपैरल्स'],
  la: ['হেরিটেজ ডেনিম', 'Heritage Denim', 'हेरिटेज डेनिम'],
  fabric: ['কাপড় পরীক্ষা', 'Fabric', 'कपड़ा'],
  inline: ['ইনলাইন', 'In-line', 'इनलाइन'],
  end: ['এন্ডলাইন', 'End-line', 'एंडलाइन'],
  final: ['চূড়ান্ত', 'Final', 'अंतिम'],
  stitch: ['সেলাই ত্রুটি', 'Stitching', 'सिलाई दोष'],
  stain: ['দাগ', 'Stains', 'दाग'],
  hole: ['ছিদ্র', 'Holes', 'छेद'],
  shade: ['রঙের তারতম্য', 'Shade variation', 'रंग में अंतर'],
  other: ['অন্যান্য', 'Other', 'अन्य'],
  inspector: ['পরিদর্শক', 'Inspector', 'निरीक्षक'],
  admin: ['কিউসি ম্যানেজার', 'QC Manager', 'QC प्रबंधक'],
  viewer: ['পর্যবেক্ষক', 'Viewer', 'दर्शक'],
  all: ['সব লাইন', 'All lines', 'सभी लाइनें'],
  line: ['লাইন', 'Line', 'लाइन'],
  style: ['পোশাক', 'Garment', 'परिधान'],
  stage: ['ধাপ', 'Stage', 'चरण'],
  po: ['অর্ডার নং', 'Order no.', 'ऑर्डर नं.'],
  qty: ['পরিমাণ', 'Quantity', 'मात्रा'],
  notes: ['মন্তব্য', 'Notes', 'टिप्पणी'],
  result: ['ফলাফল', 'Result', 'नतीजा'],
  count: ['ত্রুটি', 'Defects', 'दोष'],
  today: ['আজ', 'Today', 'आज'],
  week: ['গত ৭ দিন', 'Last 7 days', 'पिछले 7 दिन'],
  yesterday: ['গতকাল', 'Yesterday', 'कल'],
  time: ['সময়', 'Time', 'समय'],
  shirt: ['ডেনিম শার্ট', 'Denim shirt', 'डेनिम शर्ट'],
  polo: ['পোলো টি-শার্ট', 'Polo shirt', 'पोलो शर्ट'],
  jeans: ['ডেনিম প্যান্ট', 'Denim jeans', 'डेनिम पैंट'],
  jacket: ['কটন জ্যাকেট', 'Cotton jacket', 'कॉटन जैकेट'],
  tee: ['কটন টি-শার্ট', 'Cotton T-shirt', 'कॉटन टी-शर्ट'],
  cancel: ['বাতিল', 'Cancel', 'रद्द करें'],
  save: ['সংরক্ষণ করুন', 'Save inspection', 'सहेजें'],
  new: ['নতুন পরিদর্শন', 'New inspection', 'नया निरीक्षण'],
  details: ['বিস্তারিত দেখুন', 'View details', 'विवरण देखें'],
  license: ['লাইসেন্স', 'License', 'लाइसेंस'],
  demo: ['ডেমো মোড', 'Demo mode', 'डेमो मोड'],
  sample: ['নমুনা', 'Sample', 'नमूना'],
  lang: ['ভাষা', 'Language', 'भाषा'],
  close: ['বন্ধ করুন', 'Close', 'बंद करें'],
  empty: ['কোনো তথ্য পাওয়া যায়নি', 'No matching records', 'कोई रिकॉर्ड नहीं मिला'],
  print: ['প্রিন্ট / PDF', 'Print / PDF', 'प्रिंट / PDF'],
  download: ['CSV ডাউনলোড', 'Download CSV', 'CSV डाउनलोड'],
  saved: ['পরিদর্শন সংরক্ষিত হয়েছে', 'Inspection saved', 'निरीक्षण सहेजा गया'],
  invalid: [
    'তথ্য যাচাই করে আবার চেষ্টা করুন',
    'Check your entries and try again',
    'जानकारी जाँचें और फिर कोशिश करें',
  ],
  busy: ['অপেক্ষা করুন…', 'Please wait…', 'कृपया प्रतीक्षा करें…'],
  offline: ['সার্ভারের সাথে সংযোগ নেই', 'Server unavailable', 'सर्वर उपलब्ध नहीं है'],
  retry: ['আবার চেষ্টা করুন', 'Retry', 'पुनः प्रयास करें'],
  demoInfo: [
    'নমুনা পরিসংখ্যান ও ছবির চিহ্নগুলো উদাহরণ। নিজের রেকর্ড আলাদা করে দেখতে ডেমো ডেটা বন্ধ করুন।',
    'Illustrative statistics and image annotations. Turn off demo data to isolate saved records.',
    'आँकड़े और चित्र चिह्न उदाहरण हैं। सिर्फ़ अपने रिकॉर्ड देखने के लिए डेमो डेटा बंद करें।',
  ],
  cognex: ['Cognex In-Sight', 'Cognex In-Sight', 'Cognex In-Sight'],
}
export const sum = (v: number[]) => v.reduce((a, b) => a + b, 0)
export const colors = ['#0caa91', '#4b86f5', '#ffae41', '#9569e7', '#a6b7c9']
export const pad = (n: number) => String(n).padStart(2, '0')
export const titleId = (r: Entry) => (r.example ? r.id : 'QC-' + r.id.slice(0, 7).toUpperCase())
export function locale(lang: Lang) {
  const t = (bn: string, en: string, hi: string) => [bn, en, hi][lang === 'bn' ? 0 : lang === 'en' ? 1 : 2]
  const w = (key: string) => (Object.hasOwn(words, key) ? t(...words[key]) : key)
  const date = (
    ts: number,
    opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
  ) => new Date(ts).toLocaleString(lang === 'bn' ? 'bn-BD' : lang === 'hi' ? 'hi-IN' : 'en-GB', opts)
  const time = (ts: number) => date(ts, { hour: '2-digit', minute: '2-digit', hour12: false })
  return { w, t, date, time, lang }
}
export async function api(path: string, data?: unknown) {
  const res = await fetch(
    '/api/' + path,
    data
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Ritanya': '1' },
          body: JSON.stringify(data),
        }
      : {},
  )
  if (!res.ok) throw Error(String(res.status))
  return res.json()
}
export type Page =
  | 'tools'
  | 'copilot'
  | 'home'
  | 'history'
  | 'vision'
  | 'manual'
  | 'audit'
  | 'issues'
  | 'report'
  | 'devices'
  | 'log'
  | 'settings'
export type Modal =
  'new' | 'factory' | 'account' | 'alerts' | 'language' | 'mode' | 'expand' | 'license' | Entry | null
export const AppContext = createContext(
  {} as ReturnType<typeof locale> & {
    site: string
    plant: string
    state: State
    rows: Entry[]
    samples: boolean
    canEdit: boolean
    setSamples: (n: boolean) => void
    setLang: (n: Lang) => void
    go: (p: Page) => void
    show: (m: Modal) => void
    refresh: () => Promise<void>
    toast: (s: string) => void
    save: (r: object) => Promise<void>
  },
)
export const useApp = () => useContext(AppContext)
export const sampleBoxes: Box[] = [
  { x: 0.307, y: 0.408, w: 0.104, h: 0.193, type: 'stain', score: 0.962 },
  { x: 0.659, y: 0.478, w: 0.122, h: 0.205, type: 'stitch', score: 0.987 },
]
export const startDay = (offset = 0) => {
  const d = new Date()
  d.setDate(d.getDate() - offset)
  return d.setHours(0, 0, 0, 0)
}
export function examples(site: string): Entry[] {
  let seed = site === 'dhaka' ? 42 : 351
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  return Array.from({ length: 8 * 48 }, (_, i) => {
    const idx = i % 48,
      day = Math.floor(i / 48)
    const line = 1 + ((idx * 5 + 2) % 8),
      style = ['shirt', 'polo', 'tee', 'jeans', 'jacket'][idx % 5]
    const size = 222 + Math.round(random() * 240)
    const status =
      idx === 0 || idx === 5 || random() < 0.12 ? 'review' : idx === 2 || random() < 0.19 ? 'fail' : 'pass'
    const qty = status === 'pass' ? size : Math.round(size / 10)
    const counts =
      status === 'pass'
        ? [0, 0, 0, 0, 0]
        : [
            1 + Math.floor(random() * 12),
            Math.floor(random() * 10),
            Math.floor(random() * 7),
            Math.floor(random() * 5),
            Math.floor(random() * 3),
          ]
    const ts = startDay(day) + Math.floor((day ? 86399000 : Date.now() - startDay()) * (1 - idx / 48))
    return {
      site,
      id: 'QC-' + (site === 'dhaka' ? 8642 - i : 7382 - i),
      po: 'PO-' + (site === 'dhaka' ? 9012 + (idx % 5) : 8841 + (idx % 5)),
      line,
      gate: ['inline', 'end', 'fabric', 'final'][i % 4],
      style,
      qty,
      counts,
      status,
      kind: 'manual',
      actor: 'Demo',
      ts,
      notes: '',
      example: true,
    }
  })
}
export function stats(rows: Entry[]) {
  const total = sum(rows.map((r) => r.qty)),
    counts = colors.map((_, i) => sum(rows.map((r) => r.counts[i])))
  const passed = sum(rows.filter((r) => r.status === 'pass').map((r) => r.qty))
  return {
    total,
    counts,
    passed,
    percent: total ? (100 * passed) / total : 0,
    issues: sum(counts),
    review: rows.filter((r) => r.status === 'review' && !r.resolution).length,
  }
}
export function exportRows(rows: Entry[], w: (k: string) => string) {
  const fields = [
    'ID',
    'time',
    'po',
    'line',
    'style',
    'stage',
    'qty',
    'stitch',
    'stain',
    'hole',
    'shade',
    'other',
    'result',
    'inspector',
    'notes',
    'sample',
    'bundleId',
    'DHU',
  ]
  const matrix = [
    fields.map(w),
    ...rows.map((r) => [
      titleId(r),
      new Date(r.ts).toISOString(),
      r.po,
      r.line,
      r.example ? w(r.style) : r.style,
      w(r.gate),
      r.qty,
      ...r.counts,
      w(r.status),
      r.actor,
      r.notes,
      r.example ? 'DEMO' : '',
      r.bundleId ?? '',
      inlineDhu([r]).dhu?.toFixed(2) ?? '',
    ]),
  ]
  const csv = matrix
    .map((row) =>
      row
        .map(
          (val) =>
            '"' +
            String(val)
              .replace(/^(?=\s*[+@=\-\t\r])/, "'")
              .replaceAll('"', '""') +
            '"',
        )
        .join(','),
    )
    .join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }))
  a.download = 'Ritanya-QC-' + new Date().toISOString().slice(0, 10) + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
