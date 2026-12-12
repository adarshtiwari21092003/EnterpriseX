# EnterpriseX - Integrated Finance, Procurement, Inventory & Sales ERP

A modular ERP implementation starter aligned to the supplied EnterpriseX assessment handbook.
It includes a polished Next.js dashboard, Express REST API, FastAPI analytics service, PostgreSQL/Prisma data model, Redis, Docker Compose, tests, CI, OpenAPI notes, and demo data.

> **Implementation honesty:** This repository is a runnable foundation/demo, not a claim that all 15 advanced assessments are production-complete. Email/vendor integrations are mock adapters; AI uses deterministic local responses unless configured with a provider; approval/payment actions are demo workflows. See `docs/IMPLEMENTATION-STATUS.md`.

## Quick start (Docker)
1. Install Docker Desktop.
2. Copy `.env.example` to `.env` and keep the demo values for local use.
3. Run:
   ```bash
   docker compose up --build
   ```
4. Open:
   - Web: http://localhost:3000
   - API health: http://localhost:4000/health
   - API docs: http://localhost:4000/api/docs
   - Python analytics: http://localhost:8000/docs

Demo login:
- `admin@enterprisex.local`
- `EnterpriseX@123`

The demo login is seeded for local demonstration only. Change credentials and secrets before any deployment.

## Local development
- Node.js 22+
- Python 3.11+
- PostgreSQL 16+
- Redis 7+

```bash
npm install
npm run dev
```
The root scripts run the web and API packages. For Python:
```bash
cd services/analytics
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## Architecture
- `apps/web`: Next.js App Router UI (responsive dashboard, module navigation, assistant panel)
- `apps/api`: Express v1 REST API, validation, RBAC, audit events, domain routes
- `services/analytics`: FastAPI reporting/finance validation service
- PostgreSQL: authoritative business records
- Redis: cache/job infrastructure placeholder
- Prisma schema: relational model and constraints
- GitHub Actions: lint/build/test checks

## API
Base URL: `/api/v1`
- `GET /dashboard/summary`
- `GET /vendors`
- `POST /vendors`
- `GET /purchase-orders`
- `POST /purchase-orders`
- `POST /purchase-orders/:id/approve`
- `POST /goods-receipts`
- `GET /inventory`
- `GET /sales-orders`
- `POST /sales-orders`
- `POST /invoices`
- `GET /finance/accounts`
- `POST /finance/journals`
- `GET /audit`
- `POST /assistant`

All API responses use `{ "success": true, "data": ... }` or `{ "success": false, "error": { "code": "...", "message": "..." }, "requestId": "..." }`.

## Security notes
- JWT auth, role middleware, Zod validation, Helmet, CORS allowlist, rate limiting, request IDs.
- Server-side role checks are mandatory; UI visibility is not authorization.
- Replace local demo secrets, add HTTPS, secure cookie/session rotation, tenant isolation, backups, and external secret management before production.
