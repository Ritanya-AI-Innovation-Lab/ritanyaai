import { MongoClient } from 'mongodb'
export function targets(env) {
  const repo = env.RQC_GITHUB_REPO
  const jira = env.RQC_JIRA_SITE
  return {
    github: env.RQC_GITHUB_TOKEN && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo || '') ? repo : null,
    jira:
      env.RQC_JIRA_TOKEN &&
      env.RQC_JIRA_EMAIL &&
      /^[a-z0-9-]+\.atlassian\.net$/.test(jira || '') &&
      /^[A-Z][A-Z0-9_]+$/.test(env.RQC_JIRA_PROJECT || '')
        ? jira + '/' + env.RQC_JIRA_PROJECT
        : null,
  }
}
export async function ticket(provider, row, env, request = fetch) {
  const target = targets(env)[provider]
  if (!target || !['github', 'jira'].includes(provider)) throw Error('Unknown target')
  const github = provider === 'github'
  const title = 'Ritanya QC · ' + row.status + ' · ' + row.id.slice(0, 8)
  const text = [
    'Inspection ' + row.id,
    'Line ' + row.line,
    'Gate ' + row.gate,
    'Defects ' + row.counts.reduce((a, b) => a + b, 0),
    'Record corrective action in Ritanya QC.',
  ].join(' | ')
  const url = github
    ? 'https://api.github.com/repos/' + target + '/issues'
    : 'https://' + env.RQC_JIRA_SITE + '/rest/api/3/issue'
  const auth = github
    ? 'Bearer ' + env.RQC_GITHUB_TOKEN
    : 'Basic ' + Buffer.from(env.RQC_JIRA_EMAIL + ':' + env.RQC_JIRA_TOKEN).toString('base64')
  const body = github
    ? { title, body: text }
    : {
        fields: {
          project: { key: env.RQC_JIRA_PROJECT },
          issuetype: { name: env.RQC_JIRA_TYPE || 'Task' },
          summary: title,
          description: {
            type: 'doc',
            version: 1,
            content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
          },
        },
      }
  const resp = await request(url, {
    method: 'POST',
    headers: { Authorization: auth, 'Content-Type': 'application/json', 'User-Agent': 'Ritanya-QC' },
    redirect: 'error',
    signal: AbortSignal.timeout(12000),
    body: JSON.stringify(body),
  })
  if (resp.status !== 201) throw Error('Issue not confirmed')
  const { number, key } = await resp.json()
  if (github && Number.isInteger(number)) return 'https://github.com/' + target + '/issues/' + number
  if (!github && /^[A-Z][A-Z0-9_]+-\d+$/.test(key)) return 'https://' + env.RQC_JIRA_SITE + '/browse/' + key
  throw Error('No issue ID')
}
export function projection(row, license) {
  const { id, site, ts, line, gate, kind, qty, counts, status } = row
  return {
    _id: license + ':' + id,
    site,
    ts,
    line,
    gate,
    kind,
    qty,
    counts,
    status,
    closed: !!row.resolution,
  }
}
export function atlas(db, license, env) {
  const status = { configured: !!env.RQC_MONGODB_URI, online: false, last: null }
  if (!status.configured) return status
  if (!license || !env.RQC_MONGODB_URI.startsWith('mongodb+srv://'))
    throw Error('Atlas requires an enterprise license and SRV URI')
  const client = new MongoClient(env.RQC_MONGODB_URI, {
    tls: true,
    serverSelectionTimeoutMS: 4000,
    maxPoolSize: 4,
  })
  const collection = client.db(env.RQC_MONGODB_DB || 'ritanya_qc').collection('inspection_summary')
  const sync = async () => {
    try {
      if (license.until <= Date.now()) return
      const rows = db
        .prepare(
          'SELECT r.body,r.resolution,q.version FROM outbox q JOIN records r USING(id) ORDER BY q.rowid LIMIT 100',
        )
        .all()
      if (!rows.length) await client.db().command({ ping: 1 })
      for (const { body, resolution, version } of rows) {
        const row = { ...JSON.parse(body), resolution }
        const doc = projection(row, license.id)
        await collection.replaceOne({ _id: doc._id }, doc, { upsert: true })
        db.prepare('DELETE FROM outbox WHERE id=? AND version=?').run(row.id, version)
      }
      status.online = true
      status.last = Date.now()
    } catch {
      status.online = false
    } finally {
      setTimeout(sync, status.online ? 10000 : 30000).unref()
    }
  }
  sync()
  return status
}
