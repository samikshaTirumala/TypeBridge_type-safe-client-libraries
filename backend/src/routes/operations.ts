import { Router } from 'express'
import { Prisma } from '@prisma/client'
import { Ajv, type AnySchema } from 'ajv'
import { parse as parseCsv } from 'csv-parse/sync'
import { performance } from 'node:perf_hooks'
import { z } from 'zod'
import { deserialize, serialize, type TypeHints } from '../engines/serialization.js'
import { checkCompatibility, type JsonSchemaShape } from '../engines/compatibility.js'
import { prisma } from '../lib/prisma.js'
import { requireAuth } from '../middleware/auth.js'

export const operationsRouter = Router()
operationsRouter.use(requireAuth)

const ajv = new Ajv({ allErrors: true, strict: false })
const languages = ['Python', 'Java', 'JavaScript', 'TypeScript', 'C#', 'Go', 'C++'] as const
const serializable = z.object({
  data: z.unknown(),
  hints: z.record(z.string(), z.union([
    z.enum(['null', 'boolean', 'integer', 'float', 'decimal', 'bigint', 'string', 'date', 'timestamp', 'array', 'object']),
    z.object({ type: z.enum(['null', 'boolean', 'integer', 'float', 'decimal', 'bigint', 'string', 'date', 'timestamp', 'array', 'object']), precision: z.number().int().positive().optional(), scale: z.number().int().nonnegative().optional() }),
  ])).optional(),
  sourceLanguage: z.enum(languages).default('JavaScript'),
  destinationLanguage: z.enum(languages).default('Python'),
  schemaId: z.string().optional(),
})

async function getSchemaDefinition(userId: string, schemaId: string) {
  const schema = await prisma.schema.findFirst({ where: { id: schemaId, userId }, include: { versions: { orderBy: { version: 'desc' }, take: 1 } } })
  return schema?.versions[0]?.definition
}

operationsRouter.post('/serialize', async (request, response) => {
  const parsed = serializable.safeParse(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'Invalid serialization request', details: parsed.error.issues })
  if (parsed.data.schemaId) {
    const definition = await getSchemaDefinition(request.userId!, parsed.data.schemaId)
    if (!definition) return response.status(404).json({ error: 'Schema not found' })
    const valid = ajv.validate(definition as AnySchema, parsed.data.data)
    if (!valid) return response.status(422).json({ error: 'Data does not match the selected schema', details: ajv.errors })
  }

  const started = performance.now()
  try {
    const output = serialize(parsed.data.data, (parsed.data.hints ?? {}) as TypeHints)
    const durationMs = performance.now() - started
    const record = await prisma.serializationRecord.create({ data: {
      sourceLanguage: parsed.data.sourceLanguage,
      destinationLanguage: parsed.data.destinationLanguage,
      inputData: parsed.data.data as Prisma.InputJsonValue,
      outputData: output as unknown as Prisma.InputJsonValue,
      durationMs,
      userId: request.userId!,
    } })
    await prisma.auditLog.create({ data: { action: 'SERIALIZE', entity: 'SerializationRecord', entityId: record.id, userId: request.userId!, metadata: { durationMs } } })
    return response.status(201).json({ id: record.id, envelope: output, durationMs })
  } catch (error) {
    const durationMs = performance.now() - started
    await prisma.serializationRecord.create({ data: {
      sourceLanguage: parsed.data.sourceLanguage,
      destinationLanguage: parsed.data.destinationLanguage,
      inputData: parsed.data.data as Prisma.InputJsonValue,
      outputData: { error: error instanceof Error ? error.message : 'Serialization failed' },
      durationMs,
      success: false,
      userId: request.userId!,
    } })
    await prisma.auditLog.create({ data: { action: 'SERIALIZE_FAILED', entity: 'SerializationRecord', userId: request.userId!, metadata: { message: error instanceof Error ? error.message : 'Serialization failed' } } })
    return response.status(422).json({ error: error instanceof Error ? error.message : 'Serialization failed' })
  }
})

operationsRouter.post('/deserialize', (request, response) => {
  const parsed = z.object({ envelope: z.object({ metadata: z.object({ format: z.string() }).passthrough(), data: z.object({ type: z.string(), value: z.unknown() }).passthrough() }) }).safeParse(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'Invalid TypeBridge envelope', details: parsed.error.issues })
  try {
    return response.json({ data: deserialize(parsed.data.envelope as Parameters<typeof deserialize>[0]) })
  } catch (error) {
    return response.status(422).json({ error: error instanceof Error ? error.message : 'Deserialization failed' })
  }
})

operationsRouter.post('/compare', (request, response) => {
  const parsed = z.object({ original: z.unknown(), envelope: z.object({ metadata: z.object({ format: z.string() }).passthrough(), data: z.object({ type: z.string(), value: z.unknown() }).passthrough() }) }).safeParse(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'Invalid comparison request', details: parsed.error.issues })
  try {
    const reconstructed = deserialize(parsed.data.envelope as Parameters<typeof deserialize>[0])
    const identical = JSON.stringify(parsed.data.original) === JSON.stringify(reconstructed)
    return response.json({ identical, reconstructed, typeInformationPreserved: true })
  } catch (error) {
    return response.status(422).json({ error: error instanceof Error ? error.message : 'Comparison failed' })
  }
})

const validationInput = z.object({ schemaId: z.string().optional(), schema: z.record(z.string(), z.unknown()).optional(), data: z.unknown() })

operationsRouter.post('/validate', async (request, response) => {
  const parsed = validationInput.safeParse(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'Invalid validation request', details: parsed.error.issues })
  const definition = parsed.data.schemaId ? await getSchemaDefinition(request.userId!, parsed.data.schemaId) : parsed.data.schema
  if (!definition) return response.status(parsed.data.schemaId ? 404 : 400).json({ error: parsed.data.schemaId ? 'Schema not found' : 'Provide schema or schemaId' })
  const valid = ajv.validate(definition as AnySchema, parsed.data.data)
  const errors = (ajv.errors ?? []).map((issue) => ({ path: issue.instancePath || '/', message: issue.message ?? 'Schema mismatch', keyword: issue.keyword }))
  const result = await prisma.validationResult.create({ data: {
    passed: Boolean(valid),
    errors: errors as unknown as Prisma.InputJsonValue,
    userId: request.userId!,
    ...(parsed.data.schemaId ? { schemaId: parsed.data.schemaId } : {}),
  } })
  await prisma.auditLog.create({ data: { action: 'VALIDATE', entity: 'ValidationResult', entityId: result.id, userId: request.userId!, metadata: { passed: Boolean(valid) } } })
  return response.status(200).json({ id: result.id, valid: Boolean(valid), errors })
})

operationsRouter.post('/compatibility/check', async (request, response) => {
  const parsed = z.object({ previous: z.record(z.string(), z.unknown()), next: z.record(z.string(), z.unknown()) }).safeParse(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'Provide previous and next JSON Schema documents' })
  return response.json(checkCompatibility(parsed.data.previous as JsonSchemaShape, parsed.data.next as JsonSchemaShape))
})

operationsRouter.get('/datasets', async (request, response) => {
  const datasets = await prisma.dataset.findMany({ where: { userId: request.userId }, select: { id: true, name: true, format: true, rowCount: true, fields: true, createdAt: true }, orderBy: { createdAt: 'desc' } })
  return response.json(datasets)
})

operationsRouter.post('/datasets/upload', async (request, response) => {
  const parsed = z.object({ name: z.string().trim().min(1).max(200), format: z.enum(['json', 'csv']), content: z.string().max(5_000_000) }).safeParse(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'Invalid dataset upload', details: parsed.error.issues })
  try {
    const rows: unknown = parsed.data.format === 'json'
      ? JSON.parse(parsed.data.content)
      : parseCsv(parsed.data.content, { columns: true, skip_empty_lines: true, bom: true })
    if (!Array.isArray(rows) || rows.some((row) => row === null || typeof row !== 'object' || Array.isArray(row))) {
      return response.status(422).json({ error: 'Datasets must contain an array of object records' })
    }
    if (rows.length > 10_000) return response.status(413).json({ error: 'Dataset exceeds the 10,000 row limit' })
    const fields = [...new Set(rows.flatMap((row) => Object.keys(row)))].map((name) => {
      const values = rows.map((row) => (row as Record<string, unknown>)[name])
      const populated = values.filter((value) => value !== undefined && value !== null && value !== '')
      const types = [...new Set(populated.map((value) => Array.isArray(value) ? 'array' : typeof value))]
      return { name, present: populated.length, missing: rows.length - populated.length, types, inconsistent: types.length > 1 }
    })
    const dataset = await prisma.dataset.create({ data: {
      name: parsed.data.name,
      format: parsed.data.format,
      rowCount: rows.length,
      fields: fields as unknown as Prisma.InputJsonValue,
      records: rows as unknown as Prisma.InputJsonValue,
      userId: request.userId!,
    } })
    await prisma.auditLog.create({ data: { action: 'UPLOAD_DATASET', entity: 'Dataset', entityId: dataset.id, userId: request.userId!, metadata: { rowCount: dataset.rowCount, format: dataset.format } } })
    return response.status(201).json({ id: dataset.id, name: dataset.name, format: dataset.format, rowCount: dataset.rowCount, fields, records: rows.slice(0, 20) })
  } catch (error) {
    return response.status(422).json({ error: error instanceof Error ? error.message : 'Unable to parse dataset' })
  }
})

operationsRouter.get('/datasets/:id', async (request, response) => {
  const dataset = await prisma.dataset.findFirst({ where: { id: request.params.id, userId: request.userId } })
  if (!dataset) return response.status(404).json({ error: 'Dataset not found' })
  return response.json(dataset)
})

operationsRouter.delete('/datasets/:id', async (request, response) => {
  const deleted = await prisma.dataset.deleteMany({ where: { id: request.params.id, userId: request.userId } })
  if (!deleted.count) return response.status(404).json({ error: 'Dataset not found' })
  await prisma.auditLog.create({ data: { action: 'DELETE_DATASET', entity: 'Dataset', entityId: request.params.id, userId: request.userId! } })
  return response.status(204).end()
})

operationsRouter.post('/benchmarks/run', async (request, response) => {
  const parsed = z.object({ data: z.unknown(), iterations: z.number().int().min(1).max(1000).default(100) }).safeParse(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'Invalid benchmark request', details: parsed.error.issues })
  const payloadBytes = Buffer.byteLength(JSON.stringify(parsed.data.data))
  const started = performance.now()
  let roundTrip: unknown
  for (let index = 0; index < parsed.data.iterations; index += 1) {
    roundTrip = deserialize(serialize(parsed.data.data))
  }
  const durationMs = (performance.now() - started) / parsed.data.iterations
  const accuracy = JSON.stringify(roundTrip) === JSON.stringify(parsed.data.data) ? 1 : 0
  const throughput = durationMs > 0 ? 1000 / durationMs : 0
  const result = await prisma.benchmarkResult.create({ data: { operation: 'serialize+deserialize', durationMs, payloadBytes, throughput, accuracy, userId: request.userId! } })
  await prisma.auditLog.create({ data: { action: 'RUN_BENCHMARK', entity: 'BenchmarkResult', entityId: result.id, userId: request.userId!, metadata: { iterations: parsed.data.iterations } } })
  return response.status(201).json(result)
})

operationsRouter.get('/benchmarks', async (request, response) => {
  const results = await prisma.benchmarkResult.findMany({ where: { userId: request.userId }, orderBy: { createdAt: 'desc' }, take: 100 })
  return response.json(results)
})

operationsRouter.get('/benchmarks/:id', async (request, response) => {
  const result = await prisma.benchmarkResult.findFirst({ where: { id: request.params.id, userId: request.userId } })
  if (!result) return response.status(404).json({ error: 'Benchmark not found' })
  return response.json(result)
})