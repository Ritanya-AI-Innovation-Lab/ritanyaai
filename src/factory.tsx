import { useState } from 'react'
import {
  ClipboardCheck,
  Timer,
  Ruler,
  ChartNoAxesCombined,
  QrCode,
  Calculator,
  Coins,
  RotateCcw,
  Printer,
  Copy,
  ArrowRight,
  ExternalLink,
  ListChecks,
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useApp, startDay, type InspectionDraft } from './model'
import { PageHead, Select } from './ui'
import { labels, notes } from './toolLabels'
import { levels, parts, aqlValues, inlineDhu, calculateTool, sampling } from '../server/factory.mjs'
import './factory.css'

const tools = {
  aql: [ClipboardCheck, 'AQL'],
  dhu: [ListChecks, 'DHU'],
  smv: [Timer, 'SMV'],
  line: [ChartNoAxesCombined, ''],
  fabric: [Ruler, ''],
  cmt: [Calculator, 'CMT'],
  piece: [Coins, ''],
  bundle: [QrCode, ''],
} as const
type Tool = keyof typeof tools
type Inputs = Record<string, string>
const defaults: Record<Tool, Inputs> = {
  aql: { lot: '2400', level: 'GII', major: '2.5', minor: '4' },
  dhu: { inspected: '250', found: '35' },
  smv: { time: '720', rating: '100', allowance: '15', target: '80' },
  line: { output: '640', workers: '25', hours: '8', sam: '15', target: '85' },
  fabric: {
    method: 'knit',
    length: '70',
    chest: '56',
    sleeve: '22',
    width: '22',
    gsm: '180',
    marker: '9',
    pieces: '6',
    waste: '8',
  },
  cmt: { sam: '15', cpm: '0.10', target: '75', trims: '0.25', pack: '0.10' },
  piece: { pieces: '250', rate: '3', efficiency: '100', quality: '95' },
  bundle: { style: 'S27', lot: '8082', color: 'BLUE', size: 'M', serial: '1', part: 'FRT' },
}
const integerFields = ['lot', 'inspected', 'found', 'pieces', 'serial', 'workers', 'output']
const mayBeZero = ['found', 'output', 'allowance', 'waste', 'pack', 'trims', 'efficiency', 'quality']
const max100 = ['allowance', 'target', 'quality', 'waste']
function compute(key: Tool, inputs: Inputs) {
  try {
    return Object.entries(calculateTool(key, inputs)).filter(([, value]) => value !== undefined) as [
      string,
      string | number,
    ][]
  } catch {
    return []
  }
}
export function FactoryTools({ onStart }: { onStart: (draft: InspectionDraft) => void }) {
  const { t, w, rows, toast, canEdit, plant, samples } = useApp()
  const [key, choose] = useState<Tool>('aql')
  const [drafts, update] = useState(defaults)
  const [loaded, setLoaded] = useState<{ demo: boolean; day: number }>()
  const v = drafts[key]
  const set = (next: Inputs) => {
    update({ ...drafts, [key]: next })
    if (key === 'dhu') setLoaded(undefined)
  }
  const name = (k: string) => (labels[k] ? t(...labels[k]) : w(k))
  const choices: Record<string, (string | number | [string, string])[]> = {
    level: [...levels],
    major: [...aqlValues],
    minor: [...aqlValues],
    method: ['knit', 'woven'].map((k) => [k, name(k)] as [string, string]),
    part: parts.map((k) => [k, name(k) + ' · ' + k] as [string, string]),
  }
  const fields = Object.keys(v).filter(
    (f) =>
      key !== 'fabric' ||
      !(v.method === 'woven' ? ['length', 'chest', 'sleeve', 'width', 'gsm'] : ['marker', 'pieces']).includes(
        f,
      ),
  )
  const day = startDay()
  const today = inlineDhu(rows.filter((r) => r.ts >= day))
  const result = compute(key, v)
  const [primary, ...rest] = result
  const display = (field: string, value: string | number) => {
    if (field === 'grade') return name(String(value))
    if (typeof value !== 'number') return value
    const money = ['cmt', 'piece'].includes(key)
    return value.toLocaleString('en-US', {
      minimumFractionDigits: money ? 2 : 0,
      maximumFractionDigits: money ? 2 : 4,
    })
  }
  const label = (f: string) =>
    name(key === 'bundle' && f === 'lot' ? 'lotCode' : key === 'fabric' && f === 'pieces' ? 'perMarker' : f)
  const copy = async () => {
    try {
      const message =
        key === 'bundle'
          ? String(primary[1])
          : [
              name(key),
              ...fields.map((f) => label(f) + ' · ' + (f === 'method' ? name(v[f]) : v[f])),
              ...result.map(([f, value]) => name(f) + ' · ' + display(f, value)),
              t(...notes[key]),
              'Scan ERP · Ritanya QC',
            ].join('\n')
      await navigator.clipboard.writeText(message)
      toast(t('কপি হয়েছে', 'Copied', 'कॉपी हुआ'))
    } catch {
      toast(t('কপি করা যায়নি', 'Could not copy', 'कॉपी नहीं हुआ'))
    }
  }
  const Icon = tools[key][0]
  const forward = (dest: 'line' | 'cmt') => {
    update({ ...drafts, [dest]: { ...drafts[dest], sam: String(Number(Number(primary[1]).toFixed(6))) } })
    choose(dest)
  }
  return (
    <>
      <PageHead title={w('tools')} banner="tools">
        <button className="btn" disabled={!primary} onClick={() => window.print()}>
          <Printer size={16} />
          {w('print')}
        </button>
      </PageHead>
      <div className="tool-grid" role="group" aria-label={w('tools')}>
        {(Object.keys(tools) as Tool[]).map((k) => {
          const [Symbol, abbr] = tools[k]
          return (
            <button className="card" key={k} aria-pressed={k === key} onClick={() => choose(k)}>
              <span>
                <Symbol size={20} />
              </span>
              {k === 'dhu' || k === 'smv' ? abbr + ' · ' : ''}
              {name(k)}
            </button>
          )
        })}
      </div>
      <div className={'form-layout tool-layout ' + (key === 'bundle' ? 'qr-layout' : '')}>
        <section className="card pad stack tool-inputs">
          <div className="between">
            <h2>
              <Icon />
              {name(key)}
            </h2>
            <button className="link" onClick={() => set(defaults[key])}>
              <RotateCcw size={15} />
              {t('রিসেট', 'Reset', 'रीसेट')}
            </button>
          </div>
          {key === 'dhu' && (
            <div className="stack inline-load">
              <button
                className="link"
                disabled={!today.garmentsInspected}
                onClick={() => {
                  set({ inspected: String(today.garmentsInspected), found: String(today.defectsFound) })
                  setLoaded({ demo: samples, day })
                }}
              >
                {t('আজকের ইনলাইন ডেটা নিন', 'Use today’s in-line records', 'आज के इनलाइन रिकॉर्ड लें')}{' '}
                <ArrowRight size={15} />
              </button>
              <small>
                {loaded
                  ? plant +
                    ' · ' +
                    (loaded.day === day ? w('today') : new Date(loaded.day).toLocaleDateString()) +
                    (loaded.demo ? ' · ' + w('sample') : '')
                  : today.garmentsInspected
                    ? plant + (samples ? ' · ' + w('sample') : '')
                    : t('আজ ইনলাইন রেকর্ড নেই', 'No in-line records today', 'आज कोई इनलाइन रिकॉर्ड नहीं है')}
              </small>
            </div>
          )}
          <div className="fields">
            {fields.map((f) => {
              const text = key === 'bundle' && f !== 'serial'
              const integer = integerFields.includes(f)
              const change = (value: string) => set({ ...v, [f]: value })
              return (
                <label key={key + f}>
                  {label(f)}
                  {choices[f] ? (
                    <Select value={v[f]} set={change} label={label(f)} items={choices[f]} />
                  ) : (
                    <input
                      type={text ? 'text' : 'number'}
                      required
                      aria-label={label(f)}
                      value={v[f]}
                      onChange={(e) => change(e.target.value)}
                      {...(text
                        ? { maxLength: ['size', 'color'].includes(f) ? 8 : 20, pattern: '[a-zA-Z0-9]+' }
                        : {
                            min:
                              mayBeZero.includes(f) || (f === 'pieces' && key === 'piece')
                                ? 0
                                : f === 'lot'
                                  ? 2
                                  : integer
                                    ? 1
                                    : 0.000001,
                            max: max100.includes(f)
                              ? 100
                              : f === 'hours'
                                ? 24
                                : f === 'serial'
                                  ? 9999999
                                  : f === 'efficiency'
                                    ? 1000
                                    : 1e7,
                            step: integer ? 1 : 'any',
                          })}
                    />
                  )}
                </label>
              )
            })}
          </div>
          <small>{t(...notes[key])}</small>
        </section>
        <section className="card pad stack tool-results">
          <div className="between">
            <h2>{w('result')}</h2>
            <button className="link" disabled={!primary} onClick={copy}>
              <Copy size={16} />
              {t('কপি', 'Copy', 'कॉपी')}
            </button>
          </div>
          {primary ? (
            <>
              <div aria-live="polite" className="tool-readout">
                <span>{name(primary[0])}</span>
                <strong className={key === 'bundle' ? 'bundle-text' : ''}>{display(...primary)}</strong>
                {key === 'bundle' && (
                  <QRCodeSVG
                    value={String(primary[1])}
                    size={168}
                    marginSize={4}
                    level="M"
                    title={String(primary[1])}
                  />
                )}
              </div>
              {rest.length > 0 && (
                <dl>
                  {rest.map(([k, val]) => (
                    <div className="between" key={k}>
                      <dt>{name(k)}</dt>
                      <dd>{display(k, val)}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {key === 'aql' && canEdit && (
                <button
                  className="btn primary"
                  onClick={() => onStart({ audit: sampling(v.lot, v.level, +v.major, +v.minor) })}
                >
                  {t('অডিট শুরু করুন', 'Start audit', 'ऑडिट शुरू करें')}
                  <ArrowRight size={17} />
                </button>
              )}
              {key === 'bundle' && canEdit && (
                <button className="btn primary" onClick={() => onStart({ bundleId: String(primary[1]) })}>
                  {t('চেকলিস্টে ব্যবহার করুন', 'Use in checklist', 'चेकलिस्ट में लें')}
                  <ArrowRight size={17} />
                </button>
              )}
              {key === 'smv' && (
                <div className="actions">
                  {(['line', 'cmt'] as const).map((dest) => (
                    <button key={dest} className="btn" onClick={() => forward(dest)}>
                      {name(dest)} <ArrowRight size={15} />
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="notice warning" role="alert">
              {key === 'aql'
                ? t(
                    'লট ও AQL যাচাই করুন। বড় ত্রুটির AQL ছোট ত্রুটির চেয়ে বেশি হতে পারে না।',
                    'Check lot size and AQLs. Major AQL must be at most the minor AQL.',
                    'लॉट और AQL जाँचें। बड़े दोष का AQL छोटे दोष से अधिक नहीं हो सकता।',
                  )
                : t('সব ঘরে সঠিক মান দিন।', 'Check all input values.', 'सभी मान जाँचें।')}
            </div>
          )}
        </section>
      </div>
      <div className="tool-credit">
        <a href="https://scanerp.pro/tools/" target="_blank" rel="noreferrer" className="link">
          Scan ERP · MIT <ExternalLink size={14} />
        </a>
        <small>{t('হিসাব এই ডিভাইসেই হয়', 'Calculated on this device', 'गणना इसी डिवाइस पर होती है')}</small>
      </div>
    </>
  )
}
