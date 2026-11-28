import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { rateLimit } from 'express-rate-limit'
import { ZodError } from 'zod'
import { prisma } from './lib/prisma.js'
import { authRouter } from './routes/auth.js'
import { adminRouter } from './routes/admin.js'
import { dashboardRouter } from './routes/dashboard.js'
import { keysRouter } from './routes/keys.js'
import { operationsRouter } from './routes/operations.js'
import { registryRouter } from './routes/registry.js'

export const app = express()

app.set('trust proxy', 1)
app.use(cors({ origin: process.env.FRONTEND_ORIGIN?.split(',') ?? 'http://localhost:5173' }))
app.use(express.json({ limit: '6mb' }))
app.use('/api', rateLimit({ windowMs: 60_000, limit: 180, standardHeaders: 'draft-8', legacyHeaders: false }))

app.get('/api/health', async (_request, response) => {
  try {
    await prisma.$queryRaw`SELECT 1`
    return response.json({ status: 'ok', database: 'connected', timestamp: new Date().toISOString() })
  } catch {
    return response.status(503).json({ status: 'degraded', database: 'disconnected', timestamp: new Date().toISOString() })
  }
})

app.use('/api/auth', authRouter)
app.use('/api/admin', adminRouter)
app.use('/api/keys', keysRouter)
app.use('/api/dashboard', dashboardRouter)
app.use('/api', registryRouter)
app.use('/api', operationsRouter)

app.use((_request, response) => response.status(404).json({ error: 'Endpoint not found' }))
app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
  if (error instanceof ZodError) return response.status(400).json({ error: 'Request validation failed', details: error.issues })
  if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') return response.status(409).json({ error: 'A record with that unique value already exists' })
  console.error(error)
  return response.status(500).json({ error: 'Internal server error' })
})