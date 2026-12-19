import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
const sections = []
const pkgs = JSON.parse(readFileSync('package-lock.json')).packages
for (const [path, pkg] of Object.entries(pkgs)) {
  if (!path || pkg.dev || !existsSync(path)) continue
  const file = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'LICENSE-MIT', 'License.txt', 'LICENSE-MIT.txt']
    .map((s) => join(path, s))
    .find((s) => existsSync(s))
  sections.push(
    path.replace('node_modules/', '') +
      ' ' +
      pkg.version +
      '\n' +
      (file ? readFileSync(file, 'utf8') : pkg.license || 'See module distribution'),
  )
}
writeFileSync('THIRD-PARTY.txt', sections.join('\n\n=================\n\n'))
