# Architecture

```mermaid
flowchart TD
  C[Client SDKs: Python, Java, TypeScript, C#, Go, C++] --> H[REST API / HTTP]
  H --> A[Express API and request validation]
  A --> V[Validation and compatibility]
  A --> S[Type-aware serialization and deserialization]
  V --> P[(PostgreSQL / Prisma)]
  S --> P
  P --> N[Analytics and measured benchmarks]
  N --> R[React workspace]
```

The API is organized around Express routers, an authentication middleware, Prisma persistence, and dedicated serialization logic. Every persisted workspace row is scoped to its owning user. JSON Schema versions are immutable once written; updating a schema increments its version and appends a new definition.

## TypeBridge envelope

Each node has a `type` and `value`. Objects contain tagged child nodes; arrays contain tagged elements. Decimal and bigint values are stored as decimal strings. Decimal nodes include `precision` and `scale`. Date and timestamp hints keep temporal intent explicit while retaining an ISO string representation.

Ordinary JSON numbers outside JavaScript's safe integer range are rejected. Send large integer and exact decimal data as strings and supply path hints, for example `{"$.amount":{"type":"decimal","precision":18,"scale":4}}`.

## Boundaries

The server performs TypeBridge encoding, decoding, JSON Schema validation, dataset parsing, and benchmarking. Language names are metadata; no foreign runtime is spawned. Benchmark values measure the current API host and payload, not a cross-language performance comparison.