import unittest

from fastapi.testclient import TestClient

from main import app, reserve_run


class ApiBoundaryTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_configuration_status_and_browser_access(self):
        origin = "https://multi-agent-research-system-six.vercel.app"
        response = self.client.get("/api/status", headers={"Origin": origin})
        self.assertEqual(set(response.json()), {"ready"})
        self.assertEqual(response.headers["access-control-allow-origin"], origin)
        self.assertEqual(response.headers["cache-control"], "no-store")

    def test_request_limits_apply_to_both_routes(self):
        for path in ("/api/research", "/api/research/stream"):
            with self.subTest(path=path):
                response = self.client.post(path, json={"topic": "test"}, headers={"Origin": "https://example.org"})
                self.assertEqual(response.status_code, 403)
                self.assertEqual(self.client.post(path, content="test").status_code, 415)
                self.assertEqual(self.client.post(path, json={"topic": " "}).status_code, 422)
                self.assertEqual(self.client.post(path, json={"topic": "a" * 17000}).status_code, 413)
                chunks = iter([b"a" * 9000, b"b" * 9000])
                response = self.client.post(path, content=chunks, headers={"Content-Type": "application/json"})
                self.assertEqual(response.status_code, 413)

    def test_busy_response_and_slot_release(self):
        first, second = reserve_run(), reserve_run()
        next(first)
        next(second)
        try:
            response = self.client.post("/api/research", json={"topic": "test"})
            self.assertEqual(response.status_code, 429)
            self.assertIn("retry-after", response.headers)
        finally:
            first.close()
            second.close()
        check = reserve_run()
        next(check)
        check.close()
