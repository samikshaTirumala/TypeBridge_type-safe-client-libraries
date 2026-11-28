import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { Prisma, PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  const email = (process.env.DEMO_EMAIL ?? 'demo@typebridge.local').toLowerCase()
  const password = process.env.DEMO_PASSWORD ?? 'TypeBridge-demo-2026!'
  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { name: 'TypeBridge Demo', email, passwordHash: await bcrypt.hash(password, 12), role: 'ADMIN' },
  })

  const definitions = [
    { name: 'CurrencyAmount', primitive: 'Decimal', description: 'Exact decimal amount with explicit precision and scale.', rules: { precision: 18, scale: 4, nullable: false } },
    { name: 'UTCDateTime', primitive: 'Timestamp', description: 'ISO-8601 timestamp normalized to UTC.', rules: { timezone: 'UTC', nullable: false } },
    { name: 'ExternalIdentifier', primitive: 'String', description: 'Identifier retained as a string to avoid cross-runtime integer limits.', rules: { nullable: false } },
    { name: 'OptionalText', primitive: 'String', description: 'Nullable descriptive text.', rules: { nullable: true } },
  ]
  for (const definition of definitions) {
    await prisma.typeDefinition.upsert({
      where: { userId_name: { userId: user.id, name: definition.name } },
      update: {},
      create: { ...definition, rules: definition.rules as Prisma.InputJsonValue, userId: user.id },
    })
  }

  const orderSchema = await prisma.schema.upsert({
    where: { userId_name: { userId: user.id, name: 'EcommerceOrder' } },
    update: {},
    create: { userId: user.id, name: 'EcommerceOrder', description: 'Order event with a precise total and UTC placement timestamp.' },
  })
  await prisma.schemaVersion.upsert({
    where: { schemaId_version: { schemaId: orderSchema.id, version: 1 } },
    update: {},
    create: {
      schemaId: orderSchema.id,
      version: 1,
      definition: {
        $schema: 'https://json-schema.org/draft/2020-12/schema',
        type: 'object',
        properties: {
          orderId: { type: 'integer', minimum: 1 },
          customerId: { type: 'string', minLength: 1 },
          total: { type: 'string', pattern: '^-?\\d+(?:\\.\\d+)?$' },
          placedAt: { type: 'string', format: 'date-time' },
          status: { type: 'string', enum: ['pending', 'paid', 'fulfilled', 'cancelled'] },
        },
        required: ['orderId', 'customerId', 'total', 'placedAt', 'status'],
        additionalProperties: false,
      } as Prisma.InputJsonValue,
    },
  })

  console.log(`Seeded registry metadata for ${email}; no operation history was seeded.`)
}

main().finally(async () => prisma.$disconnect())