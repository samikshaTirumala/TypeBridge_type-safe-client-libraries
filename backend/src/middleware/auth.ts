import type { NextFunction, Request, Response } from 'express'
import { createHash } from 'node:crypto'
import jwt from 'jsonwebtoken'
import { prisma } from '../lib/prisma.js'

declare global {
  namespace Express {
    interface Request {
      userId?: string
    }
  }
}

export function signToken(userId: string) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET ?? 'development-only-secret-change-me', { expiresIn: '12h' })
}

export async function requireAuth(request: Request, response: Response, next: NextFunction) {
  const token = request.headers.authorization?.replace(/^Bearer\s+/i, '')
  if (!token) return response.status(401).json({ error: 'Authentication required' })

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET ?? 'development-only-secret-change-me')
    if (typeof payload === 'string' || typeof payload.sub !== 'string') throw new Error('Invalid token subject')
    request.userId = payload.sub
    return next()
  } catch {
    if (token.startsWith('tb_live_')) {
      const keyHash = createHash('sha256').update(token).digest('hex')
      const key = await prisma.aPIKey.findUnique({ where: { keyHash }, select: { id: true, userId: true } })
      if (key) {
        request.userId = key.userId
        void prisma.aPIKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } }).catch(() => undefined)
        return next()
      }
    }
    return response.status(401).json({ error: 'Invalid or expired access token' })
  }
}

export function requireRole(...roles: string[]) {
  return async (request: Request, response: Response, next: NextFunction) => {
    if (!request.userId) return response.status(401).json({ error: 'Authentication required' })
    const user = await prisma.user.findUnique({ where: { id: request.userId }, select: { role: true } })
    if (!user || !roles.includes(user.role)) return response.status(403).json({ error: 'Insufficient permissions' })
    return next()
  }
}