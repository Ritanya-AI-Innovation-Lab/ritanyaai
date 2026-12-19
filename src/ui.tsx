import React, { useRef, useEffect } from 'react'
import { ChevronDown, X, CheckCircle2, Clock3, XCircle, Inbox } from 'lucide-react'
import { useApp, pad, type Status } from './model'
export function Select({
  value,
  set,
  items,
  icon,
  label,
}: {
  value: string | number
  set: (val: string) => void
  items: (string | number | [string, string])[]
  icon?: React.ReactNode
  label: string
}) {
  const { w } = useApp()
  return (
    <div className="select">
      {icon}
      <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
        {items.map((item) => {
          const [k, v] = Array.isArray(item) ? item : [item, w(String(item))]
          return (
            <option value={k} key={k}>
              {v}
            </option>
          )
        })}
      </select>
      <ChevronDown size={15} />
    </div>
  )
}
export function LineSelect({
  line,
  set,
  all = false,
}: {
  line: number
  set: (n: number) => void
  all?: boolean
}) {
  const { w } = useApp()
  const lines: [string, string][] = Array.from({ length: 8 }, (_, i) => [
    String(i + 1),
    w('line') + ' ' + pad(i + 1),
  ])
  if (all) lines.unshift(['0', w('all')])
  return <Select value={line} set={(v) => set(+v)} items={lines} label={w('line')} />
}
export function Dialog({
  title,
  children,
  wide = false,
}: {
  title: string
  children: React.ReactNode
  wide?: boolean
}) {
  const { show, w } = useApp()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={() => show(null)}
      onClick={(e) => {
        if (e.target === ref.current) show(null)
      }}
      className={wide ? 'wide' : ''}
    >
      <div>
        <header>
          <h2>{title}</h2>
          <button aria-label={w('close')} className="icon" onClick={() => show(null)}>
            <X />
          </button>
        </header>
        <div className="body">{children}</div>
      </div>
    </dialog>
  )
}
export function Badge({ status }: { status: Status }) {
  const { w } = useApp()
  const Icon = status === 'pass' ? CheckCircle2 : status === 'fail' ? XCircle : Clock3
  return (
    <span className={'badge ' + status}>
      <Icon size={14} />
      {w(status)}
    </span>
  )
}
export function Empty() {
  const { w } = useApp()
  return (
    <div className="empty">
      <Inbox size={32} />
      {w('empty')}
    </div>
  )
}
export function PageHead({
  title,
  children,
  banner,
  caption,
}: {
  title: string
  children?: React.ReactNode
  banner?: 'vision' | 'tools'
  caption?: string
}) {
  return (
    <div className={'head' + (banner ? ' photo-banner ' + banner + '-banner' : '')}>
      {banner && <img className="cover" src={'/ritanya-' + banner + '.webp'} fetchPriority="high" alt="" />}
      {caption && <span className="banner-caption">{caption}</span>}
      <h1>{title}</h1>
      <div className="actions">{children}</div>
    </div>
  )
}
