import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import net from 'node:net'
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { sign, generateKeyPairSync, randomUUID } from 'node:crypto'
import { hash } from '../server/access.mjs'
import { setTimeout as delay } from 'node:timers/promises'

test(
  'Loopback In-Sight transport, licensed sessions, roles, audit, duplicate protection and isolation',
  { timeout: 16000 },
  async (t) => {
    const listener = net.createServer()
    t.after(() => listener.close())
    listener.listen(0, '127.0.0.1')
    await once(listener, 'listening')
    const camera = once(listener, 'connection')
    const dir = mkdtempSync(join(tmpdir(), 'rqc-system-'))
    function fixture(k, data) {
      const path = join(dir, k)
      writeFileSync(path, data)
      return path
    }
    const { privateKey, publicKey } = generateKeyPairSync('ed25519')
    const payload = JSON.stringify({
      id: 'TEST-1',
      holder: 'Mock factory',
      product: 'ritanya-qc',
      until: Date.now() + 90000,
    })
    const password = randomUUID()
    const users = ['admin', 'inspector', 'viewer'].map((role) => ({ name: role, role, hash: hash(password) }))
    const port = 42000 + Math.floor(Math.random() * 5000)
    const child = spawn(process.execPath, ['server/main.mjs'], {
      windowsHide: true,
      env: {
        ...process.env,
        RQC_MODE: 'enterprise',
        RQC_DATA: dir,
        PORT: port,
        RQC_CAMERA_HOST: '127.0.0.1',
        RQC_CAMERA_PORT: listener.address().port,
        RQC_CAMERA_SITE: 'dhaka',
        RQC_LICENSE: fixture(
          'test.lic',
          JSON.stringify({
            payload,
            signature: sign(null, Buffer.from(payload), privateKey).toString('base64'),
          }),
        ),
        RQC_PUBLIC_KEY: fixture('public.pem', publicKey.export({ type: 'spki', format: 'pem' })),
        RQC_USERS: fixture('users.json', JSON.stringify(users)),
      },
    })
    t.after(() => child.kill())
    await once(child.stdout, 'data', { signal: AbortSignal.timeout(6000) })
    const [socket] = await camera
    t.after(() => socket.destroy())
    const request = (route, auth = '', data = null, site = 'dhaka') =>
      fetch('http://127.0.0.1:' + port + '/api/' + route + '?site=' + site, {
        headers: { cookie: auth, 'X-Ritanya': '1', 'Content-Type': 'application/json' },
        method: data ? 'POST' : 'GET',
        body: data ? JSON.stringify(data) : undefined,
      })
    async function login(name) {
      const r = await request('login', '', { name, password })
      assert.equal(r.status, 200)
      return r.headers.get('set-cookie').split(';')[0]
    }
    assert.equal((await request('state')).status, 401)
    assert.equal((await request('login', '', { name: 'admin', password: 'bad' })).status, 401)
    const admin = await login('admin'),
      viewer = await login('viewer'),
      inspector = await login('inspector')
    const fail = 'RQC1|SN00452|PO-9012|03|inline|FAIL|stitch|DS-01\r\n'
    socket.write(fail.slice(0, 7))
    await delay(15)
    socket.write(fail.slice(7) + fail + 'bad input\r\nRQC1|SN00453|PO-9012|03|inline|PASS|none|DS-01\r\n')
    let state
    for (let i = 0; i < 25; i++) {
      state = await (await request('state', admin)).json()
      if (state.records.length === 2) break
      await delay(50)
    }
    assert.equal(state.demo, false)
    assert.equal(state.records.length, 2)
    assert.equal(state.camera.received, 2)
    assert.equal(state.camera.rejected, 1)
    assert.equal(state.log.length, 2)
    assert.equal((await (await request('state', viewer)).json()).log.length, 0)
    assert.equal((await (await request('state', admin, null, 'la')).json()).records.length, 0)
    const id = state.records.find((r) => r.status === 'fail').id
    const resolution = { id, note: 'Rechecked and isolated' }
    assert.equal((await request('resolve', viewer, resolution)).status, 403)
    assert.equal((await request('resolve', inspector, resolution)).status, 200)
    assert.equal((await request('resolve', inspector, resolution)).status, 409)
    const current = await (await request('state', admin)).json()
    assert.equal(current.log.length, 3)
    assert.equal(current.records.find((r) => r.id === id).status, 'fail')
    assert.equal(current.records.find((r) => r.id === id).resolution.actor, 'inspector')
    await request('logout', admin, {})
    assert.equal((await request('state', admin)).status, 401)
  },
)
