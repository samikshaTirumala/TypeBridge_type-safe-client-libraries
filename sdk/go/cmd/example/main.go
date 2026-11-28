package main

import (
	"encoding/json"
	"fmt"
	"os"

	typebridge "github.com/typebridge-analytics/sdk-go"
)

func main() {
	key := os.Getenv("TYPEBRIDGE_API_KEY")
	if key == "" { panic("set TYPEBRIDGE_API_KEY to an API key from Settings") }
	baseURL := os.Getenv("TYPEBRIDGE_API")
	if baseURL == "" { baseURL = "http://localhost:4000/api" }
	client := typebridge.NewClient(baseURL, key)
	data := map[string]any{"orderId": 7318, "total": "12345678901234567890.2500"}
	hints := map[string]any{"$.total": map[string]any{"type": "decimal", "precision": 24, "scale": 4}}
	encoded, err := client.Serialize(data, "Python", hints)
	if err != nil { panic(err) }
	var result struct { Envelope json.RawMessage `json:"envelope"` }
	if err := json.Unmarshal(encoded, &result); err != nil { panic(err) }
	decoded, err := client.Deserialize(result.Envelope)
	if err != nil { panic(err) }
	fmt.Printf("Envelope: %s\nDecoded: %s\n", encoded, decoded)
}