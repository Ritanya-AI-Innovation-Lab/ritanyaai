import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sampling, calculateTool, inlineDhu, bundleInfo, parts } from '../server/factory.mjs'
import { decideAudit, inspection } from '../server/rules.mjs'

test('AQL reference is independently verified and requires a buyer plan and zero critical units', () => {
  const suggested = sampling('2400', 'GII', 2.5, 4)
  assert.deepEqual(suggested, {
    lot: 2400,
    sample: 125,
    maxMajor: 7,
    maxMinor: 10,
    reference: { level: 'GII', majorAql: 2.5, minorAql: 4, letter: 'K' },
  })
  assert.deepEqual(calculateTool('aql', { lot: '2400', level: 'GII', major: '2.5', minor: '4' }), {
    sample: 125,
    letter: 'K',
    majorLimit: '7 / 8',
    minorLimit: '10 / 11',
    criticalLimit: '0 / 1',
  })
  const audit = {
    ...suggested,
    produced: 100,
    packed: 95,
    plan: 'PLAN-03',
    cartons: 12,
    draw: 2,
    ids: [1, 9],
    major: 7,
    minor: 10,
    critical: 0,
  }
  assert.equal(decideAudit(audit), 'pass')
  for (const change of [{ major: 8 }, { minor: 11 }, { critical: 1 }])
    assert.equal(decideAudit({ ...audit, ...change }), 'fail')
  for (const change of [
    { maxMajor: 10 },
    { maxMinor: 11 },
    { sample: 126 },
    { reference: { ...audit.reference, letter: 'X' } },
    { reference: null },
    { plan: '' },
  ]) {
    assert.throws(() => decideAudit({ ...audit, ...change }))
  }
  for (const args of [
    [1, 'GII', 2.5, 4],
    [2400, 'GII', 4, 2.5],
    [2400, 'GII', 1.2, 4],
    [2400, 'other', 2.5, 4],
  ])
    assert.throws(() => sampling(...args))
  assert.equal(sampling(2, 'GII', 2.5, 4).sample, 2)
})

test('DHU weights the in-line quantity and counts every defect, including multiple defects per piece', () => {
  const rows = [
    { gate: 'inline', qty: 1, counts: [1, 0, 1, 0, 0] },
    { gate: 'inline', qty: 99, counts: [0, 1, 0, 1, 0] },
    { gate: 'end', qty: 123, counts: [5, 1, 0, 0, 0] },
    { kind: 'audit', gate: 'final', qty: 52, counts: [0, 0, 0, 0, 8] },
  ]
  assert.equal(inlineDhu([]).dhu, null)
  assert.equal(inlineDhu(rows.slice(0, 1)).dhu, 200)
  assert.deepEqual(inlineDhu(rows), { garmentsInspected: 100, defectsFound: 4, dhu: 4 })
  assert.equal(calculateTool('dhu', { found: '35', inspected: '250' }).grade, 'ACCEPTABLE')
  assert.equal(calculateTool('dhu', { found: '0', inspected: '3' }).dhu, 0)
  for (const inspected of [0, NaN, '', ' ', 1.1])
    assert.throws(() => calculateTool('dhu', { found: 5, inspected }))
})

test('SMV and efficiency use seconds, minutes, hours and percent in their respective inputs', () => {
  const params = { time: 720, allowance: 15, rating: 100, target: 80 }
  const result = calculateTool('smv', params)
  assert.equal(result.smv.toFixed(1), '13.8')
  assert.equal(result.hourly, 3)
  assert.equal(result.basic, 12)
  assert.throws(() => calculateTool('smv', { ...params, allowance: 101 }))
  const shift = { workers: 25, output: 640, sam: 15, hours: 8, target: 85 }
  assert.deepEqual(calculateTool('line', shift), {
    efficiency: 80,
    goal: 680,
    remaining: 40,
    available: 12000,
  })
  assert.throws(() => calculateTool('line', { ...shift, workers: 0 }))
})

test('Knit and woven consumption add wastage once and keep mass and length separate', () => {
  const knit = calculateTool('fabric', {
    method: 'knit',
    length: 70,
    chest: 56,
    sleeve: 22,
    width: 22,
    gsm: 180,
    waste: 8,
  })
  assert.equal(knit.weight.toFixed(2), '190.05')
  assert.equal(knit.dozenKg.toFixed(3), '2.281')
  const woven = calculateTool('fabric', { method: 'woven', marker: 9, pieces: 6, waste: 8 })
  assert.equal(woven.metres, 1.62)
  assert.equal(woven.dozenM, 19.44)
  assert.throws(() => calculateTool('fabric', { method: 'woven', marker: 9, pieces: 0, waste: 8 }))
})

test('CMT and piece-rate estimates apply the correct efficiency and quality scale', () => {
  const params = { sam: 15, cpm: 0.1, target: 75, trims: 0.25, pack: 0.1 }
  const cmt = calculateTool('cmt', params)
  assert.equal(cmt.cost, 2.35)
  assert.equal(cmt.dozenCost.toFixed(2), '28.20')
  assert.throws(() => calculateTool('cmt', { ...params, target: 0 }))
  assert.deepEqual(calculateTool('piece', { pieces: 250, rate: 3, efficiency: 100, quality: 95 }), {
    estimate: 787.5,
    base: 750,
    bonus: 37.5,
    deduction: 0,
  })
  assert.equal(calculateTool('piece', { pieces: 250, rate: 3, efficiency: 100, quality: 85 }).deduction, 37.5)
})

test('Bundle IDs round trip for all components, including left/right sleeves, and persist on inspections', () => {
  const spec = { style: 's27', lot: '8082', color: 'blue', size: 'M', serial: '1', part: 'FRT' }
  const manual = {
    kind: 'manual',
    site: 'dhaka',
    line: 1,
    gate: 'inline',
    po: 'P01',
    style: 'S27',
    qty: 2,
    counts: [0, 0, 0, 0, 0],
    notes: '',
    status: 'pass',
    checks: Array(8).fill('pass'),
  }
  for (const part of parts) {
    const { bundleId } = calculateTool('bundle', { ...spec, part })
    assert.equal(bundleId, 'S27-8082-BLUE-M-001-' + part)
    assert.equal(bundleInfo(bundleId).component, part)
    assert.equal(inspection({ ...manual, bundleId }).bundleId, bundleId)
  }
  for (const id of ['abc', 'S27-8082-BLUE-M-000-FRT', 'S27-8082-BLUE-M-001-XYZ', 'S27-8082-BLUE-M-01-FRT'])
    assert.throws(() => inspection({ ...manual, bundleId: id }))
  for (const change of [{ serial: '1.1' }, { serial: '0' }, { style: 'a!a' }, { color: '123456789' }])
    assert.throws(() => calculateTool('bundle', { ...spec, ...change }))
})
