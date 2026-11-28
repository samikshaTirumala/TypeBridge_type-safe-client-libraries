package typebridge

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

type Client struct {
	BaseURL string
	APIKey  string
	HTTP    *http.Client
}

type APIError struct {
	Status int
	Body   string
}

func (e *APIError) Error() string { return fmt.Sprintf("TypeBridge HTTP %d: %s", e.Status, e.Body) }

func NewClient(baseURL, apiKey string) *Client {
	return &Client{BaseURL: strings.TrimRight(baseURL, "/"), APIKey: apiKey, HTTP: &http.Client{Timeout: 20 * time.Second}}
}

func (c *Client) post(path string, payload any) (json.RawMessage, error) {
	encoded, err := json.Marshal(payload)
	if err != nil { return nil, err }
	req, err := http.NewRequest(http.MethodPost, c.BaseURL+path, bytes.NewReader(encoded))
	if err != nil { return nil, err }
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+c.APIKey)
	res, err := c.HTTP.Do(req)
	if err != nil { return nil, err }
	defer res.Body.Close()
	body, err := io.ReadAll(res.Body)
	if err != nil { return nil, err }
	if res.StatusCode >= 400 { return nil, &APIError{Status: res.StatusCode, Body: string(body)} }
	return json.RawMessage(body), nil
}

func (c *Client) Serialize(data any, destination string, hints map[string]any) (json.RawMessage, error) {
	return c.post("/serialize", map[string]any{"data": data, "sourceLanguage": "Go", "destinationLanguage": destination, "hints": hints})
}

func (c *Client) Deserialize(envelope json.RawMessage) (json.RawMessage, error) {
	response, err := c.post("/deserialize", map[string]any{"envelope": envelope})
	if err != nil { return nil, err }
	var decoded struct { Data json.RawMessage `json:"data"` }
	if err := json.Unmarshal(response, &decoded); err != nil { return nil, err }
	return decoded.Data, nil
}

func (c *Client) Validate(data any, schemaID string) (json.RawMessage, error) {
	return c.post("/validate", map[string]any{"data": data, "schemaId": schemaID})
}