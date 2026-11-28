import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TypeBridgeClient } from './client.ts'

test('sends an authenticated serialize request with source and destination context', async () => {
  let captured: RequestInit | undefined
  const client = new TypeBridgeClient({
    baseUrl: 'http://bridge.test/api',
    apiKey: 'tb_live_test',
    fetcher: async (_input, init) => {
      captured = init
      return Response.json({ id: 'run-1', envelope: { metadata: { format: 'TypeBridge', version: '1.0', encodedAt: '' }, data: { type: 'object', value: {} } }, durationMs: 1 })
    },
  })
  const result = await client.serialize({ amount: '1.2000' }, { sourceLanguage: 'TypeScript', hints: { '$.amount': 'decimal' } })
  const sent = JSON.parse(String(captured?.body))

  assert.equal(result.id, 'run-1')
  assert.equal(sent.hints['$.amount'], 'decimal')
  assert.equal((captured?.headers as Record<string, string>).Authorization, 'Bearer tb_live_test')
})

test('returns the decoded value from the deserialization endpoint', async () => {
  const client = new TypeBridgeClient({ fetcher: async () => Response.json({ data: { id: 8 } }) })
  const value = await client.deserialize({ metadata: { format: 'TypeBridge', version: '1.0', encodedAt: '' }, data: { type: 'object', value: {} } })
  assert.deepEqual(value, { id: 8 })
})