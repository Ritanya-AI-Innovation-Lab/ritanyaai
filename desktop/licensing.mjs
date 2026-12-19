import { existsSync, readFileSync, mkdirSync, writeFileSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { hash, verifyLicense } from '../server/access.mjs'
import { validId } from '../server/rules.mjs'

export function atomicWrite(path, data) {
  const scratch = path + '.' + randomUUID() + '.tmp'
  writeFileSync(scratch, data, { flag: 'wx', mode: 0o600 })
  renameSync(scratch, path)
}

export function localLicensing(directory, publicKey) {
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const entitlement = join(directory, 'enterprise.lic')
  const usersFor = (id) => join(directory, 'accounts-' + id + '.json')
  function validate(token) {
    const info = verifyLicense(publicKey, token)
    if (
      typeof info.holder !== 'string' ||
      info.holder.length > 256 ||
      !info.holder.trim() ||
      info.id.toLowerCase() === 'evaluation' ||
      /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(info.id)
    )
      throw Error('Invalid license file')
    return { holder: info.holder, id: info.id, until: info.until, registered: existsSync(usersFor(info.id)) }
  }
  function read(file) {
    const stats = statSync(file)
    if (!stats.isFile() || stats.size > 16384) throw Error('Invalid license file')
    const token = readFileSync(file, 'utf8')
    return { info: validate(token), token }
  }
  function current() {
    if (!existsSync(entitlement)) return { locked: true, reason: 'missing' }
    try {
      const { info } = read(entitlement)
      if (!info.registered) return { locked: true, reason: 'accounts' }
      return { locked: false, info, entitlement, users: usersFor(info.id) }
    } catch {
      return { locked: true, reason: 'invalid' }
    }
  }
  function activate(token, credentials) {
    // Check again at commit, including expiration and the previous account file.
    const info = validate(token)
    if (!info.registered) {
      const { name, password } = credentials || {}
      if (
        !validId(name) ||
        typeof password !== 'string' ||
        password.length < 14 ||
        password.length > 300 ||
        !password.trim()
      )
        throw Error('Invalid credentials')
      writeFileSync(usersFor(info.id), JSON.stringify([{ name, role: 'admin', hash: hash(password) }]), {
        flag: 'wx',
        mode: 0o600,
      })
    }
    atomicWrite(entitlement, token)
    return current()
  }
  return { read, current, activate }
}
