"""Unit tests for scenario snapshot validation.

100% Python Standard Library — Zero External Dependencies.
"""

from __future__ import annotations

import unittest

from agent_mock_twin.matcher import validate_snapshot


def _snap(**kw):
    base = {"version": 1, "name": "demo",
            "routes": [{"method": "POST", "path": "/v1/chat/completions",
                        "response_status": 200, "latency_ms": 25, "chaos": "off"}],
            "config": {"base_latency_ms": 25}}
    base.update(kw)
    return base


class TestValidateSnapshot(unittest.TestCase):
    def test_valid_snapshot_passes_clean(self):
        ok, errors = validate_snapshot(_snap())
        self.assertTrue(ok)
        self.assertEqual(errors, [])

    def test_rejects_non_object(self):
        for bad in (None, [], "x", 42):
            ok, errors = validate_snapshot(bad)
            self.assertFalse(ok)
            self.assertTrue(errors)

    def test_rejects_bad_version_and_name(self):
        ok, _ = validate_snapshot(_snap(version=2))
        self.assertFalse(ok)
        ok, _ = validate_snapshot(_snap(name=""))
        self.assertFalse(ok)
        ok, _ = validate_snapshot(_snap(name="x" * 81))
        self.assertFalse(ok)

    def test_rejects_empty_routes(self):
        ok, errors = validate_snapshot(_snap(routes=[]))
        self.assertFalse(ok)
        self.assertTrue(errors)

    def test_flags_bad_route_fields(self):
        ok, errors = validate_snapshot(_snap(routes=[
            {"method": "FROB", "path": "nope", "response_status": 99,
             "latency_ms": 99999, "chaos": "meltdown"},
        ]))
        self.assertFalse(ok)
        self.assertGreaterEqual(len(errors), 4)

    def test_rejects_bad_config(self):
        ok, _ = validate_snapshot(_snap(config="flat"))
        self.assertFalse(ok)
        ok, _ = validate_snapshot(_snap(config={"base_latency_ms": "fast"}))
        self.assertFalse(ok)

    def test_missing_optional_fields_default_safely(self):
        ok, errors = validate_snapshot({"version": 1, "name": "n",
                                        "routes": [{"path": "/x"}]})
        self.assertTrue(ok)
        self.assertEqual(errors, [])

    def test_never_raises_on_garbage(self):
        ok, errors = validate_snapshot({"version": None, "name": None,
                                        "routes": [None, 42, {"method": None,
                                                              "path": None,
                                                              "response_status": "x",
                                                              "latency_ms": "y",
                                                              "chaos": []}],
                                        "config": {"base_latency_ms": {}}})
        self.assertFalse(ok)
        self.assertTrue(errors)


if __name__ == "__main__":
    unittest.main()
