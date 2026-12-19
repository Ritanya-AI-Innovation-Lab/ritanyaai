import React, { useState } from 'react'
import { inlineDhu } from '../server/factory.mjs'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Camera,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Expand,
  Eye,
  EyeOff,
  Filter,
  Layers,
  Plus,
  ScanLine,
  Search,
  Shirt,
  TriangleAlert,
  Download,
  Printer,
  Video,
} from 'lucide-react'
import { defects, gates } from '../server/rules.mjs'
import {
  colors,
  exportRows,
  pad,
  sampleBoxes,
  startDay,
  stats,
  sum,
  titleId,
  useApp,
  type Box,
  type Entry,
} from './model'
import { Badge, Empty, LineSelect, Select, PageHead } from './ui'

function Spark({ values, color, id }: { values: number[]; color: string; id: string }) {
  const top = Math.max(...values),
    low = Math.min(...values)
  const points = values.map((v, i) => [
    (i * 107) / (values.length - 1),
    34 - (29 * (v - low)) / (top - low || 1),
  ])
  let d = 'M' + points[0]
  points.slice(1).forEach(([x, y], i) => {
    const [prev, py] = points[i],
      mid = (prev + x) / 2
    d += ' C' + mid + ',' + py + ' ' + mid + ',' + y + ' ' + x + ',' + y
  })
  return (
    <svg className="spark" viewBox="0 0 108 44" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity=".23" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={d + ' L107,44 H0 Z'} fill={'url(#' + id + ')'} />
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
const icons = [ClipboardCheck, CheckCircle2, TriangleAlert, Clock3]
const inks = ['#4285f5', '#0aaf87', '#f58a35', '#9161ee']
function Metrics({ list, week, yesterday }: { list: Entry[]; week: boolean; yesterday: boolean }) {
  const { w, t, rows } = useApp()
  const off = yesterday ? 1 : 0
  const group = (i: number) => stats(rows.filter((r) => r.ts >= startDay(i) && r.ts < startDay(i - 1)))
  const daily = Array.from({ length: 8 }, (_, i) => group(7 - i))
  const now = stats(list),
    before = group(off + 1)
  const labels = [
    t('মোট পরিদর্শন', 'Units inspected', 'कुल निरीक्षण'),
    t('পাসের হার', 'Pass rate', 'पास दर'),
    t('মোট ত্রুটি', 'Total defects', 'कुल दोष'),
    t('পুনঃপরীক্ষা বাকি', 'Pending review', 'समीक्षा बाकी'),
  ]
  const delta = [
    now.total - before.total,
    now.percent - before.percent,
    now.issues - before.issues,
    now.review - before.review,
  ]
  const values = [
    now.total.toLocaleString('en-US'),
    now.total ? now.percent.toFixed(1) + '%' : '—',
    now.issues.toLocaleString('en-US'),
    now.review,
  ]
  const compare = [before.total, before.percent, before.issues, before.review]
  return (
    <div className="metrics">
      {icons.map((Icon, i) => {
        const good = i > 1 ? delta[i] <= 0 : delta[i] >= 0
        const trend = delta[i] >= 0 ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />
        const arr = daily.slice(0, 8 - off).map((d) => [d.total, d.percent, d.issues, d.review][i])
        const color = inks[i]
        return (
          <section className="card metric" key={i} style={{ '--ink': color } as React.CSSProperties}>
            <div className="metric-top">
              <span>
                <Icon size={19} />
              </span>
              {labels[i]}
            </div>
            <div className="metric-value">{values[i]}</div>
            <div className="small row">
              {!week && !!before.total && compare[i] !== 0 ? (
                <>
                  <strong className={good ? 'positive' : 'negative'}>
                    {trend}
                    {Math.abs(i === 1 ? delta[i] : (delta[i] * 100) / compare[i]).toFixed(1)}
                    {i === 1 ? ' pp' : '%'}
                  </strong>{' '}
                  {yesterday
                    ? t('আগের দিনের তুলনায়', 'vs previous day', 'पिछले दिन से')
                    : t('গতকালের তুলনায়', 'vs yesterday', 'कल से')}
                </>
              ) : (
                <>{week ? w('week') : w(yesterday ? 'yesterday' : 'today')}</>
              )}
            </div>
            <Spark id={'spark' + i} color={color} values={arr} />
          </section>
        )
      })}
    </div>
  )
}
export function Picture({
  src,
  boxes,
  example = false,
  expanded = false,
}: {
  src: string
  boxes: Box[]
  example?: boolean
  expanded?: boolean
}) {
  const [visible, toggle] = useState(true)
  const { w, t, show } = useApp()
  return (
    <div className={'picture' + (example ? ' example' : '')}>
      <img src={src} alt={example ? w('shirt') : w('vision')} />
      {visible &&
        boxes.map((box, i) => {
          const name =
            box.type === 'stitch'
              ? t('আলগা সুতা', 'Loose thread', 'ढीला धागा')
              : box.type === 'stain'
                ? t('তেলের দাগ', 'Oil stain', 'तेल का दाग')
                : t('অস্বাভাবিকতা', 'Anomaly', 'असामान्यता')
          return (
            <div
              key={i}
              className={
                'box ' +
                (box.type === 'stitch' || (!example && i % 2 === 1) ? 'amber' : '') +
                (box.x > 0.73 ? ' alignR' : '') +
                (box.y < 0.2 ? ' alignB' : '')
              }
              style={{
                top: box.y * 100 + '%',
                left: box.x * 100 + '%',
                width: box.w * 100 + '%',
                height: box.h * 100 + '%',
              }}
            >
              <span>{example ? name + ' ' + (box.score * 100).toFixed(1) + '%' : '#' + (i + 1)}</span>
            </div>
          )
        })}
      {example && (
        <>
          <div className="cameraId">
            <i /> CAM-03
          </div>
          <div className="sampleStamp">{w('sample')} · 14:32:08</div>
        </>
      )}
      {example && (
        <div className="image-controls">
          <button
            aria-label={t('চিহ্ন দেখান বা লুকান', 'Toggle detections', 'चिह्न बदलें')}
            title={w('vision')}
            onClick={() => toggle(!visible)}
          >
            {visible ? <Eye size={17} /> : <EyeOff size={17} />}
          </button>
          {!expanded && (
            <button aria-label={w('details')} onClick={() => show('expand')}>
              <Expand size={17} />
            </button>
          )}
        </div>
      )}
    </div>
  )
}
function Monitor() {
  const { t, w, show, samples, rows, site, go } = useApp()
  const record = rows.find((r) => r.media)
  const sample = !record && samples
  return (
    <section className="card monitor">
      <header>
        <h2>
          <ScanLine />
          {t('এআই ভিশন মনিটর', 'AI vision monitor', 'एआई विज़न मॉनिटर')}
        </h2>
        <div className="row small">
          {sample ? (
            <>
              <Video size={17} /> {w('line')} 03
            </>
          ) : record ? (
            <>
              {w('line')} {pad(record.line)}
            </>
          ) : null}
        </div>
      </header>
      {sample ? (
        <Picture src="/denim.webp" boxes={sampleBoxes} example />
      ) : record ? (
        <div className="uploaded">
          <Picture src={'/api/photo?site=' + site + '&id=' + record.id} boxes={record.boxes || []} />
        </div>
      ) : (
        <div className="empty camera-empty">
          <Camera size={42} />
          <button className="btn" onClick={() => go('vision')}>
            {w('vision')} <ArrowRight size={16} />
          </button>
        </div>
      )}
      {(sample || record) && (
        <footer>
          <div className="row garment">
            <Shirt size={19} />
            <strong>{record ? record.style : w('shirt')}</strong>
            <span className="muted">{record ? record.po : site === 'dhaka' ? 'PO-9012' : 'PO-8841'}</span>
          </div>
          <button className="link" onClick={() => show(record || 'expand')}>
            {w('details')}
            <ArrowRight size={16} />
          </button>
        </footer>
      )}
    </section>
  )
}
export function Distribution({ rows }: { rows: Entry[] }) {
  const [line, set] = useState(0)
  const { t, w } = useApp()
  const { issues, counts } = stats(rows.filter((r) => !line || r.line === line))
  const [hover, focus] = useState(-1)
  let offset = 0
  return (
    <section className="card distribution">
      <header>
        <h2>{t('ত্রুটির ধরন', 'Defect breakdown', 'दोष के प्रकार')}</h2>
        <LineSelect line={line} set={set} all />
      </header>
      {!issues ? (
        <Empty />
      ) : (
        <div className="dist-body">
          <div className="donut">
            <svg viewBox="0 0 160 160" role="img" aria-label={w('count')}>
              {counts.map((v, i) => {
                const part = (v * 100) / issues,
                  from = offset
                offset += part
                const gap = part === 100 ? 0 : Math.min(part * 0.25, 0.65)
                return (
                  v > 0 && (
                    <circle
                      key={i}
                      cx="80"
                      cy="80"
                      r="67"
                      pathLength={100}
                      fill="none"
                      stroke={colors[i]}
                      strokeWidth={hover === i ? 24 : 20}
                      opacity={hover < 0 || hover === i ? 1 : 0.38}
                      strokeDasharray={part - gap + ' ' + (100 - part + gap)}
                      strokeDashoffset={-from}
                      transform="rotate(-90 80 80)"
                      onMouseEnter={() => focus(i)}
                      onMouseLeave={() => focus(-1)}
                    />
                  )
                )
              })}
            </svg>
            <div>
              <b>{(hover === -1 ? issues : counts[hover]).toLocaleString('en-US')}</b>
              <span>{hover === -1 ? t('মোট ত্রুটি', 'Total defects', 'कुल दोष') : w(defects[hover])}</span>
            </div>
          </div>
          <div className="legend">
            {defects.map((key, i) => (
              <div
                className="legend-row"
                key={key}
                onMouseEnter={() => focus(i)}
                onMouseLeave={() => focus(-1)}
              >
                <i style={{ background: colors[i] }} />
                {w(key)}
                <b>{counts[i]}</b>
                <span>{((counts[i] * 100) / issues).toFixed(1)}%</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
export function Table({ rows, recent = false }: { rows: Entry[]; recent?: boolean }) {
  const { w, t, time, date, go, show } = useApp()
  return (
    <section className="card table-card">
      {recent && (
        <header>
          <h2>{t('সাম্প্রতিক পরিদর্শন', 'Recent inspections', 'हाल के निरीक्षण')}</h2>
          <button className="link" onClick={() => go('history')}>
            {t('সব দেখুন', 'View all', 'सभी देखें')}
            <ArrowRight size={16} />
          </button>
        </header>
      )}
      {rows.length ? (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {[
                  t('পরিদর্শন আইডি', 'Inspection ID', 'निरीक्षण आईडी'),
                  w('style'),
                  w('line'),
                  w('stage'),
                  w('count'),
                  w('result'),
                  w('time'),
                  '',
                ].map((v) => (
                  <th key={v}>{v}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} onClick={() => show(r)}>
                  <td>
                    <button className="id">{titleId(r)}</button>
                  </td>
                  <td>
                    <span className="row">
                      <Shirt size={17} />
                      {r.example ? w(r.style) : r.style}
                    </span>
                  </td>
                  <td>
                    {w('line')} {pad(r.line)}
                  </td>
                  <td>{w(r.gate)}</td>
                  <td>{sum(r.counts)}</td>
                  <td>
                    <Badge status={r.status} />
                    {r.resolution ? ' ✓' : ''}
                  </td>
                  <td className="muted">
                    {r.ts < startDay() ? date(r.ts, { day: 'numeric', month: 'short' }) + ' ' : ''}
                    {time(r.ts)}
                  </td>
                  <td>
                    <ChevronRight size={16} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty />
      )}
    </section>
  )
}
export function Dashboard() {
  const { w, t, rows, show, canEdit, date } = useApp()
  const [range, set] = useState('today')
  const list = rows.filter((r) =>
    range === 'week'
      ? r.ts >= startDay(6)
      : range === 'today'
        ? r.ts >= startDay()
        : r.ts < startDay() && r.ts >= startDay(1),
  )
  return (
    <>
      <PageHead
        banner="vision"
        caption={date(Date.now(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        title={t('মান নিয়ন্ত্রণ ড্যাশবোর্ড', 'Quality dashboard', 'गुणवत्ता डैशबोर्ड')}
      >
        {canEdit && (
          <button className="btn primary" onClick={() => show('new')}>
            <Plus size={19} />
            {w('new')}
          </button>
        )}
        <Select
          value={range}
          set={set}
          label={w('time')}
          icon={<CalendarDays size={17} />}
          items={['today', 'yesterday', 'week']}
        />
      </PageHead>
      <Metrics list={list} week={range === 'week'} yesterday={range === 'yesterday'} />
      <div className="middle">
        <Monitor />
        <Distribution rows={list} />
      </div>
      <Table rows={list.slice(0, 6)} recent />
    </>
  )
}
export function History({ issues = false }: { issues?: boolean }) {
  const { w, t, rows, show, canEdit } = useApp()
  const [line, set] = useState(0),
    [q, search] = useState(''),
    [page, at] = useState(0),
    [filter, choose] = useState(issues ? 'open' : 'any')
  const list = rows.filter(
    (r) =>
      (!issues || r.status !== 'pass') &&
      (!line || r.line === line) &&
      [r.po, r.id, titleId(r), r.bundleId, r.example ? w(r.style) : r.style]
        .join(' ')
        .toLowerCase()
        .includes(q.toLowerCase()) &&
      (filter === 'any' ||
        (filter === 'open' ? !r.resolution : filter === 'closed' ? r.resolution : r.status === filter)),
  )
  const size = 12,
    p = Math.min(page, Math.max(0, Math.ceil(list.length / size) - 1))
  return (
    <>
      <PageHead title={w(issues ? 'issues' : 'history')}>
        <button className="btn" disabled={!list.length} onClick={() => exportRows(list, w)}>
          <Download size={17} />
          {w('download')}
        </button>
        {canEdit && (
          <button className="btn primary" onClick={() => show('new')}>
            <Plus size={17} />
            {w('new')}
          </button>
        )}
      </PageHead>
      <div className="filters">
        <label className="search">
          <Search size={17} />
          <input
            placeholder={t(
              'আইডি, বান্ডেল, অর্ডার বা পোশাক',
              'ID, bundle, order or garment',
              'आईडी, बंडल, ऑर्डर या परिधान',
            )}
            value={q}
            onChange={(e) => {
              search(e.target.value)
              at(0)
            }}
          />
        </label>
        <LineSelect
          line={line}
          set={(n) => {
            set(n)
            at(0)
          }}
          all
        />
        <Select
          value={filter}
          set={(v) => {
            choose(v)
            at(0)
          }}
          icon={<Filter size={15} />}
          label={w('result')}
          items={
            issues
              ? [
                  ['open', t('অসম্পূর্ণ', 'Open', 'खुले')],
                  ['closed', t('নিষ্পন্ন', 'Closed', 'बंद')],
                  ['any', t('সব', 'All', 'सभी')],
                ]
              : [['any', t('সব ফলাফল', 'All results', 'सभी नतीजे')], 'pass', 'review', 'fail']
          }
        />
      </div>
      <Table rows={list.slice(p * size, p * size + size)} />
      <div className="actions pagination">
        <span>
          {list.length ? p * size + 1 : 0}–{Math.min(list.length, (p + 1) * size)} / {list.length}
        </span>
        <button className="btn" disabled={!p} onClick={() => at(p - 1)}>
          {t('পূর্ববর্তী', 'Previous', 'पिछला')}
        </button>
        <button className="btn" disabled={(p + 1) * size >= list.length} onClick={() => at(p + 1)}>
          {t('পরবর্তী', 'Next', 'अगला')}
        </button>
      </div>
    </>
  )
}
export function Report() {
  const { rows, w, t, plant } = useApp()
  const [range, set] = useState('week')
  const list = rows.filter((r) =>
    range === 'week'
      ? r.ts >= startDay(6)
      : range === 'today'
        ? r.ts >= startDay()
        : r.ts < startDay() && r.ts >= startDay(1),
  )
  const inline = inlineDhu(list)
  return (
    <>
      <img className="report-logo" src="/ritanya-ai.svg" alt="Ritanya AI" />
      <PageHead title={w('report')}>
        <Select label={w('time')} value={range} set={set} items={['today', 'yesterday', 'week']} />
        <button className="btn" onClick={() => window.print()}>
          <Printer size={17} />
          {w('print')}
        </button>
        <button className="btn primary" disabled={!list.length} onClick={() => exportRows(list, w)}>
          <Download size={17} />
          {w('download')}
        </button>
      </PageHead>
      <section className="card pad between factory-stat">
        <div>
          <h2>
            {w('inline')} DHU · {w(range)}
          </h2>
          <p>
            {t('প্রতি ১০০টি পোশাকে ত্রুটির সংখ্যা', 'Defects per 100 garments', 'प्रति 100 परिधानों में दोष')} ·{' '}
            {w('count')} {inline.defectsFound} / {w('qty')} {inline.garmentsInspected}
            {list.some((r) => r.gate === 'inline' && r.example) && ' · ' + w('sample')}
          </p>
        </div>
        <strong>{inline.dhu?.toFixed(2) ?? '—'}</strong>
      </section>
      <div className="middle">
        <section className="card pad">
          <h2>
            <Layers />
            {plant} · {w(range)} {list.some((r) => r.example) && ' · ' + w('sample')}
          </h2>
          <p>
            {t(
              'ধাপ অনুযায়ী পাস হওয়া ইউনিট / মোট ইউনিট',
              'Units in passed inspections / total units by stage',
              'चरण के अनुसार पास इकाइयाँ / कुल इकाइयाँ',
            )}
          </p>
          {gates.map((k) => {
            const { total, passed, percent } = stats(list.filter((r) => r.gate === k))
            return (
              <div className="bar" key={k}>
                <div className="between">
                  <strong>{w(k)}</strong>
                  {passed} / {total} · {total ? percent.toFixed(1) + '%' : '—'}
                </div>
                <div>
                  <i style={{ width: percent + '%' }} />
                </div>
              </div>
            )
          })}
        </section>
        <Distribution rows={list} />
      </div>
      <Table rows={list.slice(0, 12)} recent />
    </>
  )
}
