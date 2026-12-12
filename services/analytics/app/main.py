import os
from decimal import Decimal
from typing import List

import psycopg
from psycopg.rows import dict_row
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field


app = FastAPI(
    title="EnterpriseX Analytics Service",
    version="1.1.0",
    description="PostgreSQL-backed ERP reporting and finance validation service."
)


class JournalLine(BaseModel):
    account_code: str = Field(min_length=3, max_length=12)
    debit: Decimal = Field(default=Decimal("0"), ge=0)
    credit: Decimal = Field(default=Decimal("0"), ge=0)


class JournalRequest(BaseModel):
    reference: str = Field(min_length=2, max_length=40)
    lines: List[JournalLine] = Field(min_length=2)


def check_database():
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        raise HTTPException(
            status_code=503,
            detail="Analytics database configuration is unavailable."
        )

    try:
        with psycopg.connect(database_url, connect_timeout=5) as connection:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                cursor.fetchone()
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Analytics database is unavailable."
        )


def load_summary_metrics():
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        raise HTTPException(
            status_code=503,
            detail="Analytics database configuration is unavailable."
        )

    query = """
        SELECT
            (
                SELECT COALESCE(SUM(total), 0)
                FROM "SalesOrder"
                WHERE status::text = 'PAID'
            ) AS revenue,

            (
                SELECT COALESCE(SUM(quantity * "unitCost"), 0)
                FROM "InventoryItem"
            ) AS inventory_value,

            (
                SELECT COUNT(*)
                FROM "PurchaseOrder"
                WHERE status::text IN ('PENDING_APPROVAL', 'APPROVED')
            ) AS open_purchase_orders,

            (
                SELECT COALESCE(SUM(total), 0)
                FROM "Invoice"
                WHERE status::text NOT IN ('PAID', 'CANCELLED')
            ) AS outstanding_invoices
    """

    try:
        with psycopg.connect(database_url, connect_timeout=5) as connection:
            with connection.cursor(row_factory=dict_row) as cursor:
                cursor.execute(query)
                return cursor.fetchone()
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Unable to retrieve analytics from the database."
        )


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "enterprisex-analytics"
    }


@app.get("/ready")
def ready():
    check_database()
    return {
        "ready": True,
        "database": "connected"
    }


@app.get("/reports/summary")
def summary():
    metrics = load_summary_metrics()

    return {
        "currency": "INR",
        "revenue": float(metrics["revenue"]),
        "inventory_value": float(metrics["inventory_value"]),
        "open_purchase_orders": int(metrics["open_purchase_orders"]),
        "outstanding_invoices": float(metrics["outstanding_invoices"]),
        "source": "postgresql",
        "report_type": "live_database_summary"
    }


@app.post("/finance/validate-journal")
def validate_journal(payload: JournalRequest):
    debit = sum(
        (line.debit for line in payload.lines),
        Decimal("0")
    )
    credit = sum(
        (line.credit for line in payload.lines),
        Decimal("0")
    )

    if debit <= 0 or credit <= 0:
        raise HTTPException(
            status_code=422,
            detail="Journal requires positive debit and credit totals."
        )

    if debit != credit:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "UNBALANCED_JOURNAL",
                "debit": str(debit),
                "credit": str(credit)
            }
        )

    return {
        "valid": True,
        "reference": payload.reference,
        "debit_total": str(debit),
        "credit_total": str(credit)
    }
