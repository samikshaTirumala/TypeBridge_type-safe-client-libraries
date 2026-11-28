# Language SDK adapters

The language adapters send authenticated REST calls to the TypeBridge API; they do not launch cross-language runtimes on the server. Create an API key in Settings and set `TYPEBRIDGE_API_KEY`. `TYPEBRIDGE_API` defaults to `http://localhost:4000/api`.

- [Python](python/README.md): standard library client, tested with `python -m unittest discover -s sdk/python/tests` from the repository root.
- [TypeScript](typescript/README.md): Fetch client, tested with `node --import tsx --test sdk/typescript/client.test.ts` from the repository root.
- Java: JDK 17+ and Maven. Run `mvn -f sdk/java/pom.xml package`, then `mvn -f sdk/java/pom.xml exec:java -Dexec.mainClass=analytics.typebridge.Example`.
- C#: .NET 8 SDK. Run `dotnet run --project sdk/csharp/TypeBridge.Example.csproj`.
- Go: Go 1.22+. From `sdk/go`, run `go run ./cmd/example`.
- C++: C++17, CMake, libcurl, and nlohmann-json. Run `cmake -S sdk/cpp -B sdk/cpp/build`, `cmake --build sdk/cpp/build`, then `sdk/cpp/build/typebridge_example` (on Windows, run `sdk/cpp/build/Debug/typebridge_example.exe`).

Each example demonstrates a serialize/deserialize round-trip with an exact decimal string. API validation methods are exposed by each client adapter.