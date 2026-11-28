using System.Text.Json;
using TypeBridge;

var key = Environment.GetEnvironmentVariable("TYPEBRIDGE_API_KEY");
if (string.IsNullOrWhiteSpace(key)) throw new InvalidOperationException("Set TYPEBRIDGE_API_KEY to an API key from Settings.");
var baseUrl = Environment.GetEnvironmentVariable("TYPEBRIDGE_API") ?? "http://localhost:4000/api";
using var client = new TypeBridgeClient(baseUrl, key);
var data = new { orderId = 7318, total = "12345678901234567890.2500" };
var hints = new Dictionary<string, object> { ["$.total"] = new { type = "decimal", precision = 24, scale = 4 } };
using var serialized = await client.SerializeAsync(data, "Python", hints);
Console.WriteLine(JsonSerializer.Serialize(serialized.RootElement, new JsonSerializerOptions { WriteIndented = true }));
using var decoded = await client.DeserializeAsync(serialized.RootElement.GetProperty("envelope"));
Console.WriteLine($"Decoded: {decoded.RootElement.GetProperty("data")}");