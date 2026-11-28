import { Router } from 'express'
import { stringify } from 'csv-stringify/sync'
import { prisma } from '../lib/prisma.js'
import { requireAuth } from '../middleware/auth.js'

export const dashboardRouter = Router()
dashboardRouter.use(requireAuth)

dashboardRouter.get('/overview', async (request, response) => {
  const userId = request.userId!
  const [total, successful, failed, schemas, types, datasets, validations, latency, latest] = await Promise.all([
    prisma.serializationRecord.count({ where: { userId } }),
    prisma.serializationRecord.count({ where: { userId, success: true } }),
    prisma.serializationRecord.count({ where: { userId, success: false } }),
    prisma.schema.count({ where: { userId } }),
    prisma.typeDefinition.count({ where: { userId } }),
    prisma.dataset.aggregate({ where: { userId }, _sum: { rowCount: true }, _count: { _all: true } }),
    prisma.validationResult.count({ where: { userId } }),
    prisma.serializationRecord.aggregate({ where: { userId, success: true }, _avg: { durationMs: true } }),
    prisma.serializationRecord.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 8, select: { id: true, sourceLanguage: true, destinationLanguage: true, durationMs: true, success: true, createdAt: true } }),
  ])
  return response.json({
    totalOperations: total,
    successfulOperations: successful,
    failedOperations: failed,
    registeredSchemas: schemas,
    registeredTypes: types,
    supportedLanguages: 7,
    averageLatencyMs: latency._avg.durationMs ?? 0,
    datasetRecordsProcessed: datasets._sum.rowCount ?? 0,
    datasets: datasets._count._all,
    validationRuns: validations,
    recentActivity: latest,
  })
})

dashboardRouter.get('/activity', async (request, response) => {
  const activity = await prisma.serializationRecord.findMany({ where: { userId: request.userId }, orderBy: { createdAt: 'desc' }, take: 100 })
  return response.json(activity)
})

dashboardRouter.get('/analytics', async (request, response) => {
  const since = new Date()
  since.setDate(since.getDate() - 13)
  since.setHours(0, 0, 0, 0)
  const [records, benchmarks] = await Promise.all([
    prisma.serializationRecord.findMany({ where: { userId: request.userId, createdAt: { gte: since } }, orderBy: { createdAt: 'asc' }, select: { sourceLanguage: true, destinationLanguage: true, durationMs: true, success: true, createdAt: true } }),
    prisma.benchmarkResult.findMany({ where: { userId: request.userId, createdAt: { gte: since } }, orderBy: { createdAt: 'asc' }, select: { durationMs: true, throughput: true, createdAt: true } }),
  ])
  const days = Array.from({ length: 14 }, (_, index) => {
    const date = new Date(since)
    date.setDate(since.getDate() + index)
    const key = date.toISOString().slice(0, 10)
    const dayRecords = records.filter((record) => record.createdAt.toISOString().slice(0, 10) === key)
    const dayBenchmarks = benchmarks.filter((record) => record.createdAt.toISOString().slice(0, 10) === key)
    return {
      date: key,
      operations: dayRecords.length,
      successful: dayRecords.filter((record) => record.success).length,
      failed: dayRecords.filter((record) => !record.success).length,
      averageLatencyMs: dayRecords.length ? dayRecords.reduce((sum, record) => sum + record.durationMs, 0) / dayRecords.length : 0,
      averageBenchmarkMs: dayBenchmarks.length ? dayBenchmarks.reduce((sum, record) => sum + record.durationMs, 0) / dayBenchmarks.length : 0,
    }
  })
  const languageMap = new Map<string, number>()
  for (const record of records) languageMap.set(record.sourceLanguage, (languageMap.get(record.sourceLanguage) ?? 0) + 1)
  const languages = [...languageMap.entries()].map(([language, operations]) => ({ language, operations }))
  return response.json({ days, languages, benchmarkCount: benchmarks.length })
})

dashboardRouter.get('/reports/analytics', async (request, response) => {
  const userId = request.userId!
  const [overview, validations, benchmarks, datasets, audit] = await Promise.all([
    prisma.serializationRecord.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 1000 }),
    prisma.validationResult.count({ where: { userId } }),
    prisma.benchmarkResult.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 1000 }),
    prisma.dataset.findMany({ where: { userId }, select: { name: true, format: true, rowCount: true, createdAt: true } }),
    prisma.auditLog.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 1000 }),
  ])
  const format = String(request.query.format ?? 'json').toLowerCase()
  if (format === 'csv') {
    const rows: Array<Record<string, string | number>> = [
      ...overview.map((record) => ({ kind: 'serialization', id: record.id, createdAt: record.createdAt.toISOString(), status: record.success ? 'success' : 'failed', sourceLanguage: record.sourceLanguage, destinationLanguage: record.destinationLanguage, durationMs: record.durationMs, details: '' })),
      ...benchmarks.map((result) => ({ kind: 'benchmark', id: result.id, createdAt: result.createdAt.toISOString(), status: 'recorded', sourceLanguage: '', destinationLanguage: '', durationMs: result.durationMs, details: `${result.payloadBytes} bytes; ${result.throughput} ops/s; accuracy ${result.accuracy}` })),
      ...datasets.map((dataset) => ({ kind: 'dataset', id: '', createdAt: dataset.createdAt.toISOString(), status: 'recorded', sourceLanguage: '', destinationLanguage: '', durationMs: '', details: `${dataset.name}; ${dataset.format}; ${dataset.rowCount} rows` })),
      ...audit.map((entry) => ({ kind: 'audit', id: entry.id, createdAt: entry.createdAt.toISOString(), status: entry.action, sourceLanguage: '', destinationLanguage: '', durationMs: '', details: `${entry.entity}${entry.entityId ? ` ${entry.entityId}` : ''}` })),
      { kind: 'summary', id: '', createdAt: new Date().toISOString(), status: `${validations} validation runs`, sourceLanguage: '', destinationLanguage: '', durationMs: '', details: `${audit.length} audit events` },
    ]
    const csv = stringify(rows, { header: true, columns: ['kind', 'id', 'createdAt', 'status', 'sourceLanguage', 'destinationLanguage', 'durationMs', 'details'], quoted: true })
    return response.type('text/csv').attachment('typebridge-analytics.csv').send(csv)
  }
  return response.json({ serialization: overview, validationRuns: validations, benchmarks, datasets, activity: audit })
})