import { mkdtempSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { localLicensing } from '../desktop/licensing.mjs'
const binary = process.argv[2]
const entitlement = process.argv[3]
if (!binary) throw Error('Pass the packaged executable path and optionally an internal test license')
const profile = mkdtempSync(join(tmpdir(), 'ritanya-qc-smoke-'))
function test(extra = []) {
  const result = spawnSync(binary, ['--user-data-dir=' + profile, '--rqc-smoke', ...extra], {
    windowsHide: true,
    timeout: 45000,
    stdio: 'inherit',
  })
  if (result.error || result.status !== 0)
    throw result.error || Error('Smoke check failed with ' + result.status)
}
test()
if (entitlement) {
  const store = localLicensing(join(profile, 'quality'), readFileSync('desktop/issuer.pub'))
  const { token } = store.read(entitlement)
  store.activate(token, { name: 'pilot', password: randomBytes(28).toString('hex') })
  test(['--expect-login'])
}
console.log('Packaged desktop smoke passed')
