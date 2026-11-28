import json
import os
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from typebridge import TypeBridgeClient


class FakeResponse:
    def __init__(self, payload):
        self.payload = json.dumps(payload).encode("utf-8")

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return None

    def read(self):
        return self.payload


class ClientTests(unittest.TestCase):
    @patch("typebridge.client.urlopen")
    def test_serialize_posts_language_and_exact_decimal_hints(self, mocked_urlopen):
        mocked_urlopen.return_value = FakeResponse({"id": "r1", "envelope": {"metadata": {"format": "TypeBridge"}}})
        client = TypeBridgeClient("http://localhost:4000/api", "tb_live_example")

        result = client.serialize(
            {"amount": "123456789012345.6700"},
            hints={"$.amount": {"type": "decimal", "precision": 19, "scale": 4}},
        )

        self.assertEqual(result["id"], "r1")
        request = mocked_urlopen.call_args.args[0]
        payload = json.loads(request.data)
        self.assertEqual(payload["hints"]["$.amount"]["scale"], 4)
        self.assertEqual(request.get_header("Authorization"), "Bearer tb_live_example")

    @patch("typebridge.client.urlopen")
    def test_deserialize_returns_reconstructed_value(self, mocked_urlopen):
        mocked_urlopen.return_value = FakeResponse({"data": {"amount": "1.20"}})
        result = TypeBridgeClient().deserialize({"metadata": {"format": "TypeBridge"}, "data": {"type": "object", "value": {}}})
        self.assertEqual(result, {"amount": "1.20"})


if __name__ == "__main__":
    unittest.main()