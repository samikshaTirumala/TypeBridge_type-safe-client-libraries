import { Router } from 'express'
import { createHash, randomBytes } from 'node:crypto'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { requireAuth } from '../middleware/auth.js'

export const keysRouter = Router()
keysRouter.use(requireAuth)

keysRouter.get('/', async (request, response) => {
  const keys = await prisma.aPIKey.findMany({ where: { userId: request.userId }, select: { id: true, name: true, prefix: true, lastUsedAt: true, createdAt: true }, orderBy: { createdAt: 'desc' } })
  return response.json(keys)
})

keysRouter.post('/', async (request, response) => {
  const parsed = z.object({ name: z.string().trim().min(1).max(80) }).safeParse(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'API key name is required' })
  const secret = `tb_live_${randomBytes(32).toString('base64url')}`
  const key = await prisma.aPIKey.create({ data: {
    name: parsed.data.name,
    prefix: secret.slice(0, 15),
    keyHash: createHash('sha256').update(secret).digest('hex'),
    userId: request.userId!,
  } })
  await prisma.auditLog.create({ data: { action: 'CREATE_API_KEY', entity: 'APIKey', entityId: key.id, userId: request.userId! } })
  return response.status(201).json({ id: key.id, name: key.name, prefix: key.prefix, key: secret, createdAt: key.createdAt })
})

keysRouter.delete('/:id', async (request, response) => {
  const deleted = await prisma.aPIKey.deleteMany({ where: { id: request.params.id, userId: request.userId } })
  if (!deleted.count) return response.status(404).json({ error: 'API key not found' })
  return response.status(204).end()
})