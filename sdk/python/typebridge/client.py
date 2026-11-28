"""Small standard-library client for the TypeBridge REST API."""

from __future__ import annotations

import json
import os
from typing import Any, Mapping
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


class TypeBridgeError(RuntimeError):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status


class TypeBridgeClient:
    def __init__(self, base_url: str | None = None, api_key: str | None = None, timeout: float = 20):
        self.base_url = (base_url or os.getenv("TYPEBRIDGE_API", "http://localhost:4000/api")).rstrip("/")
        self.api_key = api_key or os.getenv("TYPEBRIDGE_API_KEY")
        self.timeout = timeout

    def _request(self, method: str, path: str, payload: Mapping[str, Any] | None = None) -> dict[str, Any]:
        headers = {"Accept": "application/json"}
        body = None
        if payload is not None:
            headers["Content-Type"] = "application/json"
            body = json.dumps(payload, separators=(",", ":")).encode("utf-8")
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        request = Request(f"{self.base_url}/{path.lstrip('/')}", data=body, headers=headers, method=method)
        try:
            with urlopen(request, timeout=self.timeout) as response:
                content = response.read()
        except HTTPError as error:
            message = error.read().decode("utf-8", errors="replace")
            raise TypeBridgeError(error.code, message) from error
        except URLError as error:
            raise TypeBridgeError(0, str(error.reason)) from error
        return json.loads(content) if content else {}

    def serialize(
        self,
        data: Any,
        *,
        source_language: str = "Python",
        destination_language: str = "TypeScript",
        hints: Mapping[str, Any] | None = None,
        schema_id: str | None = None,
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "data": data,
            "sourceLanguage": source_language,
            "destinationLanguage": destination_language,
        }
        if hints:
            payload["hints"] = hints
        if schema_id:
            payload["schemaId"] = schema_id
        return self._request("POST", "/serialize", payload)

    def deserialize(self, envelope: Mapping[str, Any]) -> Any:
        return self._request("POST", "/deserialize", {"envelope": envelope})["data"]

    def validate(self, data: Any, *, schema_id: str) -> dict[str, Any]:
        return self._request("POST", "/validate", {"data": data, "schemaId": schema_id})

    def compare(self, original: Any, envelope: Mapping[str, Any]) -> dict[str, Any]:
        return self._request("POST", "/compare", {"original": original, "envelope": envelope})