# Core workflow notes

## Purchase-to-pay target
1. Procurement drafts a purchase order.
2. Manager approves it within configured approval limits.
3. Warehouse records a goods receipt against PO lines.
4. Finance matches vendor invoice to PO and receipt (three-way match).
5. Posting creates stock movement and balanced journal lines.
6. Duplicate command keys are rejected; a failure must roll back or enter a compensating state.

Current demo: steps 1–3 have basic API/UI scaffolding. Three-way match, atomic journal/stock posting, compensation, and retry-safe idempotency remain implementation work.

## Order-to-cash target
1. Sales creates order.
2. Inventory availability is checked and reserved.
3. Fulfilment posts shipment.
4. Invoice is issued.
5. Payment is recorded and receivable reconciled.

Current demo: sales orders and invoices have simple create/list APIs. Reservation, shipment, payment and reconciliation are not implemented.
