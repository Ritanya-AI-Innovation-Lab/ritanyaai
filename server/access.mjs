import { scryptSync, randomBytes, verify, timingSafeEqual, generateKeyPairSync, sign } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { validId } from './rules.mjs'
export function hash(password, salt = randomBytes(16).toString('hex')) {
  return salt + ':' + scryptSync(password, salt, 64, { N: 32768, maxmem: 64 * 1024 * 1024 }).toString('hex')
}
export function matches(password, stored) {
  const result = hash(password, stored.split(':')[0])
  return result.length === stored.length && timingSafeEqual(Buffer.from(result), Buffer.from(stored))
}
export function verifyLicense(key, token) {
  const { payload, signature } = JSON.parse(token)
  if (!verify(null, Buffer.from(payload), key, Buffer.from(signature, 'base64')))
    throw Error('Invalid license signature')
  const info = JSON.parse(payload)
  if (
    !validId(info.id) ||
    info.product !== 'ritanya-qc' ||
    !info.holder ||
    !Number.isFinite(info.until) ||
    info.until <= Date.now()
  )
    throw Error('Invalid or expired license')
  return info
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [op, a, b, c, d, e] = process.argv.slice(2)
  const out = (path, s) => writeFileSync(path, s, { flag: 'wx', mode: 0o600 })
  if (op === 'keys') {
    const { privateKey, publicKey } = generateKeyPairSync('ed25519')
    out(a, privateKey.export({ type: 'pkcs8', format: 'pem' }))
    out(b, publicKey.export({ type: 'spki', format: 'pem' }))
  } else if (op === 'issue') {
    const payload = JSON.stringify({ product: 'ritanya-qc', id: b, holder: c, until: Date.parse(d) })
    if (!validId(b) || !c || !(Date.parse(d) > Date.now())) throw Error('Check ID, holder or expiry')
    out(
      e,
      JSON.stringify({
        payload,
        signature: sign(null, Buffer.from(payload), readFileSync(a)).toString('base64'),
      }),
    )
  } else if (op === 'user') {
    const password = readFileSync(0, 'utf8').trimEnd()
    if (!validId(a) || !['admin', 'inspector', 'viewer'].includes(b) || password.length < 14)
      throw Error('Check user, role or password (14+ characters)')
    console.log(JSON.stringify({ name: a, role: b, hash: hash(password) }))
  } else throw Error('Use keys, issue or user. See README.')
}
