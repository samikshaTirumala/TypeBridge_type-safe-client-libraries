package analytics.typebridge;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

public final class Example {
    public static void main(String[] args) throws Exception {
        String key = System.getenv("TYPEBRIDGE_API_KEY");
        if (key == null || key.isBlank()) throw new IllegalStateException("Set TYPEBRIDGE_API_KEY to an API key from Settings.");
        ObjectMapper json = new ObjectMapper();
        TypeBridgeClient client = new TypeBridgeClient(System.getenv().getOrDefault("TYPEBRIDGE_API", "http://localhost:4000/api"), key);
        JsonNode data = json.readTree("{\"orderId\":7318,\"total\":\"12345678901234567890.2500\"}");
        JsonNode hints = json.readTree("{\"$.total\":{\"type\":\"decimal\",\"precision\":24,\"scale\":4}}");
        JsonNode serialized = client.serialize(data, "Python", hints);
        System.out.println(serialized.toPrettyString());
        System.out.println("Decoded: " + client.deserialize(serialized.get("envelope")).toPrettyString());
    }
}