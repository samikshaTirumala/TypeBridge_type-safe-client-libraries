import { describe, expect, it } from 'vitest'
import { deserialize, serialize } from './serialization.js'

describe('type-aware serialization', () => {
  it('preserves nested objects, arrays, nulls and primitive type tags', () => {
    const input = { id: 42, active: true, profile: { labels: ['a', 'b'], middleName: null } }
    const envelope = serialize(input)

    expect(envelope.data.type).toBe('object')
    expect(deserialize(envelope)).toEqual(input)
  })

  it('keeps exact decimal and large integer representations as strings', () => {
    const input = { balance: '12345678901234567890.000004', account: '90071992547409931234' }
    const envelope = serialize(input, { '$.balance': { type: 'decimal', precision: 26, scale: 6 }, '$.account': 'bigint' })
    const values = envelope.data.value as Record<string, { type: string; precision?: number; scale?: number }>

    expect(values.balance).toMatchObject({ type: 'decimal', precision: 26, scale: 6 })
    expect(deserialize(envelope)).toEqual(input)
  })

  it('rejects unsafe integer JSON numbers instead of silently rounding them', () => {
    expect(() => serialize({ id: Number.MAX_SAFE_INTEGER + 1 })).toThrow(/Unsafe integer/)
  })

  it('rejects values that exceed declared decimal scale and malformed envelopes', () => {
    expect(() => serialize({ amount: '1.234' }, { '$.amount': { type: 'decimal', precision: 8, scale: 2 } })).toThrow(/exceeds decimal precision/)
    expect(() => deserialize({ metadata: { format: 'TypeBridge' }, data: { type: 'object', value: { id: { type: 'unknown', value: 1 } } } })).toThrow(/Invalid TypeBridge value tag/)
  })
})