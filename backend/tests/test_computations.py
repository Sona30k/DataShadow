import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app
from app.schemas.computations import DatasetInfo, RemoteResult
from app.services import benchmark_computations as benchmarks
from app.services.computation_registry import REGISTRY


class ComputationTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def execute(self, task_id="savings_benchmark", parameters=None, **extra):
        return self.client.post(
            "/api/computations/remote/execute",
            json={
                "task_id": task_id,
                "parameters": parameters if parameters is not None else {},
                **extra,
            },
        )

    def test_catalog(self):
        response = self.client.get("/api/computations/remote/tasks")
        self.assertEqual(response.status_code, 200)
        tasks = response.json()
        self.assertEqual({t["task_id"] for t in tasks}, set(REGISTRY))
        self.assertTrue(all(t["dataset"]["synthetic"] and t["location"] == "REMOTE" for t in tasks))
        self.assertTrue(all("records" not in t and "records" not in t["dataset"] for t in tasks))

    def test_each_registered_task_and_schema(self):
        for task_id, task in REGISTRY.items():
            with self.subTest(task=task_id):
                params = {k: v[0] for k, v in task.parameters.items()}
                response = self.execute(task_id, params)
                self.assertEqual(response.status_code, 200)
                result = RemoteResult.model_validate(response.json())
                self.assertEqual(result.status, "completed")
                self.assertEqual(
                    result.sample_size,
                    20 if task.dataset_id == "synthetic-transform-v2" else 12 if params else 48,
                )
                self.assertGreaterEqual(result.server_duration_ms, 0)
                self.assertTrue(result.timestamp)
                self.assertEqual(
                    result.dataset.version,
                    "2.0.0" if task.dataset_id == "synthetic-transform-v2" else "1.0.0",
                )

    def test_mean_median_quartiles(self):
        result = benchmarks.statistics([10, 20, 30, 40], "percent")
        self.assertEqual(
            result.model_dump(),
            {"mean": 25.0, "median": 25.0, "q1": 17.5, "q3": 32.5, "unit": "percent"},
        )
        self.assertEqual(benchmarks.percentile([1, 2, 6, 8, 10], 0.5), 6)

    def test_aggregates_computed_from_fixed_records(self):
        rows = [{"monthly_income": 100, "monthly_expenses": value} for value in [10, 20, 30, 40]]
        self.assertEqual(benchmarks.savings(rows).statistics.mean, 75.0)
        self.assertEqual(benchmarks.expenses(rows).statistics.mean, 25.0)
        self.assertEqual(benchmarks.occupation(rows).savings_rate.q1, 67.5)

    def test_region_breakdown(self):
        rows = [
            {
                "monthly_expenses": value,
                "breakdown": {
                    "housing": value / 2,
                    "food": value / 4,
                    "transport": value / 8,
                    "other": value / 8,
                },
            }
            for value in [100, 200, 300, 400]
        ]
        output = benchmarks.region(rows)
        self.assertEqual(output.monthly_expenses.mean, 250.0)
        self.assertEqual(output.mean_expense_breakdown_cu.housing, 125.0)

    def test_all_allowed_categories(self):
        for task_id in ["occupation_benchmark", "regional_benchmark"]:
            for key, values in REGISTRY[task_id].parameters.items():
                for value in values:
                    self.assertEqual(self.execute(task_id, {key: value}).json()["sample_size"], 12)

    def test_invalid_missing_and_wrong_type_categories(self):
        for params in [
            {},
            {"occupation_category": "Doctor secret"},
            {"occupation_category": 7},
            {"occupation_category": None},
            {"occupation_category": {"secret": "value"}},
        ]:
            self.assertEqual(self.execute("occupation_benchmark", params).status_code, 422)
        self.assertEqual(
            self.execute("regional_benchmark", {"region_category": "real city"}).status_code, 422
        )

    def test_unknown_task(self):
        response = self.execute("private task value")
        self.assertEqual(response.status_code, 422)
        self.assertNotIn("private task value", response.text)

    def test_reject_raw_data_every_level_without_echo(self):
        for field in [
            "name",
            "email",
            "phone",
            "accountReference",
            "monthlyIncome",
            "monthlyExpenses",
            "password",
            "token",
            "profile",
            "classification",
            "localResult",
        ]:
            for response in [
                self.execute(**{field: {"private-key": "private-value"}}),
                self.execute(parameters={field: {"private-key": "private-value"}}),
            ]:
                with self.subTest(field=field):
                    self.assertEqual(response.status_code, 422)
                    self.assertNotIn("private-value", response.text)
                    self.assertNotIn("private-key", response.text)
                    self.assertEqual(set(response.json()), {"detail"})

    def test_category_extra_fields_rejected(self):
        self.assertEqual(
            self.execute(
                "occupation_benchmark", {"occupation_category": "student", "email": "private"}
            ).status_code,
            422,
        )
        self.assertEqual(
            self.execute(
                "regional_benchmark", {"region_category": "demo_north", "city": "private"}
            ).status_code,
            422,
        )

    def test_malformed_and_missing_body_sanitized(self):
        response = self.client.post(
            "/api/computations/remote/execute",
            content='{"password":"secret",',
            headers={"Content-Type": "application/json"},
        )
        self.assertEqual(response.status_code, 422)
        self.assertNotIn("secret", response.text)
        self.assertEqual(self.client.post("/api/computations/remote/execute").status_code, 422)

    def test_empty_and_insufficient_datasets(self):
        metadata = DatasetInfo(
            id="synthetic-finance-v1",
            name="Fixture",
            version="test",
            provenance="Fictional test records",
        )
        for records in [[], [{"monthly_income": 100, "monthly_expenses": 20}]]:
            with patch.object(benchmarks, "load_dataset", return_value=(metadata, records)):
                result = self.execute().json()
                self.assertEqual(result["status"], "unavailable")
                self.assertIsNone(result["output"])
                self.assertEqual(result["sample_size"], len(records))
                self.assertEqual(result["error"]["code"], "INSUFFICIENT_DATA")

    def test_server_errors_sanitized(self):
        with patch.object(
            benchmarks, "load_dataset", side_effect=RuntimeError("private stack detail")
        ):
            for response in [self.execute(), self.client.get("/api/computations/remote/tasks")]:
                self.assertEqual(response.status_code, 500)
                self.assertNotIn("private", response.text)

    def test_post_preflight(self):
        response = self.client.options(
            "/api/computations/remote/execute",
            headers={
                "Origin": "http://127.0.0.1:5173",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type",
            },
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn("POST", response.headers["access-control-allow-methods"])
