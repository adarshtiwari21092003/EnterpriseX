from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_ready_when_database_connected(monkeypatch):
    monkeypatch.setattr("app.main.check_database", lambda: None)

    response = client.get("/ready")

    assert response.status_code == 200
    assert response.json()["database"] == "connected"


def test_summary_uses_database_metrics(monkeypatch):
    monkeypatch.setattr(
        "app.main.load_summary_metrics",
        lambda: {
            "revenue": 32750,
            "inventory_value": 54342.90,
            "open_purchase_orders": 3,
            "outstanding_invoices": 76565.43,
        },
    )

    response = client.get("/reports/summary")

    assert response.status_code == 200
    data = response.json()

    assert data["source"] == "postgresql"
    assert data["report_type"] == "live_database_summary"
    assert data["revenue"] == 32750
    assert data["inventory_value"] == 54342.90
    assert data["open_purchase_orders"] == 3
    assert data["outstanding_invoices"] == 76565.43


def test_balanced_journal():
    response = client.post("/finance/validate-journal", json={
        "reference": "TEST-100",
        "lines": [
            {"account_code": "1000", "debit": "125.00", "credit": "0"},
            {"account_code": "4000", "debit": "0", "credit": "125.00"},
        ],
    })

    assert response.status_code == 200
    assert response.json()["valid"] is True


def test_unbalanced_journal_rejected():
    response = client.post("/finance/validate-journal", json={
        "reference": "TEST-101",
        "lines": [
            {"account_code": "1000", "debit": "125.00", "credit": "0"},
            {"account_code": "4000", "debit": "0", "credit": "100.00"},
        ],
    })

    assert response.status_code == 422


def test_journal_requires_positive_totals():
    response = client.post("/finance/validate-journal", json={
        "reference": "TEST-102",
        "lines": [
            {"account_code": "1000", "debit": "0", "credit": "0"},
            {"account_code": "4000", "debit": "0", "credit": "0"},
        ],
    })

    assert response.status_code == 422
