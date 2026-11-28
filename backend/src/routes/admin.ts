import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

export const adminRouter = Router()
adminRouter.get('/users', requireAuth, requireRole('ADMIN'), async (_request, response) => {
  const users = await prisma.user.findMany({ select: { id: true, name: true, email: true, role: true, createdAt: true }, orderBy: { createdAt: 'desc' } })
  return response.json(users)
})