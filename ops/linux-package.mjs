import { cpSync, copyFileSync, readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs'
import { join, basename } from 'node:path'
import { create, list } from 'tar'
import assert from 'node:assert/strict'

const version = JSON.parse(readFileSync('package.json', 'utf8')).version
const output = 'desktop-release/linux'
const source = join(output, 'linux-unpacked')
const staged = mkdtempSync(join(output, 'bundle-'))
const app = join(staged, 'ritanya-qc')
const file = join(output, 'Ritanya-QC-' + version + '-linux-x64.tar.gz')
mkdirSync(app)
cpSync(source, join(app, 'app'), { recursive: true })
copyFileSync('desktop/icon.png', join(app, 'app/icon.png'))
writeFileSync(join(app, 'install.sh'), readFileSync('desktop/install.sh', 'utf8').replaceAll('\r\n', '\n'))
const bins = ['ritanya-qc', 'chrome-sandbox', 'chrome_crashpad_handler', 'install.sh']
await create(
  {
    file,
    cwd: staged,
    portable: true,
    gzip: { level: 6 },
    onWriteEntry(entry) {
      const exec = entry.type === 'Directory' || bins.includes(basename(entry.path))
      entry.stat.mode = (entry.stat.mode & ~0o7777) | (exec ? 0o755 : 0o644)
    },
  },
  ['ritanya-qc'],
)
const members = new Map()
await list({ file, onReadEntry: (entry) => members.set(entry.path, entry.mode) })
for (const bin of bins)
  assert.equal(members.get('ritanya-qc/' + (bin === 'install.sh' ? '' : 'app/') + bin), 0o755)
assert(members.has('ritanya-qc/app/resources/app.asar'))
assert(![...members.keys()].some((k) => /\.(lic|pem|db|token)$/.test(k)))
console.log(file, members.size, 'files and directories verified')
