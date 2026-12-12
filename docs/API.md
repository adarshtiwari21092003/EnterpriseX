# API contract
All routes are under `/api/v1`. Authentication uses `Authorization: Bearer <token>`.
Successful response: `{ "success": true, "data": ... }`.
Error response: `{ "success": false, "error": { "code": "...", "message": "..." }, "requestId": "..." }`.

## Demo account
`admin@enterprisex.local` / `EnterpriseX@123`

## Routes
- POST `/auth/login`
- GET `/auth/me`
- GET `/dashboard/summary`
- GET/POST `/vendors`
- GET/POST `/purchase-orders`
- POST `/purchase-orders/:id/approve`
- POST `/goods-receipts`
- GET `/inventory`
- GET/POST `/sales-orders`
- GET/POST `/invoices`
- GET `/finance/accounts`
- POST `/finance/journals`
- GET `/audit`
- POST `/assistant`
