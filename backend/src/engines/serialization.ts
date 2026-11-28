export type BridgeType =
  | 'null'
  | 'boolean'
  | 'integer'
  | 'float'
  | 'decimal'
  | 'bigint'
  | 'string'
  | 'date'
  | 'timestamp'
  | 'array'
  | 'object'

export type TaggedValue = {
  type: BridgeType
  value: unknown
  precision?: number
  scale?: number
}

export type TypeHint = BridgeType | { type: BridgeType; precision?: number; scale?: number }
export type TypeHints = Record<string, TypeHint>

function descriptor(hint: TypeHint | undefined): { type?: BridgeType; precision?: number; scale?: number } {
  if (!hint) return {}
  return typeof hint === 'string' ? { type: hint } : hint
}

function detectType(value: unknown): BridgeType {
  if (value === null) return 'null'
  if (typeof value === 'boolean') return 'boolean'
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new TypeError('Non-finite numbers are not valid JSON values')
    if (Number.isInteger(value) && Number.isSafeInteger(value)) return 'integer'
    if (Number.isInteger(value)) throw new RangeError('Unsafe integer detected; send it as a decimal string with a bigint type hint')
    return 'float'
  }
  if (typeof value === 'string') return 'string'
  if (Array.isArray(value)) return 'array'
  if (typeof value === 'object') return 'object'
  throw new TypeError(`Unsupported value type: ${typeof value}`)
}

function encodeValue(value: unknown, hints: TypeHints, path: string): TaggedValue {
  const hint = descriptor(hints[path])
  const type = hint.type ?? detectType(value)

  if (type === 'decimal' || type === 'bigint') {
    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'bigint') {
      throw new TypeError(`${path} must be a string or number for ${type}`)
    }
    const text = String(value)
    if (type === 'decimal' && !/^-?\d+(?:\.\d+)?$/.test(text)) throw new TypeError(`${path} is not a valid decimal`)
    if (type === 'bigint' && !/^-?\d+$/.test(text)) throw new TypeError(`${path} is not a valid integer`)
    const [whole, fraction = ''] = text.replace(/^-/, '').split('.')
    const precision = hint.precision ?? whole.length + fraction.length
    const scale = hint.scale ?? fraction.length
    if (type === 'decimal' && (fraction.length > scale || whole.replace(/^0+/, '').length + scale > precision)) {
      throw new RangeError(`${path} exceeds decimal precision ${precision}, scale ${scale}`)
    }
    return {
      type,
      value: text,
      ...(type === 'decimal' ? { precision, scale } : {}),
    }
  }

  if (type === 'date' || type === 'timestamp') {
    if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) throw new TypeError(`${path} must be a valid ISO date string`)
    if (type === 'timestamp' && !value.includes('T')) throw new TypeError(`${path} timestamp must include a time component`)
    return { type, value }
  }

  if (type === 'array') {
    if (!Array.isArray(value)) throw new TypeError(`${path} must be an array`)
    return { type, value: value.map((item, index) => encodeValue(item, hints, `${path}[${index}]`)) }
  }

  if (type === 'object') {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError(`${path} must be an object`)
    const fields = Object.fromEntries(Object.entries(value).map(([key, item]) => [key, encodeValue(item, hints, `${path}.${key}`)]))
    return { type, value: fields }
  }

  if (type === 'integer' && (typeof value !== 'number' || !Number.isSafeInteger(value))) throw new TypeError(`${path} must be a safe integer`)
  if (type === 'float' && typeof value !== 'number') throw new TypeError(`${path} must be a number`)
  if (type === 'boolean' && typeof value !== 'boolean') throw new TypeError(`${path} must be a boolean`)
  if (type === 'string' && typeof value !== 'string') throw new TypeError(`${path} must be a string`)
  if (type === 'null' && value !== null) throw new TypeError(`${path} must be null`)
  return { type, value }
}

export function serialize(data: unknown, hints: TypeHints = {}) {
  const root = encodeValue(data, hints, '$')
  return {
    metadata: { format: 'TypeBridge', version: '1.0', encodedAt: new Date().toISOString() },
    data: root,
  }
}

function decodeValue(tagged: TaggedValue): unknown {
  if (!tagged || typeof tagged !== 'object' || !['null', 'boolean', 'integer', 'float', 'decimal', 'bigint', 'string', 'date', 'timestamp', 'array', 'object'].includes(tagged.type)) {
    throw new TypeError('Invalid TypeBridge value tag')
  }
  if (tagged.type === 'object') {
    if (tagged.value === null || typeof tagged.value !== 'object' || Array.isArray(tagged.value)) throw new TypeError('Object tag must contain tagged fields')
    return Object.fromEntries(Object.entries(tagged.value as Record<string, TaggedValue>).map(([key, value]) => [key, decodeValue(value)]))
  }
  if (tagged.type === 'array') {
    if (!Array.isArray(tagged.value)) throw new TypeError('Array tag must contain tagged values')
    return tagged.value.map((value) => decodeValue(value as TaggedValue))
  }
  if (tagged.type === 'integer' && (typeof tagged.value !== 'number' || !Number.isSafeInteger(tagged.value))) throw new TypeError('Integer tag must contain a safe integer')
  if (tagged.type === 'float' && (typeof tagged.value !== 'number' || !Number.isFinite(tagged.value))) throw new TypeError('Float tag must contain a finite number')
  if (tagged.type === 'boolean' && typeof tagged.value !== 'boolean') throw new TypeError('Boolean tag must contain a boolean')
  if (tagged.type === 'string' && typeof tagged.value !== 'string') throw new TypeError('String tag must contain a string')
  if (tagged.type === 'null' && tagged.value !== null) throw new TypeError('Null tag must contain null')
  if (tagged.type === 'bigint' && (typeof tagged.value !== 'string' || !/^-?\d+$/.test(tagged.value))) throw new TypeError('Bigint tag must contain an integer string')
  if (tagged.type === 'decimal') {
    if (typeof tagged.value !== 'string' || !/^-?\d+(?:\.\d+)?$/.test(tagged.value)) throw new TypeError('Decimal tag must contain a decimal string')
    if (!Number.isInteger(tagged.precision) || !Number.isInteger(tagged.scale) || tagged.precision! < 1 || tagged.scale! < 0) throw new TypeError('Decimal tag must include valid precision and scale metadata')
  }
  if (tagged.type === 'date' || tagged.type === 'timestamp') {
    if (typeof tagged.value !== 'string' || Number.isNaN(Date.parse(tagged.value))) throw new TypeError(`${tagged.type} tag must contain an ISO date string`)
    if (tagged.type === 'timestamp' && !tagged.value.includes('T')) throw new TypeError('Timestamp tag must include a time component')
  }
  return tagged.value
}

export function deserialize(envelope: { metadata?: { format?: string }; data: TaggedValue }) {
  if (envelope.metadata?.format !== 'TypeBridge') throw new TypeError('Unsupported serialization format')
  return decodeValue(envelope.data)
}