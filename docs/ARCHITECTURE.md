# Architecture

```mermaid
flowchart LR
  U[Users / Role-aware UI] --> W[Next.js App Router]
  W -->|REST /api/v1| E[Express Business API]
  E --> P[(PostgreSQL / Prisma model)]
  E --> R[(Redis cache and jobs)]
  E --> F[FastAPI Analytics]
  F --> P
  E --> A[AI provider adapter / deterministic mock]
  E --> L[Audit events]
```

PostgreSQL is the intended source of truth. Express owns ERP commands and access checks. FastAPI owns bounded finance validation and reporting computations. The browser is never trusted to enforce business permissions.
