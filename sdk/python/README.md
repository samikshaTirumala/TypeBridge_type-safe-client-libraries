# Python SDK

The client uses only the Python standard library. Point `TYPEBRIDGE_API` at the API base URL and set `TYPEBRIDGE_API_KEY` to a key created in Settings, or pass both values to `TypeBridgeClient`.

```python
from typebridge import TypeBridgeClient

client = TypeBridgeClient()
record = client.serialize(
    {"invoice": "INV-204", "amount": "1234567890.0100"},
    hints={"$.amount": {"type": "decimal", "precision": 14, "scale": 4}},
)
value = client.deserialize(record["envelope"])
print(value)
```

From the repository root, run the tests with `python -m unittest discover -s sdk/python/tests`.