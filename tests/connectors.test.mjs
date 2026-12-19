import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { ask, library, retrieve } from '../server/knowledge.mjs'
import { projection, ticket, targets } from '../server/connections.mjs'

const corpus = library()
test('Bengali, Hindi and English retrieval, abstention and model fallback', async () => {
  for (const [lang, question, id] of [
    ['bn', 'কাপড়ে তেলের দাগ হলে কী করব?', 'STAIN'],
    ['hi', 'ढीला धागा कैसे जाँचें?', 'SEAM'],
    ['en', 'How do I start an AQL audit?', 'AQL'],
  ]) {
    assert.equal(retrieve(corpus, 'dhaka', lang, question)[0].id, id)
  }
  assert.equal((await ask(corpus, 'la', { lang: 'bn', question: 'xyzxyz' }, {})).mode, 'empty')
  const reply = await ask(
    corpus,
    'la',
    { lang: 'en', question: 'stitch' },
    { RQC_ASSISTANT_URL: 'http://assistant:8080' },
    async () => {
      throw Error()
    },
  )
  assert.equal(reply.mode, 'fallback')
  assert.equal(reply.answer, reply.sources[0].text)
})
test('Site and language boundaries exclude out-of-scope knowledge', () => {
  const draft = {
    lang: 'bn',
    site: 'dhaka',
    id: 'SOP-DHK',
    index: new Set(['সেলাই']),
    tags: new Set(['সেলাই']),
    text: 'Private guidance',
  }
  assert.equal(retrieve([draft], 'la', 'bn', 'সেলাই').length, 0)
  assert.equal(retrieve([draft], 'dhaka', 'hi', 'সেলাই').length, 0)
  assert.equal(retrieve([...corpus, draft], 'dhaka', 'bn', 'সেলাই')[0].id, draft.id)
})
const row = {
  id: 'x1234567',
  site: 'la',
  ts: 7345,
  line: 4,
  gate: 'inline',
  kind: 'manual',
  qty: 2,
  counts: [0, 0, 1, 0, 0],
  status: 'fail',
  notes: 'PRIVATE',
  po: 'PRIVATE',
  style: 'PRIVATE',
  actor: 'PRIVATE',
  media: 'PRIVATE',
}
test('GitHub and Jira requests omit photos, notes, names and order information', async () => {
  const env = {
    RQC_GITHUB_REPO: 'org/qc',
    RQC_GITHUB_TOKEN: 'mock',
    RQC_JIRA_SITE: 'factory.atlassian.net',
    RQC_JIRA_EMAIL: 'qc@example.com',
    RQC_JIRA_TOKEN: 'test',
    RQC_JIRA_PROJECT: 'QC',
  }
  assert.equal(targets({ ...env, RQC_JIRA_SITE: 'untrusted.example' }).jira, null)
  for (const provider of ['github', 'jira']) {
    const link = await ticket(provider, row, env, async (url, init) => {
      assert.equal(init.method, 'POST')
      assert.ok(!init.body.includes('PRIVATE'))
      assert.ok(init.body.includes(row.id))
      if (provider === 'jira') assert.equal(JSON.parse(init.body).fields.description.type, 'doc')
      assert.equal(
        url,
        provider === 'github'
          ? 'https://api.github.com/repos/org/qc/issues'
          : 'https://factory.atlassian.net/rest/api/3/issue',
      )
      return { status: 201, json: async () => ({ number: 12, key: 'QC-12' }) }
    })
    assert.ok(link.endsWith('12'))
  }
})
test('Atlas summary has a tenant key, no operator data and stable update IDs', () => {
  const first = projection(row, 'ORG')
  const next = projection({ ...row, resolution: 'PRIVATE' }, 'ORG')
  assert.ok(!JSON.stringify(next).includes('PRIVATE'))
  assert.equal(first._id, next._id)
  assert.notEqual(first._id, projection(row, 'SITE')._id)
  assert.equal(next.closed, true)
})
