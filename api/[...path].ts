import type { Request, Response } from 'express'

export default async function handler(request: Request, response: Response) {
  const { app } = await import('../backend/src/app.js')
  app(request, response)
}
