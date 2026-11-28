# TypeScript SDK

The SDK uses the Fetch API and requires no runtime dependency. Create an API key in the application Settings page and pass it to the client.

```ts
import { TypeBridgeClient } from './client.js'

const client = new TypeBridgeClient({ apiKey: process.env.TYPEBRIDGE_API_KEY })
const encoded = await client.serialize(
  { invoiceId: 'inv-42', amount: '9876543210.1200' },
  { destinationLanguage: 'Python', hints: { '$.amount': { type: 'decimal', precision: 14, scale: 4 } } },
)
const restored = await client.deserialize(encoded.envelope)
```

Run the SDK tests from the repository root with `node --import tsx --test sdk/typescript/client.test.ts`.