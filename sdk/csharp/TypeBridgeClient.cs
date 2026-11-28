using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace TypeBridge;

public sealed class TypeBridgeClient : IDisposable
{
    private readonly HttpClient http;

    public TypeBridgeClient(string baseUrl, string apiKey, HttpClient? client = null)
    {
        http = client ?? new HttpClient();
        http.BaseAddress = new Uri(baseUrl.TrimEnd('/') + "/");
        http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
    }

    public Task<JsonDocument> SerializeAsync<T>(T data, string destinationLanguage, object? hints = null, CancellationToken cancellationToken = default) =>
        PostAsync("serialize", new { data, sourceLanguage = "C#", destinationLanguage, hints }, cancellationToken);

    public async Task<JsonDocument> DeserializeAsync(JsonElement envelope, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsJsonAsync("deserialize", new { envelope }, cancellationToken);
        return await ReadResult(response, cancellationToken);
    }

    public Task<JsonDocument> ValidateAsync<T>(T data, string schemaId, CancellationToken cancellationToken = default) =>
        PostAsync("validate", new { data, schemaId }, cancellationToken);

    private async Task<JsonDocument> PostAsync(string path, object payload, CancellationToken cancellationToken)
    {
        using var response = await http.PostAsJsonAsync(path, payload, cancellationToken);
        return await ReadResult(response, cancellationToken);
    }

    private static async Task<JsonDocument> ReadResult(HttpResponseMessage response, CancellationToken cancellationToken)
    {
        var content = await response.Content.ReadAsStringAsync(cancellationToken);
        var result = JsonDocument.Parse(content);
        if (!response.IsSuccessStatusCode)
            throw new HttpRequestException(result.RootElement.TryGetProperty("error", out var error) ? error.GetString() : "TypeBridge request failed", null, response.StatusCode);
        return result;
    }

    public void Dispose() => http.Dispose();
}