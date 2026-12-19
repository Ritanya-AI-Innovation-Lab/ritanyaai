// Scan ERP's MIT libraries run locally. The same normalisation is used by the UI and the API.
import { calculateGarmentInspection, VALID_AQLS, VALID_LEVELS } from 'garment-aql-calculator'
import { calculateDHU, classifyDHU } from 'garment-dhu-calculator'
import { calculateSMV, calculateHourlyCapacity } from 'garment-smv-calculator'
import { calculateEfficiency, calculateTargetOutput } from 'garment-line-efficiency'
import { calculateKnitConsumption, calculateWovenConsumption } from 'garment-fabric-consumption'
import { calculateCMTCost } from 'garment-cmt-cost'
import { calculatePieceRate } from 'garment-piece-rate'
import { generateBundleId, parseBundleId } from 'garment-bundle-id'

export const levels = VALID_LEVELS
export const aqlValues = VALID_AQLS
export const parts = ['FRT', 'BK', 'SLV', 'SLV-L', 'SLV-R', 'CLR', 'PKT', 'CUFF', 'YKE']

function check(ok) {
  if (!ok) throw new RangeError('invalid input')
}
function number(value, minimum = 0, maximum = 1e7, integer = false) {
  check(typeof value === 'number' || (typeof value === 'string' && value.trim() !== ''))
  const n = Number(value)
  check(Number.isFinite(n) && n >= minimum && n <= maximum && (!integer || Number.isSafeInteger(n)))
  return n
}
const count = (v, min = 1) => number(v, min, 1e7, true)
const positive = (v) => number(v, 0.000001)
const percent = (v) => number(v, 0.000001, 100)
export function sampling(lot, level, majorAql, minorAql) {
  const lotSize = count(lot, 2)
  check(
    levels.includes(level) &&
      aqlValues.includes(majorAql) &&
      aqlValues.includes(minorAql) &&
      majorAql <= minorAql,
  )
  const { major, minor } = calculateGarmentInspection({
    lotSize,
    inspectionLevel: level,
    majorAQL: majorAql,
    minorAQL: minorAql,
  })
  check(major.sampleSize <= lotSize && major.sampleSize === minor.sampleSize)
  // Critical acceptance is fixed at zero by Ritanya policy, irrespective of library defaults.
  return {
    lot: lotSize,
    sample: major.sampleSize,
    maxMajor: major.acceptNumber,
    maxMinor: minor.acceptNumber,
    reference: { level, majorAql, minorAql, letter: major.codeLetter },
  }
}
export function bundleInfo(id) {
  if (
    typeof id !== 'string' ||
    !/^[A-Z0-9]{1,20}-[A-Z0-9]{1,20}-[A-Z0-9]{1,8}-[A-Z0-9]{1,8}-[0-9]{3,7}-[A-Z-]{2,6}$/.test(id)
  )
    return null
  const parsed = parseBundleId(id)
  if (
    !parsed ||
    !parts.includes(parsed.component) ||
    parsed.bundleNumber < 1 ||
    generateBundleId(parsed) !== id
  )
    return null
  return parsed
}
function tag(v, max) {
  check(typeof v === 'string' && /^[A-Za-z0-9]+$/.test(v) && v.length <= max)
  return v.toUpperCase()
}
export function bundle(v) {
  check(parts.includes(v.part))
  const id = generateBundleId({
    style: tag(v.style, 20),
    lot: tag(v.lot, 20),
    size: tag(v.size, 8),
    color: tag(v.color, 8),
    component: v.part,
    bundleNumber: number(v.serial, 1, 9999999, true),
  })
  check(bundleInfo(id))
  return id
}
export function inlineDhu(rows) {
  let garmentsInspected = 0,
    defectsFound = 0
  for (const r of rows) {
    if (r.kind === 'audit' || r.gate !== 'inline') continue
    garmentsInspected += r.qty
    defectsFound += r.counts.reduce((sum, n) => sum + n, 0)
  }
  return {
    garmentsInspected,
    defectsFound,
    dhu: garmentsInspected ? calculateDHU({ defectsFound, garmentsInspected }) : null,
  }
}
export function calculateTool(key, v) {
  switch (key) {
    case 'aql': {
      const p = sampling(v.lot, v.level, Number(v.major), Number(v.minor))
      return {
        sample: p.sample,
        letter: p.reference.letter,
        majorLimit: p.maxMajor + ' / ' + (p.maxMajor + 1),
        minorLimit: p.maxMinor + ' / ' + (p.maxMinor + 1),
        criticalLimit: '0 / 1',
      }
    }
    case 'dhu': {
      const inspected = count(v.inspected),
        found = count(v.found, 0)
      const dhu = calculateDHU({ defectsFound: found, garmentsInspected: inspected })
      return { dhu, grade: classifyDHU(dhu), found, inspected }
    }
    case 'smv': {
      const time = positive(v.time),
        rating = positive(v.rating) / 100,
        allowance = number(v.allowance, 0, 100) / 100
      const smv = calculateSMV({
        observedTimeSeconds: time,
        performanceRating: rating,
        allowancePercent: allowance,
      })
      return {
        smv,
        basic: (time / 60) * rating,
        hourly: calculateHourlyCapacity({ smvMinutes: smv, efficiencyPercent: percent(v.target) }),
      }
    }
    case 'line': {
      const params = { workers: count(v.workers), hours: number(v.hours, 0.001, 24), sam: positive(v.sam) }
      const output = count(v.output, 0)
      const goal = Math.floor(calculateTargetOutput({ ...params, efficiency: percent(v.target) }))
      return {
        efficiency: calculateEfficiency({ ...params, output }),
        goal,
        remaining: Math.max(0, goal - output),
        available: params.hours * 60 * params.workers,
      }
    }
    case 'fabric': {
      const wastagePercent = number(v.waste, 0, 100)
      if (v.method === 'knit') {
        const r = calculateKnitConsumption({
          bodyLength: positive(v.length),
          chest: positive(v.chest),
          sleeveLength: positive(v.sleeve),
          sleeveWidth: positive(v.width),
          gsm: positive(v.gsm),
          wastagePercent,
        })
        return { weight: r.perGarmentG, dozenKg: r.perDozenKg, lossG: r.wastageG }
      }
      check(v.method === 'woven')
      const r = calculateWovenConsumption({
        markerLength: positive(v.marker),
        piecesPerMarker: count(v.pieces),
        wastagePercent,
      })
      return { metres: r.perGarmentM, dozenM: r.perDozenM, lossM: r.wastageM }
    }
    case 'cmt': {
      const r = calculateCMTCost({
        sam: positive(v.sam),
        cpm: positive(v.cpm),
        efficiency: percent(v.target) / 100,
        trims: number(v.trims),
        packaging: number(v.pack),
      })
      return { cost: r.cmtCost, making: r.makingCost, dozenCost: r.perDozenCmt }
    }
    case 'piece': {
      const r = calculatePieceRate({
        pieces: count(v.pieces, 0),
        ratePerPiece: positive(v.rate),
        efficiencyPercent: number(v.efficiency, 0, 1000),
        qualityScore: number(v.quality, 0, 100),
      })
      return {
        estimate: r.gross,
        base: r.breakdown.base,
        bonus: r.breakdown.efficiencyBonus,
        deduction: r.breakdown.qualityPenalty,
      }
    }
    case 'bundle':
      return { bundleId: bundle(v) }
    default:
      throw Error('unknown tool')
  }
}
