import unittest
from statistics import mean, median
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app
from app.services import benchmark_computations as benchmarks
from app.services.computation_registry import REGISTRY


class TransformationTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def post(self, task, parameters, **extra):
        return self.client.post(
            "/api/computations/remote/execute",
            json={
                "task_id": task,
                "parameters": parameters,
                **extra,
            },
        )

    def test_each_category_has_actual_aggregates_and_version(self):
        metadata, rows = benchmarks.load_dataset("synthetic-transform-v2")
        self.assertEqual(metadata.version, "2.0.0")
        for task_id in ["income_band_benchmark", "age_group_benchmark"]:
            for key, values in REGISTRY[task_id].parameters.items():
                for value in values:
                    with self.subTest(task=task_id, category=value):
                        subset = [r for r in rows if r[key] == value]
                        rates = [
                            (r["monthly_income"] - r["monthly_expenses"])
                            / r["monthly_income"]
                            * 100
                            for r in subset
                        ]
                        result = self.post(task_id, {key: value}).json()
                        self.assertEqual(result["status"], "completed")
                        self.assertEqual(result["sample_size"], 20)
                        self.assertEqual(result["dataset"]["version"], "2.0.0")
                        self.assertTrue(result["dataset"]["synthetic"])
                        self.assertEqual(
                            result["output"]["savings_rate"]["mean"], round(mean(rates), 2)
                        )
                        self.assertEqual(
                            result["output"]["savings_rate"]["median"], round(median(rates), 2)
                        )
                        self.assertAlmostEqual(
                            result["output"]["expense_ratio"]["mean"], 100 - round(mean(rates), 2)
                        )

    def test_reject_exact_values_and_extra_fields_without_echo(self):
        for task, key, value in [
            ("income_band_benchmark", "income_band", "4000_6000"),
            ("age_group_benchmark", "age_group", "18_25"),
        ]:
            for field in [
                "monthly_income",
                "age",
                "name",
                "email",
                "phone",
                "accountReference",
                "password",
                "token",
                "governmentId",
            ]:
                for response in [
                    self.post(task, {key: value, field: "synthetic-private"}),
                    self.post(task, {key: value}, **{field: "synthetic-private"}),
                ]:
                    self.assertEqual(response.status_code, 422)
                    self.assertNotIn("synthetic-private", response.text)
                    self.assertEqual(set(response.json()), {"detail"})

    def test_reject_invalid_categories_types_and_nested_parameters(self):
        for task, key in [
            ("income_band_benchmark", "income_band"),
            ("age_group_benchmark", "age_group"),
        ]:
            for value in ["invalid", 5000, None, {"category": "private"}, ["18_25"]]:
                response = self.post(task, {key: value})
                self.assertEqual(response.status_code, 422)
                self.assertNotIn("private", response.text)
            self.assertEqual(self.post(task, {}).status_code, 422)

    def test_empty_and_insufficient_groups_safe(self):
        metadata, rows = benchmarks.load_dataset("synthetic-transform-v2")
        for records in [[], rows[:1]]:
            with patch.object(benchmarks, "load_dataset", return_value=(metadata, records)):
                for task, params in [
                    ("income_band_benchmark", {"income_band": "below_2000"}),
                    ("age_group_benchmark", {"age_group": "under_18"}),
                ]:
                    result = self.post(task, params).json()
                    self.assertEqual(result["status"], "unavailable")
                    self.assertIsNone(result["output"])
                    self.assertEqual(result["error"]["code"], "INSUFFICIENT_DATA")

    def test_new_dataset_does_not_change_original_benchmarks(self):
        result = self.post("savings_benchmark", {}).json()
        self.assertEqual(result["sample_size"], 48)
        self.assertEqual(result["dataset"]["version"], "1.0.0")
        self.assertEqual(result["output"]["statistics"]["mean"], 35.83)
