import { describe, expect, it } from 'vitest'
import { checkCompatibility } from './compatibility.js'

const base = {
  type: 'object',
  properties: { id: { type: 'integer' }, label: { type: 'string' } },
  required: ['id'],
  additionalProperties: false,
}

describe('schema compatibility', () => {
  it('allows an optional field while preserving existing fields', () => {
    expect(checkCompatibility(base, {
      ...base,
      properties: { ...base.properties, note: { type: 'string' } },
    })).toMatchObject({ backwardCompatible: true, forwardCompatible: false })
  })

  it('identifies a newly required field as a backward-breaking change', () => {
    expect(checkCompatibility(base, { ...base, required: ['id', 'label'] })).toMatchObject({ backwardCompatible: false })
  })

  it('identifies removal of a required field as a forward-breaking change', () => {
    const next = { ...base, properties: { label: { type: 'string' } }, required: [] }
    expect(checkCompatibility(base, next)).toMatchObject({ backwardCompatible: false, forwardCompatible: false })
  })

  it('identifies a changed field type in both directions', () => {
    expect(checkCompatibility(base, { ...base, properties: { ...base.properties, id: { type: 'string' } } }))
      .toMatchObject({ backwardCompatible: false, forwardCompatible: false })
  })
})