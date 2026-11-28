import { Router } from 'express'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { requireAuth } from '../middleware/auth.js'

export const registryRouter = Router()
registryRouter.use(requireAuth)

const typeBody = z.object({
  name: z.string().trim().min(1).max(80),
  primitive: z.enum(['String', 'Integer', 'Float', 'Boolean', 'Decimal', 'Date', 'Timestamp', 'Array', 'Object', 'Null']),
  description: z.string().max(500).optional(),
  rules: z.record(z.string(), z.unknown()).optional(),
})
const schemaBody = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().max(500).optional(),
  definition: z.record(z.string(), z.unknown()),
})

registryRouter.get('/types', async (request, response) => {
  const search = String(request.query.search ?? '').trim()
  const types = await prisma.typeDefinition.findMany({
    where: { userId: request.userId, ...(search ? { OR: [{ name: { contains: search, mode: 'insensitive' } }, { description: { contains: search, mode: 'insensitive' } }] } : {}) },
    orderBy: { name: 'asc' },
  })
  return response.json(types)
})

registryRouter.post('/types', async (request, response) => {
  const parsed = typeBody.safeParse(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'Invalid type definition', details: parsed.error.issues })
  const type = await prisma.typeDefinition.create({ data: { ...parsed.data, rules: (parsed.data.rules ?? {}) as Prisma.InputJsonValue, userId: request.userId! } })
  await prisma.auditLog.create({ data: { action: 'CREATE_TYPE', entity: 'TypeDefinition', entityId: type.id, userId: request.userId! } })
  return response.status(201).json(type)
})

registryRouter.put('/types/:id', async (request, response) => {
  const parsed = typeBody.partial().safeParse(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'Invalid type definition', details: parsed.error.issues })
  const existing = await prisma.typeDefinition.findFirst({ where: { id: request.params.id, userId: request.userId } })
  if (!existing) return response.status(404).json({ error: 'Type not found' })
  const type = await prisma.typeDefinition.update({
    where: { id: existing.id },
    data: {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.primitive !== undefined ? { primitive: parsed.data.primitive } : {}),
      ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
      ...(parsed.data.rules !== undefined ? { rules: parsed.data.rules as Prisma.InputJsonValue } : {}),
    },
  })
  await prisma.auditLog.create({ data: { action: 'UPDATE_TYPE', entity: 'TypeDefinition', entityId: type.id, userId: request.userId! } })
  return response.json(type)
})

registryRouter.delete('/types/:id', async (request, response) => {
  const deleted = await prisma.typeDefinition.deleteMany({ where: { id: request.params.id, userId: request.userId } })
  if (!deleted.count) return response.status(404).json({ error: 'Type not found' })
  await prisma.auditLog.create({ data: { action: 'DELETE_TYPE', entity: 'TypeDefinition', entityId: request.params.id, userId: request.userId! } })
  return response.status(204).end()
})

registryRouter.get('/schemas', async (request, response) => {
  const schemas = await prisma.schema.findMany({
    where: { userId: request.userId },
    include: { versions: { orderBy: { version: 'desc' }, take: 1 } },
    orderBy: { updatedAt: 'desc' },
  })
  return response.json(schemas)
})

registryRouter.get('/schemas/:id', async (request, response) => {
  const schema = await prisma.schema.findFirst({ where: { id: request.params.id, userId: request.userId }, include: { versions: { orderBy: { version: 'desc' } } } })
  if (!schema) return response.status(404).json({ error: 'Schema not found' })
  return response.json(schema)
})

registryRouter.post('/schemas', async (request, response) => {
  const parsed = schemaBody.safeParse(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'Invalid schema', details: parsed.error.issues })
  const schema = await prisma.$transaction(async (transaction) => {
    const created = await transaction.schema.create({ data: { name: parsed.data.name, description: parsed.data.description ?? '', userId: request.userId! } })
    await transaction.schemaVersion.create({ data: { schemaId: created.id, version: 1, definition: parsed.data.definition as Prisma.InputJsonValue } })
    return created
  })
  await prisma.auditLog.create({ data: { action: 'CREATE_SCHEMA', entity: 'Schema', entityId: schema.id, userId: request.userId! } })
  return response.status(201).json(schema)
})

registryRouter.put('/schemas/:id', async (request, response) => {
  const parsed = schemaBody.partial().safeParse(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'Invalid schema update', details: parsed.error.issues })
  const existing = await prisma.schema.findFirst({ where: { id: request.params.id, userId: request.userId } })
  if (!existing) return response.status(404).json({ error: 'Schema not found' })
  const schema = await prisma.$transaction(async (transaction) => {
    const updated = await transaction.schema.update({
      where: { id: existing.id },
      data: { ...(parsed.data.name ? { name: parsed.data.name } : {}), ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}), ...(parsed.data.definition ? { currentVersion: { increment: 1 } } : {}) },
    })
    if (parsed.data.definition) {
      await transaction.schemaVersion.create({ data: { schemaId: existing.id, version: updated.currentVersion, definition: parsed.data.definition as Prisma.InputJsonValue } })
    }
    return updated
  })
  await prisma.auditLog.create({ data: { action: 'UPDATE_SCHEMA', entity: 'Schema', entityId: schema.id, userId: request.userId! } })
  return response.json(schema)
})

registryRouter.delete('/schemas/:id', async (request, response) => {
  const deleted = await prisma.schema.deleteMany({ where: { id: request.params.id, userId: request.userId } })
  if (!deleted.count) return response.status(404).json({ error: 'Schema not found' })
  await prisma.auditLog.create({ data: { action: 'DELETE_SCHEMA', entity: 'Schema', entityId: request.params.id, userId: request.userId! } })
  return response.status(204).end()
})