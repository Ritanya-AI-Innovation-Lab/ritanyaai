import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sign, generateKeyPairSync } from 'node:crypto'
import { screen } from '../src/screen.mjs'
import { inspection, decideAudit } from '../server/rules.mjs'
import { parseResult } from '../server/cognex.mjs'
import { verifyLicense, matches, hash } from '../server/access.mjs'
const audit = {
  lot: 1200,
  sample: 80,
  plan: 'QC-1',
  produced: 90,
  packed: 80,
  cartons: 40,
  draw: 2,
  ids: [1, 5],
  major: 5,
  minor: 7,
  critical: 0,
  maxMajor: 5,
  maxMinor: 7,
}
test('Buyer plan, production gate, unique carton draw and critical overrides', () => {
  assert.equal(decideAudit(audit), 'pass')
  for (const change of [{ critical: 1 }, { major: 6 }, { minor: 8 }])
    assert.equal(decideAudit({ ...audit, ...change }), 'fail')
  for (const change of [
    { ids: [1, 1] },
    { sample: 12, major: 8 },
    { packed: 79 },
    { produced: 79 },
    { packed: 92 },
    { plan: '' },
    { sample: 1201 },
    { major: -1 },
  ])
    assert.throws(() => decideAudit({ ...audit, ...change }))
})
const base = {
  kind: 'manual',
  site: 'dhaka',
  line: 2,
  gate: 'end',
  po: 'PO-01',
  style: 'Polo',
  qty: 1,
  counts: [0, 0, 0, 0, 0],
  notes: '',
  status: 'pass',
  checks: Array(8).fill('pass'),
}
test('Server enforces check outcomes, calculated audit and source boundaries', () => {
  assert.equal(inspection(base).status, 'pass')
  for (const change of [
    { kind: 'cognex' },
    { checks: Array(8).fill('fail') },
    { status: 'fail' },
    { po: '=SUM()' },
    { checks: Array(8).fill('na') },
    { kind: 'audit', gate: 'final', qty: 80, audit: { ...audit, critical: 1 }, counts: [0, 0, 0, 0, 13] },
  ])
    assert.throws(() => inspection({ ...base, ...change }))
})
test('In-Sight custom message schema rejects inconsistent and unknown outcomes', () => {
  const line = 'RQC1|SN00452|PO-9012|03|inline|FAIL|stitch|DS-01'
  const { event, row } = parseResult(line, 'dhaka')
  assert.equal(event, 'SN00452')
  assert.equal(row.kind, 'cognex')
  assert.equal(row.status, 'fail')
  assert.deepEqual(row.counts, [1, 0, 0, 0, 0])
  for (const invalid of [
    line + '|extra',
    line.replace('FAIL', 'PASS'),
    line.replace('03', '10'),
    line.replace('stitch', 'unknown'),
    line.replace('FAIL', 'OK'),
  ])
    assert.throws(() => parseResult(invalid, 'dhaka'))
})
test('Signed license, expiration, tamper rejection and password verification', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  function make(until) {
    const payload = JSON.stringify({ id: 'RIT-1', holder: 'QA Lab', product: 'ritanya-qc', until })
    return JSON.stringify({
      payload,
      signature: sign(null, Buffer.from(payload), privateKey).toString('base64'),
    })
  }
  const good = make(Date.now() + 120000)
  assert.equal(verifyLicense(publicKey, good).holder, 'QA Lab')
  assert.throws(() => verifyLicense(publicKey, good.replace('QA Lab', 'QA LLC')))
  assert.throws(() => verifyLicense(publicKey, make(Date.now() - 60000)))
  const example = hash('local use example')
  assert.equal(matches('invalid', example), false)
  assert.equal(matches('local use example', example), true)
})
test('Reference k-NN suppresses identical material and detects a localized bright change', () => {
  const clean = new Uint8ClampedArray(256 * 256 * 4).fill(95)
  const dirty = clean.slice()
  for (let y = 116; y < 132; y++)
    for (let x = 98; x < 114; x++) dirty.fill(210, 4 * (y * 256 + x), 4 * (y * 256 + x + 1))
  assert.deepEqual(screen(clean, 256, 256, clean), [])
  assert.ok(
    screen(dirty, 256, 256, clean).some(
      (b) => b.x < 0.42 && b.x + b.w > 0.42 && b.y < 0.48 && b.y + b.h > 0.48,
    ),
  )
})
test('Reference-free screening detects a dark spot on textured fabric', () => {
  const fabric = new Uint8ClampedArray(320 * 192 * 4)
  for (let y = 0; y < 192; y++)
    for (let x = 0; x < 320; x++) {
      const i = 4 * (y * 320 + x),
        v = ((x - 132) ** 2 + (y - 84) ** 2 < 64 ? 33 : 82) + (x % 3) + (y % 3)
      fabric[i] = v - 15
      fabric[i + 1] = v
      fabric[i + 2] = v + 20
      fabric[i + 3] = 255
    }
  assert.ok(
    screen(fabric, 320, 192).some(
      (b) => b.x < 132 / 320 && b.x + b.w > 132 / 320 && b.y < 84 / 192 && b.y + b.h > 84 / 192,
    ),
  )
})
