import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { randomBytes, randomUUID, createHash } from 'node:crypto'
import { readFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { serveAsset, headers } from './web.mjs'
import { verifyLicense, matches } from './access.mjs'
import { inspection, sites, validId } from './rules.mjs'
import { ask, library } from './knowledge.mjs'
import { atlas, targets, ticket } from './connections.mjs'
import { bridge } from './cognex.mjs'

const env = process.env,
  port = Number(env.PORT || 4181)
const demo = !env.RQC_LICENSE
if ((env.RQC_MODE === 'enterprise' || env.RQC_USERS || env.RQC_PUBLIC_KEY || env.RQC_EXTERNAL_HOST) && demo)
  throw Error('Enterprise license required')
const license = demo
  ? null
  : verifyLicense(readFileSync(env.RQC_PUBLIC_KEY), readFileSync(env.RQC_LICENSE, 'utf8'))
const users = demo ? [] : JSON.parse(readFileSync(env.RQC_USERS, 'utf8'))
if (
  !Array.isArray(users) ||
  (!demo && !users.some((u) => u.role === 'admin')) ||
  users.some((u) => !validId(u.name) || !['admin', 'inspector', 'viewer'].includes(u.role) || !u.hash) ||
  new Set(users.map((u) => u.name)).size !== users.length
)
  throw Error('Invalid user configuration')
const dir = env.RQC_DATA || 'data'
mkdirSync(dir, { recursive: true, mode: 0o700 })
const db = new DatabaseSync(join(dir, demo ? 'evaluation.db' : license.id + '.db'))
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY,site TEXT,ts INTEGER,body TEXT,photo BLOB,source TEXT UNIQUE,resolution TEXT);
CREATE INDEX IF NOT EXISTS bysite ON records(site,ts);
CREATE TABLE IF NOT EXISTS outbox(id TEXT PRIMARY KEY,version INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS tickets(id TEXT,provider TEXT,url TEXT,PRIMARY KEY(id,provider));
CREATE TABLE IF NOT EXISTS log(seq INTEGER PRIMARY KEY,site TEXT,event TEXT,digest TEXT);
`)
const corpus = library(env.RQC_SOP_FILE)
if (env.RQC_ASSISTANT_URL && (!env.RQC_SERVICE_TOKEN || env.RQC_SERVICE_TOKEN.length < 32))
  throw Error('Missing assistant credential')
const syncState = atlas(db, license, env)
const destinations = demo ? { github: null, jira: null } : targets(env)
function queue(id) {
  if (syncState.configured)
    db.prepare('INSERT INTO outbox VALUES(?,1) ON CONFLICT(id) DO UPDATE SET version=version+1').run(id)
}
function tx(fn) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const v = fn()
    db.exec('COMMIT')
    return v
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
function log(site, event) {
  const prev = db.prepare('SELECT digest FROM log ORDER BY seq DESC LIMIT 1').get()?.digest || ''
  const msg = JSON.stringify(event)
  db.prepare('INSERT INTO log(site,event,digest) VALUES(?,?,?)').run(
    site,
    msg,
    createHash('sha256')
      .update(prev + msg)
      .digest('hex'),
  )
}
function store(row, actor, photo, source = null) {
  if (license && license.until <= Date.now()) throw Error('expired')
  const id = randomUUID(),
    ts = Date.now(),
    body = JSON.stringify({ ...row, id, ts, actor })
  return tx(() => {
    const ok = db
      .prepare('INSERT OR IGNORE INTO records(id,site,ts,body,photo,source) VALUES(?,?,?,?,?,?)')
      .run(id, row.site, ts, body, photo || null, source).changes
    if (ok) queue(id)
    if (ok)
      log(row.site, {
        id,
        ts,
        actor,
        action: 'create',
        hash: createHash('sha256')
          .update(body)
          .update(photo || '')
          .digest('hex'),
      })
    return ok ? id : null
  })
}
const target = env.RQC_CAMERA_SITE || 'dhaka'
if (!sites.includes(target)) throw Error('Invalid camera site')
const cam = env.RQC_CAMERA_HOST
  ? bridge(
      { host: env.RQC_CAMERA_HOST, port: Number(env.RQC_CAMERA_PORT || 3000), site: target },
      (row, event) => store(row, 'Cognex In-Sight', null, target + ':' + event),
    )
  : null
const sessions = new Map(),
  attempts = new Map()
export function desktopAdministrator(sessionId) {
  const session = sessions.get(sessionId)
  return !!env.RQC_DESKTOP_SECRET && session?.user.role === 'admin' && session.expires > Date.now()
}
const token = () => randomBytes(32).toString('hex')
const siteNames = { dhaka: env.RQC_SITE_1, la: env.RQC_SITE_2 }
export const server = createServer(async (req, res) => {
  const send = (body, code = 200) => {
    res.writeHead(code, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(body))
  }
  const error = (code) => send({ error: code }, code)
  headers(res)
  try {
    if (env.RQC_DESKTOP_SECRET && req.headers['x-ritanya-desktop'] !== env.RQC_DESKTOP_SECRET)
      return error(403)
    const local = req.socket.localPort
    const forwarded = Number(env.RQC_CONTAINER_PORT || local)
    if (
      ![
        'localhost:' + local,
        '127.0.0.1:' + local,
        'localhost:' + forwarded,
        '127.0.0.1:' + forwarded,
        env.RQC_EXTERNAL_HOST,
      ]
        .filter(Boolean)
        .includes(req.headers.host)
    )
      return error(403)
    const url = new URL(req.url, 'http://localhost'),
      p = url.pathname,
      post = req.method === 'POST'
    if (!post && req.method !== 'GET') return error(405)
    if (!p.startsWith('/api/')) {
      return post ? error(404) : serveAsset(p, res)
    }
    if (license && license.until <= Date.now()) return error(402)
    const sid = req.headers.cookie?.match(/(?:^|; *)ritanya=([a-f0-9]{64})/)?.[1]
    const session = sessions.get(sid)
    const user = demo ? { name: 'Demo', role: 'admin' } : session?.expires > Date.now() ? session.user : null
    let data
    if (post) {
      if (
        req.headers['x-ritanya'] !== '1' ||
        !req.headers['content-type']?.startsWith('application/json') ||
        (req.headers.origin &&
          !['http://' + req.headers.host, 'https://' + req.headers.host].includes(req.headers.origin))
      )
        return error(403)
      const chunks = []
      let length = 0
      for await (const chunk of req) {
        length += chunk.length
        if (length > 2500000) return error(413)
        chunks.push(chunk)
      }
      data = JSON.parse(Buffer.concat(chunks).toString())
      if (!data || typeof data !== 'object') return error(400)
    }
    if (p === '/api/login' && post && !demo) {
      const { name, password } = data
      if (!validId(name) || typeof password !== 'string' || password.length > 300) return error(400)
      const account = users.find((u) => u.name === name),
        key = account?.name || '?'
      const tries = (attempts.get(key) || []).filter((t) => Date.now() - t < 60000)
      if (tries.length >= 6) return error(429)
      if (!matches(password, (account || users[0]).hash) || !account) {
        attempts.set(key, [...tries, Date.now()])
        return error(401)
      }
      attempts.delete(key)
      for (const [id, s] of sessions) if (s.expires < Date.now()) sessions.delete(id)
      const id = token()
      sessions.delete(sid)
      sessions.set(id, { user: { name, role: account.role }, expires: Date.now() + 8 * 3600000 })
      res.setHeader(
        'Set-Cookie',
        'ritanya=' +
          id +
          '; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800' +
          (env.RQC_EXTERNAL_HOST ? '; Secure' : ''),
      )
      return send({ ok: true })
    }
    if (!user) return error(401)
    if (post && p === '/api/logout') {
      sessions.delete(sid)
      return send({ ok: true })
    }
    const site = url.searchParams.get('site')
    if (!sites.includes(site)) return error(400)
    if (!post && p === '/api/state') {
      const records = db
        .prepare('SELECT body,resolution FROM records WHERE site=? ORDER BY ts DESC LIMIT 5001')
        .all(site)
      const audit =
        user.role === 'admin'
          ? db
              .prepare('SELECT event,digest FROM log WHERE site=? ORDER BY seq DESC LIMIT 100')
              .all(site)
              .map((r) => ({ ...JSON.parse(r.event), digest: r.digest }))
          : []
      const links = {}
      for (const r of db
        .prepare('SELECT t.* FROM tickets t JOIN records r USING(id) WHERE r.site=?')
        .all(site)) {
        links[r.id] ??= {}
        links[r.id][r.provider] = r.url || 'pending'
      }
      const integrations = {
        destinations,
        links,
        assistant: !!env.RQC_ASSISTANT_URL,
        atlas: { ...syncState, pending: db.prepare('SELECT count(*) n FROM outbox').get().n },
      }
      return send({
        user,
        demo,
        license,
        integrations,
        siteNames,
        camera: site === target ? cam?.status : null,
        log: audit,
        limited: records.length > 5000,
        records: records
          .slice(0, 5000)
          .map((r) => ({ ...JSON.parse(r.body), resolution: JSON.parse(r.resolution) })),
      })
    }
    if (!post && p === '/api/photo') {
      const row = db
        .prepare('SELECT photo FROM records WHERE id=? AND site=?')
        .get(url.searchParams.get('id'), site)
      if (!row?.photo) return error(404)
      res.writeHead(200, { 'Content-Type': 'image/jpeg' })
      res.end(row.photo)
      return
    }
    if (post && p === '/api/ask') {
      const result = await ask(corpus, site, data)
      return result ? send(result) : error(400)
    }
    if (user.role === 'viewer') return error(403)
    if (post && p === '/api/ticket') {
      const { id, provider, confirm } = data
      if (
        user.role !== 'admin' ||
        demo ||
        !['jira', 'github'].includes(provider) ||
        !destinations[provider] ||
        destinations[provider] !== confirm
      )
        return error(403)
      if (!validId(id)) return error(400)
      const record = db
        .prepare('SELECT body FROM records WHERE site=? AND id=? AND resolution IS NULL')
        .get(site, id)
      if (!record || JSON.parse(record.body).status === 'pass') return error(400)
      if (!db.prepare('INSERT OR IGNORE INTO tickets(id,provider) VALUES(?,?)').run(id, provider).changes)
        return error(409)
      try {
        const url = await ticket(provider, JSON.parse(record.body), env)
        tx(() => {
          db.prepare('UPDATE tickets SET url=? WHERE id=? AND provider=?').run(url, id, provider)
          log(site, { id, ts: Date.now(), actor: user.name, action: provider, url })
        })
        return send({ url }, 201)
      } catch {
        return error(502)
      }
    }
    if (post && p === '/api/records') {
      if (data.site !== site) return error(400)
      let row
      try {
        row = inspection(data)
      } catch {
        return error(400)
      }
      return send(
        { id: store(row, user.name, row.media ? Buffer.from(data.image.split(',')[1], 'base64') : null) },
        201,
      )
    }
    if (post && p === '/api/resolve') {
      const { id, note } = data
      if (!validId(id) || typeof note !== 'string' || note.trim().length < 4 || note.length > 800)
        return error(400)
      const row = db.prepare('SELECT body FROM records WHERE id=? AND site=?').get(id, site)
      if (!row || JSON.parse(row.body).status === 'pass') return error(400)
      const event = { id, note, ts: Date.now(), actor: user.name, action: 'resolve' }
      const ok = tx(() => {
        if (
          !db
            .prepare('UPDATE records SET resolution=? WHERE id=? AND resolution IS NULL')
            .run(JSON.stringify(event), id).changes
        )
          return false
        queue(id)
        log(site, event)
        return true
      })
      return ok ? send({ ok: true }) : error(409)
    }
    error(404)
  } catch (e) {
    if (e instanceof SyntaxError) return error(400)
    console.error(e.code || e.name)
    error(500)
  }
})
server.listen(port, env.RQC_CONTAINER === '1' ? '0.0.0.0' : '127.0.0.1', () =>
  console.log(
    'Ritanya QC · http://127.0.0.1:' + server.address().port + ' · ' + (demo ? 'Evaluation' : 'Enterprise'),
  ),
)
