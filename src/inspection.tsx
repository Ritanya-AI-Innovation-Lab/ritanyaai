import React, { useState, useEffect, useRef } from 'react'
import {
  Camera,
  QrCode,
  CheckCircle2,
  Upload,
  ScanLine,
  ShieldCheck,
  FileCheck2,
  Shuffle,
  Save,
  X,
  ArrowRight,
  Printer,
} from 'lucide-react'
import { decideAudit, defects, gates } from '../server/rules.mjs'
import {
  useApp,
  sum,
  sampleBoxes,
  titleId,
  pad,
  api,
  type Entry,
  type Box,
  type Triple,
  type Status,
  type Audit,
  type InspectionDraft,
} from './model'
import { bundleInfo, sampling } from '../server/factory.mjs'
import { LineSelect, Select, PageHead, Badge, Dialog } from './ui'
import { Escalate } from './copilot'
import { Picture } from './dashboard'
import { screen } from './screen.mjs'

const domains: Triple[] = [
  ['কাপড়ের মান ও বুনন', 'Fabric quality and weave', 'कपड़े की गुणवत्ता और बुनाई'],
  ['রং ও প্রিন্টের মিল', 'Shade and print alignment', 'रंग और प्रिंट'],
  ['মাপ ও অনুমোদিত সীমা', 'Measurements and tolerances', 'माप और सहन सीमा'],
  ['সেলাই ও জোড়া', 'Stitching and seams', 'सिलाई और सीम'],
  ['বোতাম, জিপার ও আনুষঙ্গিক অংশ', 'Buttons, zippers and trims', 'बटन, ज़िप और ट्रिम'],
  ['লেবেল ও বারকোড', 'Labels and barcodes', 'लेबल और बारकोड'],
  ['প্যাকেজিং ও কার্টন', 'Packing and cartons', 'पैकिंग और कार्टन'],
  ['নিরাপত্তা ও ধাতু পরীক্ষা', 'Safety and metal screening', 'सुरक्षा और धातु जाँच'],
]
function Field({
  name,
  value,
  set,
  min,
  max,
  text = false,
}: {
  name: string
  value: string | number
  set: (s: string) => void
  min?: number
  max?: number
  text?: boolean
}) {
  return (
    <label>
      {name}
      <input
        type={text ? 'text' : 'number'}
        value={Number.isNaN(value) ? '' : value}
        onChange={(e) => set(e.target.value)}
        required
        min={min ?? 0}
        max={max ?? 1e7}
        maxLength={100}
      />
    </label>
  )
}
async function normalize(file: File) {
  if (file.size > 16 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw Error()
  const bitmap = await createImageBitmap(file)
  const ratio = Math.min(1, 1440 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width * ratio
  canvas.height = bitmap.height * ratio
  if (Math.min(canvas.width, canvas.height) < 128) {
    bitmap.close()
    throw Error()
  }
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.82)
}
async function pixels(src: string, width = 0, height = 0) {
  const image = new Image()
  image.src = src
  await image.decode()
  const c = document.createElement('canvas')
  const scale = Math.min(1, 640 / Math.max(image.width, image.height))
  c.width = width || image.width * scale
  c.height = height || image.height * scale
  const ctx = c.getContext('2d')!
  ctx.drawImage(image, 0, 0, c.width, c.height)
  return ctx.getImageData(0, 0, c.width, c.height)
}
function Capture({ onShot, close }: { onShot: (s: string) => void; close: () => void }) {
  const { t, w } = useApp()
  const ref = useRef<HTMLVideoElement>(null)
  const [ready, set] = useState(false),
    [error, err] = useState(false)
  useEffect(() => {
    let stream: MediaStream | undefined,
      dead = false
    const stop = () => stream?.getTracks().forEach((track) => track.stop())
    async function open() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1280 } },
        })
        if (dead) stop()
        else ref.current!.srcObject = stream
      } catch {
        err(true)
      }
    }
    open()
    return () => {
      dead = true
      stop()
    }
  }, [])
  return (
    <div className="capture">
      {error ? (
        <p>
          {t(
            'ক্যামেরা পাওয়া যায়নি। অনুমতি যাচাই করুন বা ছবি আপলোড করুন।',
            'Camera unavailable. Check permissions or upload a photo.',
            'कैमरा उपलब्ध नहीं है। अनुमति जाँचें या फ़ोटो अपलोड करें।',
          )}
        </p>
      ) : (
        <video ref={ref} muted autoPlay playsInline onCanPlay={() => set(true)} />
      )}
      <div className="actions">
        <button type="button" className="btn" onClick={close}>
          {w('cancel')}
        </button>
        <button
          type="button"
          className="btn primary"
          disabled={!ready}
          onClick={() => {
            const v = ref.current!,
              c = document.createElement('canvas')
            c.width = v.videoWidth
            c.height = v.videoHeight
            c.getContext('2d')!.drawImage(v, 0, 0)
            onShot(c.toDataURL('image/jpeg', 0.78))
            close()
          }}
        >
          <Camera size={17} />
          {t('ছবি তুলুন', 'Capture', 'फ़ोटो लें')}
        </button>
      </div>
    </div>
  )
}

function chooseCartons(n: number, count: number) {
  const set = new Set<number>(),
    random = new Uint32Array(1),
    limit = Math.floor(2 ** 32 / n) * n
  while (set.size < count) {
    crypto.getRandomValues(random)
    if (random[0] < limit) set.add((random[0] % n) + 1)
  }
  return [...set].sort((a, b) => a - b)
}
function PlanSource({ a }: { a: Audit }) {
  const ref = a.reference
  return ref ? (
    <small>
      Scan ERP · {ref.level} · {ref.letter} · AQL {ref.majorAql} / {ref.minorAql}
    </small>
  ) : null
}
function applyPlan(a: Audit, plan: NonNullable<InspectionDraft['audit']>): Audit {
  const cartons = Math.min(a.cartons, plan.lot)
  return { ...a, ...plan, cartons, draw: Math.min(a.draw, plan.sample, cartons), ids: [] }
}
const initialAudit: Audit = {
  lot: 1200,
  produced: 100,
  packed: 90,
  cartons: 60,
  draw: 5,
  ids: [],
  sample: 80,
  critical: 0,
  major: 0,
  minor: 0,
  maxMajor: 5,
  maxMinor: 7,
  plan: '',
}
export function Inspection({
  kind,
  draft,
}: {
  kind: 'vision' | 'manual' | 'audit'
  draft?: InspectionDraft
}) {
  const [bundleId, setBundleId] = useState(draft?.bundleId ?? '')
  const badBundle = !!bundleId && !bundleInfo(bundleId)
  const { w, t, save, site, toast, canEdit, show, state } = useApp()
  const vision = kind === 'vision',
    audit = kind === 'audit'
  const [line, setLine] = useState(3),
    [gate, setGate] = useState(audit ? 'final' : 'inline')
  const [po, setPo] = useState(''),
    [style, setStyle] = useState<string>(bundleInfo(draft?.bundleId)?.style ?? ''),
    [qty, setQty] = useState('1')
  const [checks, setChecks] = useState(Array<string>(8).fill('na'))
  const [counts, setCounts] = useState([0, 0, 0, 0, 0])
  const [status, setStatus] = useState<Status>('review'),
    [notes, setNotes] = useState('')
  const [image, picture] = useState(''),
    [reference, setRef] = useState(''),
    [boxes, detect] = useState<Box[] | null>(null)
  const [video, capture] = useState(false),
    [busy, setBusy] = useState(false)
  async function readLabel(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || busy) return
    setBusy(true)
    try {
      const [{ default: decode }, { data, width, height }] = await Promise.all([
        import('jsqr'),
        normalize(file).then((src) => pixels(src)),
      ])
      const code = decode(data, width, height)?.data
      const info = bundleInfo(code)
      if (!info || !code) throw Error()
      setBundleId(code)
      setStyle((existing) => existing || info.style)
    } catch {
      toast(
        t(
          'বান্ডেল কিউআর পড়া যায়নি। স্পষ্ট ছবি দিন।',
          'No valid bundle QR found. Try a clearer photo.',
          'मान्य बंडल QR नहीं मिला। साफ़ फ़ोटो दें।',
        ),
      )
    } finally {
      setBusy(false)
    }
  }
  const [a, setAudit] = useState<Audit>(() =>
    draft?.audit ? applyPlan(initialAudit, draft.audit) : initialAudit,
  )
  let suggested: InspectionDraft['audit']
  if (audit && !a.reference) {
    try {
      suggested = sampling(a.lot, 'GII', 2.5, 4)
    } catch {
      /* A buyer's manual plan may use a different lot range. */
    }
  }
  let decision: Status = 'review'
  if (audit) {
    try {
      decision = decideAudit(a) as Status
    } catch {}
  }
  const blocked = a.produced < 80 || a.packed < 80 || a.packed > a.produced
  const validDraw =
    a.cartons >= a.draw &&
    a.draw >= 1 &&
    a.draw <= 500 &&
    a.lot >= a.cartons &&
    a.sample >= a.draw &&
    [a.draw, a.cartons, a.sample].every(Number.isInteger)
  const invalid = audit
    ? decision === 'review'
    : (vision
        ? !image || !boxes || (status === 'pass' && !!boxes?.length && notes.trim().length < 4)
        : checks.every((c) => c === 'na') || (checks.includes('fail') && status !== 'fail')) ||
      (status === 'fail' && !sum(counts)) ||
      (status === 'pass' && sum(counts) > 0)
  const setPhoto = (s: string) => {
    picture(s)
    detect(null)
    setCounts([0, 0, 0, 0, 0])
    setStatus('review')
  }
  const upload = (ref = false) => (
    <label className="btn upload">
      <Upload size={16} />
      {ref
        ? t('অনুমোদিত ছবি', 'Good reference', 'स्वीकृत फ़ोटो')
        : t('ছবি আপলোড', 'Upload photo', 'फ़ोटो अपलोड करें')}
      <input
        type="file"
        disabled={busy}
        accept="image/png,image/jpeg,image/webp"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          if (!f) return
          e.target.value = ''
          setBusy(true)
          try {
            const s = await normalize(f)
            if (ref) {
              setRef(s)
              detect(null)
            } else setPhoto(s)
          } catch {
            toast(
              t(
                'JPEG, PNG বা WebP ছবি দিন (সর্বোচ্চ ১৬ MB, ছোট দিক কমপক্ষে ১২৮ পিক্সেল)।',
                'Use JPEG, PNG or WebP, up to 16 MB, at least 128 px per side.',
                'JPEG, PNG या WebP दें, 16 MB तक, कम से कम 128 पिक्सेल प्रति किनारा।',
              ),
            )
          } finally {
            setBusy(false)
          }
        }}
      />
    </label>
  )
  async function analyze() {
    setBusy(true)
    try {
      const { data, width, height } = await pixels(image)
      const good = reference ? await pixels(reference, width, height) : null
      const found = screen(data, width, height, good?.data)
      detect(found)
      setStatus('review')
      setCounts([0, 0, 0, 0, 0])
    } catch {
      toast(w('invalid'))
    } finally {
      setBusy(false)
    }
  }
  const auditInput = (key: keyof Audit, name: string, min = 0, max = 1e7) => (
    <Field
      name={name}
      value={a[key] as number}
      min={min}
      max={max}
      set={(s) =>
        setAudit({
          ...a,
          [key]: s === '' ? NaN : +s,
          reference: ['lot', 'sample', 'maxMajor', 'maxMinor'].includes(key) ? undefined : a.reference,
          ids: ['cartons', 'draw', 'lot', 'sample'].includes(key) ? [] : a.ids,
        })
      }
    />
  )
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (badBundle || invalid || !canEdit || busy) return
    setBusy(true)
    try {
      await save({
        site,
        po,
        ...(bundleId ? { bundleId } : {}),
        style,
        line,
        gate,
        kind,
        notes,
        qty: audit ? a.sample : +qty,
        counts: audit ? [0, 0, 0, 0, a.critical + a.major + a.minor] : counts,
        status: audit ? decision : status,
        ...(vision ? { image, reference: !!reference, boxes } : audit ? { audit: a } : { checks }),
      })
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit}>
      <PageHead title={w(kind)}>{audit && <Badge status={decision} />}</PageHead>
      <div className="form-layout">
        <section className="card pad stack">
          {vision ? (
            <>
              <h2>
                <ScanLine />
                {t('ছবি পরীক্ষা', 'Visual screening', 'छवि जाँच')}
              </h2>
              {video ? (
                <Capture onShot={setPhoto} close={() => capture(false)} />
              ) : (
                <>
                  {image ? (
                    <Picture src={image} boxes={boxes || []} />
                  ) : (
                    <div className="drop">
                      <Camera size={34} />
                      <strong>
                        {t(
                          'পোশাকের পরিষ্কার ছবি দিন',
                          'Provide a clear garment photo',
                          'परिधान की स्पष्ट फ़ोटो दें',
                        )}
                      </strong>
                      <small>JPG · PNG · WebP · 16 MB</small>
                      {state.demo && (
                        <button type="button" className="link" onClick={() => show('expand')}>
                          {t('নমুনা দিয়ে চেষ্টা করুন', 'Try sample image', 'नमूना आज़माएँ')}
                          <ArrowRight size={15} />
                        </button>
                      )}
                    </div>
                  )}
                  <div className="actions">
                    {upload()}
                    <button type="button" className="btn" onClick={() => capture(true)}>
                      <Camera size={17} />
                      {t('ক্যামেরা', 'Camera', 'कैमरा')}
                    </button>
                  </div>
                  {reference ? (
                    <div className="row">
                      <img width="80" src={reference} />
                      {t('অনুমোদিত ছবি', 'Good reference', 'स्वीकृत फ़ोटो')}
                      <button
                        type="button"
                        className="icon"
                        aria-label={w('cancel')}
                        onClick={() => {
                          setRef('')
                          detect(null)
                        }}
                      >
                        <X />
                      </button>
                    </div>
                  ) : (
                    <div className="actions">
                      {upload(true)}
                      <small>
                        {t(
                          'ঐচ্ছিক · একই অবস্থান ও আলো',
                          'Optional · same framing and light',
                          'वैकल्पिक · समान स्थिति और रोशनी',
                        )}
                      </small>
                    </div>
                  )}
                  <button className="btn primary" type="button" disabled={!image || busy} onClick={analyze}>
                    <ScanLine size={18} />
                    {busy ? w('busy') : t('এআই পরীক্ষা চালান', 'Run AI screening', 'एआई जाँच चलाएँ')}
                  </button>
                  {boxes && (
                    <div className="notice">
                      {t(
                        'পর্যালোচনার জন্য চিহ্নিত অংশ',
                        'Regions flagged for review',
                        'समीक्षा के लिए चिह्नित क्षेत्र',
                      )}{' '}
                      · {boxes.length}
                    </div>
                  )}
                </>
              )}
              <p>
                {t(
                  'স্থানীয় k-NN মডেল রং ও বুননের অস্বাভাবিকতা খোঁজে। চিহ্নগুলো যাচাই করে নিশ্চিত ত্রুটি লিখুন। চিহ্ন না থাকলেও পোশাক যাচাই করুন।',
                  'Local k-NN screening compares colour and texture patches. Review the regions and record confirmed defects. Inspect the garment even if no regions are flagged.',
                  'स्थानीय k-NN मॉडल रंग और बनावट की तुलना करता है। चिह्न जाँचें और पुष्ट दोष दर्ज करें। कोई चिह्न न हो तब भी परिधान जाँचें।',
                )}
              </p>
            </>
          ) : audit ? (
            <>
              <h2>
                <FileCheck2 />
                {t('চূড়ান্ত নমুনা পরীক্ষা', 'Final sampling plan', 'अंतिम नमूना योजना')}
              </h2>
              <div className="notice">
                {t(
                  'সংখ্যাগুলো উদাহরণ। ক্রেতার অনুমোদিত প্ল্যান অনুযায়ী নমুনা ও গ্রহণসীমা লিখুন।',
                  'Illustrative defaults. Enter sample size and limits from the buyer-approved plan.',
                  'संख्याएँ उदाहरण हैं। खरीदार की स्वीकृत योजना से नमूना और सीमा भरें।',
                )}
              </div>
              <Field
                text
                name={t('প্ল্যান আইডি', 'Plan ID', 'योजना आईडी')}
                value={a.plan}
                set={(s) => setAudit({ ...a, plan: s })}
              />
              <PlanSource a={a} />
              {suggested && (
                <button type="button" className="link" onClick={() => setAudit(applyPlan(a, suggested!))}>
                  {t('নমুনা ও সীমা পূরণ করুন', 'Fill sample and limits', 'नमूना और सीमाएँ भरें')} · Scan ERP GII ·
                  2.5 / 4
                </button>
              )}
              <div className="fields">
                {auditInput('lot', t('লটের পরিমাণ', 'Lot size', 'लॉट आकार'), 1)}
                {auditInput('sample', t('নমুনার পরিমাণ', 'Sample size', 'नमूना आकार'), 1, a.lot)}
                {auditInput('produced', t('উৎপাদিত %', 'Produced %', 'उत्पादित %'), 0, 100)}
                {auditInput('packed', t('প্যাক করা %', 'Packed %', 'पैक किया %'), 0, 100)}
                {auditInput('cartons', t('মোট কার্টন', 'Total cartons', 'कुल कार्टन'), 1, a.lot)}
                {auditInput(
                  'draw',
                  t('নির্বাচিত কার্টন সংখ্যা', 'Cartons to draw', 'चुने जाने वाले कार्टन'),
                  1,
                  Math.min(500, a.cartons, a.sample),
                )}
              </div>
              {blocked ? (
                <div className="notice warning">
                  {t(
                    'উৎপাদন ও প্যাকিং অন্তত ৮০% হতে হবে। প্যাকিং উৎপাদনের বেশি হতে পারে না।',
                    'Production and packing must reach 80%. Packing cannot exceed production.',
                    'उत्पादन और पैकिंग कम से कम 80% हों। पैकिंग उत्पादन से अधिक नहीं हो सकती।',
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  className="btn"
                  disabled={!validDraw}
                  onClick={() => setAudit({ ...a, ids: chooseCartons(a.cartons, a.draw) })}
                >
                  <Shuffle size={17} />
                  {t('এলোমেলোভাবে কার্টন বাছুন', 'Draw random cartons', 'रैंडम कार्टन चुनें')}
                </button>
              )}
              {!!a.ids.length && <p>#{a.ids.join(', #')}</p>}
              <div className="fields">
                {auditInput('maxMajor', t('বড় ত্রুটির সীমা', 'Major limit', 'बड़े दोष की सीमा'))}
                {auditInput('maxMinor', t('ছোট ত্রুটির সীমা', 'Minor limit', 'छोटे दोष की सीमा'))}
                {auditInput('major', t('বড় ত্রুটিযুক্ত ইউনিট', 'Major units', 'बड़े दोष वाली इकाइयाँ'))}
                {auditInput('minor', t('ছোট ত্রুটিযুক্ত ইউনিট', 'Minor units', 'छोटे दोष वाली इकाइयाँ'))}
                {auditInput(
                  'critical',
                  t('গুরুতর ত্রুটি (সীমা ০)', 'Critical units (limit 0)', 'गंभीर दोष (सीमा 0)'),
                )}
              </div>
              <small>
                {t(
                  'প্রতিটি ইউনিট শুধু সবচেয়ে গুরুতর বিভাগে গণনা করুন।',
                  'Count each unit once at its highest severity.',
                  'प्रत्येक इकाई को सबसे गंभीर श्रेणी में एक बार गिनें।',
                )}
              </small>
            </>
          ) : (
            <>
              <h2>
                <ShieldCheck />
                {t('৮টি মান যাচাই', 'Eight quality checks', 'आठ गुणवत्ता जाँच')}
              </h2>
              <p>
                {t(
                  'প্রযোজ্য পরীক্ষার ফল লিখুন। ব্যর্থ হলে ত্রুটির সংখ্যা দিন ও ফেল নির্বাচন করুন।',
                  'Record applicable checks. For a failed check, enter the defect count and select Failed.',
                  'लागू जाँच दर्ज करें। असफल जाँच पर दोष गिनती भरें और फेल चुनें।',
                )}
              </p>
              {domains.map((d, i) => (
                <div className="between checkpoint" key={i}>
                  <strong>
                    {i + 1}. {t(...d)}
                  </strong>
                  <Select
                    label={t(...d)}
                    value={checks[i]}
                    set={(v) => {
                      setChecks(checks.map((c, j) => (j === i ? v : c)))
                      if (v === 'fail') setStatus('fail')
                    }}
                    items={['na', 'pass', 'fail']}
                  />
                </div>
              ))}
            </>
          )}
        </section>
        <section className="card pad stack">
          <h2>{w('new')}</h2>
          <div className="fields">
            <label>
              {w('po')}
              <input
                required
                pattern="[A-Za-z0-9][A-Za-z0-9._\-]{0,59}"
                placeholder="PO-9012"
                value={po}
                onChange={(e) => setPo(e.target.value)}
              />
            </label>
            <Field name={w('style')} text value={style} set={setStyle} />
            {!audit && (
              <div className="bundle-field">
                <label>
                  {w('bundleId')} · {t('ঐচ্ছিক', 'Optional', 'वैकल्पिक')}
                  <input
                    aria-invalid={badBundle}
                    disabled={busy}
                    maxLength={75}
                    value={bundleId}
                    placeholder="S27-8082-BLUE-M-001-FRT"
                    onChange={(e) => setBundleId(e.target.value.trim().toUpperCase())}
                  />
                  {badBundle && (
                    <small role="alert">
                      {t(
                        'ফ্যাক্টরি টুলস থেকে বৈধ আইডি দিন',
                        'Enter a valid ID from Factory tools',
                        'फ़ैक्टरी टूल्स से मान्य आईडी डालें',
                      )}
                    </small>
                  )}
                </label>
                <label className="link upload">
                  <QrCode size={16} />
                  {t('ছবি থেকে কিউআর পড়ুন', 'Read QR from photo', 'फ़ोटो से QR पढ़ें')}
                  <input
                    type="file"
                    disabled={busy}
                    accept="image/png,image/jpeg,image/webp"
                    onChange={readLabel}
                  />
                </label>
              </div>
            )}
            <label>
              {w('line')}
              <LineSelect line={line} set={setLine} />
            </label>
            <label>
              {w('stage')}
              <Select value={gate} set={setGate} items={audit ? ['final'] : gates} label={w('stage')} />
            </label>
          </div>
          {!vision && !audit && <Field name={w('qty')} value={qty} set={setQty} min={1} />}
          {!audit && (
            <>
              <h3>{t('নিশ্চিত ত্রুটি', 'Confirmed defects', 'पुष्ट दोष')}</h3>
              <div className="fields">
                {defects.map((d, i) => (
                  <Field
                    key={d}
                    name={w(d)}
                    value={counts[i]}
                    set={(v) => setCounts(counts.map((n, j) => (j === i ? (v === '' ? NaN : +v) : n)))}
                  />
                ))}
              </div>
              <label>
                {w('result')}
                <Select
                  value={status}
                  set={(s) => setStatus(s as Status)}
                  items={['review', 'pass', 'fail']}
                  label={w('result')}
                />
              </label>
            </>
          )}
          <label>
            {w('notes')}
            <textarea maxLength={1600} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
          {invalid && (
            <small>
              {audit
                ? t(
                    'প্ল্যান, নমুনা, কার্টন ও সীমা যাচাই করুন।',
                    'Check the plan ID, sample, carton draw and limits.',
                    'योजना, नमूना, कार्टन और सीमा जाँचें।',
                  )
                : vision && !boxes
                  ? t('প্রথমে এআই পরীক্ষা চালান।', 'Run screening first.', 'पहले जाँच चलाएँ।')
                  : vision && status === 'pass' && !!boxes?.length
                    ? t(
                        'পাস করার কারণ লিখুন (অন্তত ৪ অক্ষর)।',
                        'Explain the override in at least 4 characters.',
                        'पास का कारण लिखें (कम से कम 4 अक्षर)।',
                      )
                    : t(
                        'চেকলিস্ট, ত্রুটির সংখ্যা ও ফলাফল মিলিয়ে নিন।',
                        'Check the checklist, defect count and result.',
                        'चेकलिस्ट, दोष संख्या और परिणाम जाँचें।',
                      )}
            </small>
          )}
          <button
            type="submit"
            disabled={busy || invalid || badBundle || !canEdit || video}
            className="btn primary"
          >
            <Save size={17} />
            {w('save')}
          </button>
        </section>
      </div>
    </form>
  )
}
export function Trial() {
  const { t, w, canEdit, go, toast } = useApp()
  const [matches, change] = useState<Box[] | null>(null)
  const [busy, wait] = useState(false)
  const run = async () => {
    if (matches) {
      change(null)
      return
    }
    wait(true)
    try {
      const { data, width, height } = await pixels('/denim.webp')
      change(screen(data, width, height))
    } catch {
      toast(w('invalid'))
    } finally {
      wait(false)
    }
  }
  return (
    <Dialog wide title={w('vision') + ' · ' + w('sample')}>
      <div className="stack">
        <Picture src="/denim.webp" boxes={matches || sampleBoxes} example={!matches} expanded />
        {matches ? (
          <div className="notice">
            k-NN · {matches.length}{' '}
            {t(
              'টি অংশ চিহ্নিত হয়েছে। বোতাম বা সেলাইও চিহ্নিত হতে পারে। প্রতিটি অংশ যাচাই করুন।',
              'regions flagged. Buttons and seams can also trigger alerts. Review each region.',
              'क्षेत्र चिह्नित हैं। बटन और सिलाई भी चिह्नित हो सकते हैं। हर क्षेत्र जाँचें।',
            )}
          </div>
        ) : (
          <p>
            {t(
              'এই চিহ্ন ও শতকরা মান উদাহরণ। স্থানীয় মডেল চালিয়ে ফলাফল তুলনা করুন।',
              'The labels and percentages are illustrative. Run the local model to compare its findings.',
              'चिह्न और प्रतिशत उदाहरण हैं। तुलना के लिए स्थानीय मॉडल चलाएँ।',
            )}
          </p>
        )}
        <div className="actions">
          <button className="btn primary" disabled={busy} onClick={run}>
            <ScanLine size={18} />
            {busy
              ? w('busy')
              : matches
                ? t('নমুনা চিহ্ন দেখুন', 'Show example labels', 'नमूना चिह्न देखें')
                : t('এআই পরীক্ষা চালান', 'Run AI screening', 'एआई जाँच चलाएँ')}
          </button>
          {canEdit && (
            <button className="btn" onClick={() => go('vision')}>
              {w('new')}
              <ArrowRight size={16} />
            </button>
          )}
        </div>
      </div>
    </Dialog>
  )
}
export function Details({ record: r }: { record: Entry }) {
  const { t, w, date, time, site, canEdit, refresh, show, toast } = useApp()
  const [note, set] = useState(''),
    [busy, wait] = useState(false)
  async function resolve() {
    wait(true)
    try {
      await api('resolve?site=' + site, { id: r.id, note })
      await refresh()
      show(null)
      toast(t('পদক্ষেপ নথিভুক্ত হয়েছে', 'Action recorded', 'कार्रवाई दर्ज की गई'))
    } catch {
      toast(w('invalid'))
    } finally {
      wait(false)
    }
  }
  const a = r.audit
  return (
    <Dialog title={titleId(r) + ' · ' + w(r.kind)} wide>
      <div className="stack">
        <div className="between">
          <span>
            {r.example ? w('sample') + ' · ' : ''}
            {date(r.ts)} · {time(r.ts)} · {r.actor}
          </span>
          <Badge status={r.status} />
        </div>
        {r.bundleId && (
          <p>
            {w('bundleId')} · <strong className="bundle-text">{r.bundleId}</strong>
          </p>
        )}
        {r.media && <Picture src={'/api/photo?site=' + site + '&id=' + r.id} boxes={r.boxes || []} />}
        <div className="summary">
          {[
            r.po,
            r.example ? w(r.style) : r.style,
            w('line') + ' ' + pad(r.line),
            w(r.gate),
            w('qty') + ' · ' + r.qty,
          ].map((s, i) => (
            <b key={i}>{s}</b>
          ))}
        </div>
        {a ? (
          <>
            <p>
              <PlanSource a={a} />
              {a.reference && <br />}
              {a.plan} · {a.sample} / {a.lot} · {a.produced}% / {a.packed}%
            </p>
            <p>
              {t('গুরুতর', 'Critical', 'गंभीर')} {a.critical} / 0 · {t('বড়', 'Major', 'बड़े')} {a.major} /{' '}
              {a.maxMajor} · {t('ছোট', 'Minor', 'छोटे')} {a.minor} / {a.maxMinor}
            </p>
            <p>#{a.ids.join(', #')}</p>
          </>
        ) : (
          <div className="summary">
            {defects.map((d, i) => (
              <span key={d}>
                {w(d)} · {r.counts[i]}
              </span>
            ))}
          </div>
        )}
        {r.checks?.map((c, i) => (
          <div key={i} className="between">
            {t(...domains[i])}
            <b>{w(c)}</b>
          </div>
        ))}
        {r.notes && (
          <p>
            {w('notes')} · {r.notes}
          </p>
        )}
        <Escalate r={r} />
        {r.resolution ? (
          <div className="notice">
            {r.resolution.actor} · {date(r.resolution.ts)} · {r.resolution.note}
          </div>
        ) : (
          !r.example &&
          r.status !== 'pass' &&
          canEdit && (
            <>
              <label>
                {t(
                  'সংশোধন ও পুনঃপরীক্ষার বিবরণ',
                  'Corrective action and recheck evidence',
                  'सुधार और दोबारा जाँच का विवरण',
                )}
                <textarea value={note} maxLength={800} onChange={(e) => set(e.target.value)} />
              </label>
              <button className="btn primary" disabled={note.trim().length < 4 || busy} onClick={resolve}>
                <CheckCircle2 size={16} />
                {t('পদক্ষেপ নথিভুক্ত করে বন্ধ করুন', 'Record action and close issue', 'कार्रवाई दर्ज कर बंद करें')}
              </button>
            </>
          )
        )}
        <button className="btn" onClick={() => window.print()}>
          <Printer size={17} />
          {w('print')}
        </button>
      </div>
    </Dialog>
  )
}
