import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'

const { mockDb } = vi.hoisted(() => ({
  mockDb: {
    $queryRaw: vi.fn(),
    serializationRecord: { create: vi.fn() },
    auditLog: { create: vi.fn() },
    typeDefinition: { findMany: vi.fn() },
    aPIKey: { findUnique: vi.fn(), update: vi.fn() },
    user: { findUnique: vi.fn(), findMany: vi.fn() },
    dataset: { create: vi.fn() },
  },
}))

vi.mock('./lib/prisma.js', () => ({ prisma: mockDb }))

import { app } from './app.js'
import { signToken } from './middleware/auth.js'

describe('REST API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockDb.$queryRaw.mockResolvedValue(1)
    mockDb.serializationRecord.create.mockResolvedValue({ id: 'record-1' })
    mockDb.auditLog.create.mockResolvedValue({})
    mockDb.typeDefinition.findMany.mockResolvedValue([])
    mockDb.aPIKey.findUnique.mockResolvedValue({ id: 'key-1', userId: 'user-1' })
    mockDb.aPIKey.update.mockResolvedValue({})
    mockDb.user.findUnique.mockResolvedValue({ role: 'USER' })
    mockDb.dataset.create.mockResolvedValue({ id: 'dataset-1', name: 'mixed.json', format: 'json', rowCount: 2 })
  })

  it('reports database health through the health endpoint', async () => {
    const response = await request(app).get('/api/health')
    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({ status: 'ok', database: 'connected' })
  })

  it('uses the trusted proxy client IP for rate limiting', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      const response = await request(app)
        .get('/api/health')
        .set('Forwarded', 'for=198.51.100.10')
        .set('X-Forwarded-For', '198.51.100.10')

      expect(response.status).toBe(200)
      expect(error).not.toHaveBeenCalled()
    } finally {
      error.mockRestore()
    }
  })

  it('requires authentication for account-scoped APIs', async () => {
    const response = await request(app).get('/api/types')
    expect(response.status).toBe(401)
    expect(response.body.error).toMatch(/Authentication required/)
  })

  it('returns a tagged envelope and persists a successful serialization', async () => {
    const response = await request(app)
      .post('/api/serialize')
      .set('Authorization', `Bearer ${signToken('user-1')}`)
      .send({ data: { id: 8, exact: '1234567890.0100' }, hints: { '$.exact': 'decimal' } })

    expect(response.status).toBe(201)
    expect(response.body.envelope.data.value.exact).toMatchObject({ type: 'decimal', value: '1234567890.0100', scale: 4 })
    expect(mockDb.serializationRecord.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ sourceLanguage: 'JavaScript', destinationLanguage: 'Python', userId: 'user-1' }) }))
    expect(mockDb.auditLog.create).toHaveBeenCalledOnce()
  })

  it('rejects invalid registration input before database access', async () => {
    const response = await request(app).post('/api/auth/register').send({ email: 'not-an-email', password: 'short' })
    expect(response.status).toBe(400)
    expect(response.body.error).toMatch(/registration/i)
  })

  it('accepts a scoped API key as a bearer credential', async () => {
    const response = await request(app).get('/api/types').set('Authorization', 'Bearer tb_live_test-key')
    expect(response.status).toBe(200)
    expect(mockDb.aPIKey.findUnique).toHaveBeenCalledOnce()
    expect(mockDb.aPIKey.update).toHaveBeenCalledOnce()
  })

  it('denies a regular account access to the admin user list', async () => {
    const response = await request(app).get('/api/admin/users').set('Authorization', `Bearer ${signToken('user-1')}`)
    expect(response.status).toBe(403)
  })

  it('reports missing fields and mixed JSON types in uploaded datasets', async () => {
    const response = await request(app)
      .post('/api/datasets/upload')
      .set('Authorization', `Bearer ${signToken('user-1')}`)
      .send({ name: 'mixed.json', format: 'json', content: JSON.stringify([{ score: 2 }, { score: 'two', note: 'missing before' }]) })

    expect(response.status).toBe(201)
    expect(response.body.fields).toContainEqual(expect.objectContaining({ name: 'score', inconsistent: true, types: ['number', 'string'] }))
    expect(response.body.fields).toContainEqual(expect.objectContaining({ name: 'note', missing: 1 }))
  })
})