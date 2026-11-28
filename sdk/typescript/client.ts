export type TypeBridgeEnvelope = {
  metadata: { format: 'TypeBridge'; version: string; encodedAt: string }
  data: { type: string; value: unknown; [key: string]: unknown }
}

export class TypeBridgeError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message)
    this.name = 'TypeBridgeError'
  }
}

type ClientOptions = { baseUrl?: string; apiKey?: string; fetcher?: typeof fetch }

export class TypeBridgeClient {
  private readonly baseUrl: string
  private readonly apiKey?: string
  private readonly fetcher: typeof fetch

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? 'http://localhost:4000/api').replace(/\/$/, '')
    this.apiKey = options.apiKey ?? (typeof process !== 'undefined' ? process.env.TYPEBRIDGE_API_KEY : undefined)
    this.fetcher = options.fetcher ?? fetch
  }

  private async request<T>(path: string, payload: unknown): Promise<T> {
    const response = await this.fetcher(`${this.baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}) },
      body: JSON.stringify(payload),
    })
    const result = await response.json() as T & { error?: string }
    if (!response.ok) throw new TypeBridgeError(response.status, result.error ?? `TypeBridge request failed (${response.status})`)
    return result
  }

  serialize(data: unknown, options: { sourceLanguage?: string; destinationLanguage?: string; hints?: Record<string, unknown>; schemaId?: string } = {}) {
    return this.request<{ id: string; envelope: TypeBridgeEnvelope; durationMs: number }>('/serialize', { data, ...options })
  }

  async deserialize(envelope: TypeBridgeEnvelope) {
    return (await this.request<{ data: unknown }>('/deserialize', { envelope })).data
  }

  validate(data: unknown, schemaId: string) {
    return this.request<{ id: string; valid: boolean; errors: Array<{ path: string; message: string }> }>('/validate', { data, schemaId })
  }
}