import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { generateKeyPairSync, sign, randomUUID } from 'node:crypto'
import { matches } from '../server/access.mjs'
import { localLicensing } from '../desktop/licensing.mjs'

const { publicKey, privateKey } = generateKeyPairSync('ed25519')
const account = { name: 'Factory-1', password: randomUUID() }
function issue(overrides = {}, key = privateKey) {
  const payload = JSON.stringify({
    id: 'PLANT-22',
    product: 'ritanya-qc',
    holder: 'Test plant',
    until: Date.now() + 500000,
    ...overrides,
  })
  return JSON.stringify({ payload, signature: sign(null, Buffer.from(payload), key).toString('base64') })
}
const temp = () => mkdtempSync(join(tmpdir(), 'rqc-desktop-'))

test('Desktop activation requires a signed license and a first administrator', () => {
  const dir = temp(),
    store = localLicensing(dir, publicKey)
  assert.deepEqual(store.current(), { locked: true, reason: 'missing' })
  for (const license of [
    issue({ until: 1 }),
    issue({ id: '../path' }),
    issue({ id: 'NUL' }),
    issue({ product: 'other' }),
    issue({}, generateKeyPairSync('ed25519').privateKey),
    issue().replace('Test plant', 'Changed'),
  ]) {
    assert.throws(() => store.activate(license, account))
  }
  const license = issue()
  assert.throws(() => store.activate(license, { name: 'operator', password: 'short' }))
  assert.equal(existsSync(join(dir, 'enterprise.lic')), false)
  const result = store.activate(license, account)
  assert.equal(result.locked, false)
  assert.equal(result.info.id, 'PLANT-22')
  const users = readFileSync(result.users, 'utf8')
  assert(!users.includes(account.password))
  assert(matches(account.password, JSON.parse(users)[0].hash))
  assert.equal(JSON.parse(users)[0].role, 'admin')
  assert.equal(localLicensing(dir, publicKey).current().locked, false)
})
test('Renewal preserves accounts, isolates new license IDs and locks invalid replacements', () => {
  const dir = temp(),
    store = localLicensing(dir, publicKey)
  const first = store.activate(issue(), account)
  const before = readFileSync(first.users, 'utf8')
  assert.throws(() => store.activate(issue({ until: 0 })))
  assert.equal(store.current().locked, false)
  const renewal = store.activate(issue({ until: Date.now() + 900000 }), {
    name: 'replacement',
    password: randomUUID(),
  })
  assert.equal(renewal.users, first.users)
  assert.equal(readFileSync(renewal.users, 'utf8'), before)
  assert.throws(() => store.activate(issue({ id: 'PLANT-23' })))
  assert.equal(store.current().info.id, 'PLANT-22')
  const next = store.activate(issue({ id: 'PLANT-23' }), account)
  assert.notEqual(next.users, first.users)
  writeFileSync(next.entitlement, 'not a license')
  assert.deepEqual(store.current(), { locked: true, reason: 'invalid' })
  assert.equal(readFileSync(renewal.users, 'utf8'), before)
})
test('A desktop license import rejects oversized files and directories', () => {
  const dir = temp(),
    store = localLicensing(dir, publicKey),
    file = join(dir, 'test.lic')
  writeFileSync(file, 'x'.repeat(16385))
  assert.throws(() => store.read(file))
  assert.throws(() => store.read(dir))
  writeFileSync(file, issue())
  assert.equal(store.read(file).info.registered, false)
})
