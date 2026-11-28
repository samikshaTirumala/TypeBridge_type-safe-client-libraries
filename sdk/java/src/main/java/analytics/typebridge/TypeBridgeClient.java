package analytics.typebridge;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;

public final class TypeBridgeClient {
    private final String baseUrl;
    private final String apiKey;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    private final ObjectMapper json = new ObjectMapper();

    public TypeBridgeClient(String baseUrl, String apiKey) {
        this.baseUrl = baseUrl.replaceAll("/$", "");
        this.apiKey = apiKey;
    }

    public JsonNode serialize(JsonNode data, String destination, JsonNode hints) throws Exception {
        ObjectNode body = json.createObjectNode().set("data", data);
        body.put("sourceLanguage", "Java");
        body.put("destinationLanguage", destination);
        if (hints != null) body.set("hints", hints);
        return post("/serialize", body);
    }

    public JsonNode deserialize(JsonNode envelope) throws Exception {
        return post("/deserialize", json.createObjectNode().set("envelope", envelope)).get("data");
    }

    public JsonNode validate(JsonNode data, String schemaId) throws Exception {
        ObjectNode body = json.createObjectNode().set("data", data);
        body.put("schemaId", schemaId);
        return post("/validate", body);
    }

    private JsonNode post(String path, JsonNode body) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create(baseUrl + path))
            .header("Content-Type", "application/json")
            .header("Authorization", "Bearer " + apiKey)
            .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)))
            .build();
        HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
        JsonNode result = json.readTree(response.body());
        if (response.statusCode() >= 400) throw new IllegalStateException("TypeBridge HTTP " + response.statusCode() + ": " + result.path("error").asText());
        return result;
    }
}