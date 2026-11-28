# REST API

Base URL: `http://localhost:4000/api`. Protected routes accept `Authorization: Bearer <JWT-or-api-key>`. Requests and responses use JSON unless noted. Registration requires a password with at least 10 characters.

## Authentication

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/register` | Create account: `{name,email,password}` |
| POST | `/auth/login` | Login: `{email,password}`; returns token and user |
| GET | `/auth/profile` | Current account |
| GET/POST | `/keys` | List key metadata / create `{name}`; raw secret is returned once |
| DELETE | `/keys/:id` | Revoke an owned API key |
| GET | `/admin/users` | List accounts; ADMIN role required |

## Registry and operations

| Method | Path | Purpose |
|---|---|---|
| GET/POST | `/types` | List (optional `?search=`) / create a type definition |
| PUT/DELETE | `/types/:id` | Update / delete an owned definition |
| GET/POST | `/schemas` | List version summaries / create schema version 1 |
| GET/PUT/DELETE | `/schemas/:id` | Read history / update metadata or append version / delete |
| POST | `/serialize` | `{data,hints?,sourceLanguage?,destinationLanguage?,schemaId?}` |
| POST | `/deserialize` | `{envelope}` |
| POST | `/compare` | `{original,envelope}` |
| POST | `/validate` | `{data,schemaId}` or `{data,schema}` |
| POST | `/compatibility/check` | `{previous,next}` JSON Schema documents |

Serialization returns `{id,envelope,durationMs}` and stores the result. Unsupported values, invalid hints, schema violations, or unsafe integers return a 4xx response. Validation returns `{id,valid,errors}`.

## Datasets, analytics, reports

| Method | Path | Purpose |
|---|---|---|
| GET | `/datasets` | List account datasets |
| POST | `/datasets/upload` | `{name,format:"json"|"csv",content}`; JSON must be an array of objects |
| GET/DELETE | `/datasets/:id` | Read records / delete dataset |
| POST | `/benchmarks/run` | `{data,iterations?}` with 1–1000 measured round trips |
| GET | `/benchmarks` | Recent benchmark measurements |
| GET | `/benchmarks/:id` | Read one owned benchmark |
| GET | `/dashboard/overview` | DB-derived workspace counts and activity |
| GET | `/dashboard/analytics` | Daily operation/latency and language distribution |
| GET | `/dashboard/activity` | Recent operation records |
| GET | `/dashboard/reports/analytics?format=json\|csv` | Account report data / downloadable CSV |
| GET | `/health` | API and PostgreSQL availability |

All records are account-scoped. The API applies request rate limits and validates request bodies before persistence.