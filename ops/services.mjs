import { spawn, spawnSync } from 'node:child_process'
import { existsSync, globSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { randomBytes } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const jar = 'assistant/target/qc-assistant-1.0.0.jar'
const choices = [process.env.JAVA_HOME && join(process.env.JAVA_HOME, 'bin', 'java'), 'java']
if (process.platform === 'win32')
  choices.push(
    ...globSync('.vscode/extensions/redhat.java-*/jre/*/bin/java.exe', { cwd: homedir() }).map((s) =>
      join(homedir(), s),
    ),
  )
const java = choices.find(
  (s) =>
    s &&
    Number(
      spawnSync(s, ['-version'], { windowsHide: true, encoding: 'utf8' }).stderr?.match(
        /version "(\d+)/,
      )?.[1],
    ) >= 21,
)
if (!java || !existsSync(jar))
  throw Error('Java 21+ and the compiled assistant JAR are required. See docs/OPERATIONS.md.')
if (!existsSync('node_modules/mongodb') || !existsSync('dist/index.html'))
  throw Error('Run npm ci and npm run build first.')
const token = randomBytes(32).toString('hex')
const env = {
  ...process.env,
  PORT: '4184',
  RQC_DATA: 'data/service-preview',
  RQC_SERVICE_TOKEN: token,
  RQC_ASSISTANT_URL: 'http://127.0.0.1:4311',
}
const jobs = []
function run(command, args, settings) {
  const job = spawn(command, args, { env: settings, stdio: 'inherit', windowsHide: true })
  jobs.push(job)
  job.once('exit', (code) => stop(code || 0))
  return job
}
let stopping = false
function stop(code = 0) {
  if (stopping) return
  stopping = true
  for (const child of jobs) if (child.exitCode === null) child.kill()
  process.exitCode = code
}
process.on('SIGINT', () => stop())
process.on('SIGTERM', () => stop())
try {
  if (
    (await fetch(env.RQC_ASSISTANT_URL + '/health', { signal: AbortSignal.timeout(1000) }).catch(
      () => null,
    )) ||
    (await fetch('http://127.0.0.1:4184/', { signal: AbortSignal.timeout(1000) }).catch(() => null))
  )
    throw Error('Port 4311 or 4184 is already in use.')
  run(java, ['-jar', jar], {
    ...env,
    SERVER_ADDRESS: '127.0.0.1',
    SERVER_PORT: '4311',
    OLLAMA_URL: process.env.OLLAMA_URL || 'http://127.0.0.1:11434',
  })
  let ready = false
  for (let n = 0; n < 60 && !stopping; n++) {
    await delay(500)
    if ((await fetch(env.RQC_ASSISTANT_URL + '/health').catch(() => null))?.ok) {
      ready = true
      break
    }
  }
  if (!ready) throw Error('Assistant did not become ready.')
  run(process.execPath, ['server/main.mjs'], env)
  console.log('Open http://127.0.0.1:4184/ · Ctrl+C stops both services')
} catch (err) {
  stop(1)
  console.error(err.message)
}
