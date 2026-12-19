import { bundleInfo, sampling } from './factory.mjs'
export const defects = ['stitch', 'stain', 'hole', 'shade', 'other']
export const gates = ['fabric', 'inline', 'end', 'final']
export const sites = ['dhaka', 'la']
export const validId = (s) => typeof s === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,59}$/.test(s)
const count = (n, min, max) => Number.isInteger(n) && n >= min && n <= max
function requireValue(ok) {
  if (!ok) throw new Error('invalid')
}
export function decideAudit(a) {
  requireValue(a && count(a.lot, 1, 1e7) && count(a.produced, 80, 100) && count(a.packed, 80, a.produced))
  requireValue(
    count(a.sample, 1, a.lot) &&
      count(a.cartons, 1, a.lot) &&
      count(a.draw, 1, Math.min(a.cartons, a.sample, 500)),
  )
  requireValue(
    Array.isArray(a.ids) &&
      a.ids.length === a.draw &&
      new Set(a.ids).size === a.draw &&
      a.ids.every((i) => count(i, 1, a.cartons)),
  )
  for (const k of ['major', 'minor', 'critical', 'maxMajor', 'maxMinor'])
    requireValue(count(a[k], 0, a.sample))
  requireValue(a.major + a.minor + a.critical <= a.sample && validId(a.plan))
  if (a.reference !== undefined) {
    requireValue(a.reference && typeof a.reference === 'object')
    const { level, majorAql, minorAql, letter } = a.reference
    const ref = sampling(a.lot, level, majorAql, minorAql)
    requireValue(
      ref.sample === a.sample &&
        ref.maxMajor === a.maxMajor &&
        ref.maxMinor === a.maxMinor &&
        ref.reference.letter === letter,
    )
  }
  return a.critical > 0 || a.major > a.maxMajor || a.minor > a.maxMinor ? 'fail' : 'pass'
}
export function inspection(input, camera = false) {
  const { site, po, line, gate, style, kind, qty, counts, notes, checks, boxes, audit, image, status } = input
  requireValue(sites.includes(site) && validId(po) && count(line, 1, 8) && gates.includes(gate))
  requireValue(
    typeof style === 'string' &&
      style.trim() &&
      style.length <= 100 &&
      typeof notes === 'string' &&
      notes.length <= 1600,
  )
  requireValue(
    (camera ? kind === 'cognex' : ['manual', 'vision', 'audit'].includes(kind)) && count(qty, 1, 1e7),
  )
  requireValue(Array.isArray(counts) && counts.length === 5 && counts.every((n) => count(n, 0, 1e7)))
  const issues = counts.reduce((a, b) => a + b, 0)
  const row = { site, po, line, gate, style, kind, qty, counts, notes, status }
  if (input.bundleId !== undefined) {
    requireValue(!camera && kind !== 'audit' && bundleInfo(input.bundleId))
    row.bundleId = input.bundleId
  }
  if (kind === 'audit') {
    requireValue(
      gate === 'final' &&
        status === decideAudit(audit) &&
        qty === audit.sample &&
        issues === audit.critical + audit.major + audit.minor,
    )
    row.audit = audit
  } else {
    requireValue(['pass', 'review', 'fail'].includes(status))
    requireValue(status === 'review' || (status === 'pass' ? issues === 0 : issues > 0))
  }
  if (kind === 'manual') {
    requireValue(
      Array.isArray(checks) &&
        checks.length === 8 &&
        checks.every((c) => ['pass', 'fail', 'na'].includes(c)) &&
        checks.some((c) => c !== 'na'),
    )
    requireValue(!checks.includes('fail') || (status === 'fail' && issues >= 1))
    row.checks = checks
  }
  if (kind === 'vision') {
    requireValue(
      qty === 1 &&
        typeof image === 'string' &&
        image.length < 2400000 &&
        /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/=]+$/.test(image),
    )
    requireValue(
      Array.isArray(boxes) &&
        boxes.length <= 10 &&
        boxes.every(
          (b) =>
            defects.includes(b.type) &&
            ['x', 'y', 'w', 'h', 'score'].every((k) => Number.isFinite(b[k]) && b[k] >= 0 && b[k] <= 1),
        ),
    )
    requireValue(status !== 'pass' || boxes.length === 0 || notes.trim().length >= 4)
    row.boxes = boxes
    row.media = true
    row.reference = !!input.reference
  }
  return row
}
