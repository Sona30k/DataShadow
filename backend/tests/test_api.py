import unittest

from fastapi.testclient import TestClient

from app.main import app


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_health_and_root(self):
        self.assertEqual(
            self.client.get("/api/health").json(),
            {"status": "ok", "service": "datashadow-api"},
        )
        self.assertEqual(self.client.get("/").status_code, 200)

    def test_no_personal_data_endpoints(self):
        self.assertEqual(
            set(app.openapi()["paths"]),
            {
                "/",
                "/api/health",
                "/api/computations/remote/tasks",
                "/api/computations/remote/execute",
            },
        )
        self.assertEqual(self.client.post("/api/health", json={}).status_code, 405)

    def test_cors(self):
        allowed = self.client.get("/api/health", headers={"Origin": "http://localhost:5173"})
        self.assertEqual(allowed.headers["access-control-allow-origin"], "http://localhost:5173")
        denied = self.client.get("/api/health", headers={"Origin": "https://untrusted.example"})
        self.assertNotIn("access-control-allow-origin", denied.headers)
