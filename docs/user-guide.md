# User guide

1. Start Docker PostgreSQL, apply migrations, and seed registry metadata using the root README commands.
2. Sign in with the seeded demo account or create a new account.
3. Use **Serialization** to provide JSON, optional type hints, and language labels. Serialize, deserialize, then compare the reconstructed result.
4. Register schemas in **Schema registry**. Updates append a new immutable schema version. Pick a schema in the serialization playground to validate before recording a run.
5. Add reusable primitive definitions in **Type registry**. Rules are stored as JSON metadata.
6. Upload `.json` arrays of objects or `.csv` files in **Datasets**. Inspect the records and remove datasets from the list when no longer needed.
7. Run the benchmark with a representative payload. Each result records the measured average round-trip duration, payload bytes, throughput, and exact comparison result.
8. Use **API console** for authenticated requests under the local `/api` base path. External URLs are intentionally disabled.
9. Download CSV or PDF summaries from **Reports**. The report only contains records for the signed-in account.
10. Create an API key in **Settings & security** for an SDK. Copy it at creation; only its prefix and metadata are retained afterward.

The dashboard starts with zero operation history even after seeding. Its activity numbers change only after actual API operations.