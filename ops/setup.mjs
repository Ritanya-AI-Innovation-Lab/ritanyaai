import { randomBytes } from 'node:crypto'
import { writeFileSync, existsSync } from 'node:fs'
if (!existsSync('.env'))
  writeFileSync('.env', 'RQC_SERVICE_TOKEN=' + randomBytes(32).toString('hex') + '\n', {
    flag: 'wx',
    mode: 0o600,
  })
console.log('Compose settings available in .env. Keep this file private.')
