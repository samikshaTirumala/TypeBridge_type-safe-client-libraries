import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { requireAuth, signToken } from '../middleware/auth.js'

export const authRouter = Router()

const credentials = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  email: z.string().trim().email().max(254),
  password: z.string().min(10).max(128),
})

authRouter.post('/register', async (request, response) => {
  const parsed = credentials.extend({ name: z.string().trim().min(1).max(80) }).safeParse(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'Invalid registration details', details: parsed.error.issues })

  const passwordHash = await bcrypt.hash(parsed.data.password, 12)
  const user = await prisma.user.create({ data: { name: parsed.data.name, email: parsed.data.email.toLowerCase(), passwordHash } })
  return response.status(201).json({ token: signToken(user.id), user: { id: user.id, name: user.name, email: user.email } })
})

authRouter.post('/login', async (request, response) => {
  const parsed = credentials.omit({ name: true }).safeParse(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'Invalid login details', details: parsed.error.issues })
  const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } })
  if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
    return response.status(401).json({ error: 'Email or password is incorrect' })
  }
  return response.json({ token: signToken(user.id), user: { id: user.id, name: user.name, email: user.email } })
})

authRouter.get('/profile', requireAuth, async (request, response) => {
  const user = await prisma.user.findUnique({ where: { id: request.userId }, select: { id: true, name: true, email: true, role: true, createdAt: true } })
  if (!user) return response.status(404).json({ error: 'Account not found' })
  return response.json(user)
})