import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
const port = Number(process.env.RQC_PORT || 4182)
const base = 'http://127.0.0.1:' + port
const state = await fetch(base + '/api/state?site=dhaka')
assert.equal(state.status, 200)
const data = await state.json()
assert.ok(data.demo && data.integrations.assistant)
for (let i = 0; i < 30; i++) {
  const response = await fetch(base + '/api/ask?site=dhaka', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-ritanya': '1' },
    body: JSON.stringify({ lang: 'bn', question: 'আলগা সুতা কীভাবে পরীক্ষা করব?' }),
  })
  const reply = await response.json()
  if (reply.mode === 'fallback') {
    await delay(1000)
    continue
  }
  assert.ok(['llm', 'retrieval'].includes(reply.mode))
  assert.equal(reply.sources[0].id, 'SEAM')
  console.log('Bengali retrieval OK · ' + reply.mode)
  process.exit(0)
}
throw Error('Spring Boot did not respond')
