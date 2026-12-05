<img width="6519" height="11387" alt="diagram" src="https://github.com/user-attachments/assets/016be608-3b90-4d3b-8c78-b1ce1e888742" />

## Supplier and purchasing management

Managers and administrators can use the **Configuration** portal (the gear button) to:

- add and review supplier records.

Those suppliers immediately appear in the **Purchasing** workspace, where managers and administrators can:

- create purchase orders with product quantities and unit costs;
- receive goods fully or partially against an order;
- update branch inventory and receipt movements transactionally; and
- track purchase order totals and apply the latest received cost to products.

The backend exposes these authenticated endpoints under `/api/purchases`. Migration `014_supplier_purchases.sql` creates the supplier, purchase order, and goods receipt tables.

## Multiple branches

Branch inventory, sales, reports, purchases, and shop settings are scoped to the signed-in user's branch. Administrators can create branches and assign manager or cashier accounts from **Branches & users**. Managers and administrators can transfer available stock from their branch to another branch; both inventory balances and the paired stock movements are updated transactionally. Transfer history is visible to both the sending and receiving branches.

Migration `015_multi_branch.sql` backfills branch inventory for existing catalog items and creates the stock transfer tables.

## Promotions and coupons

Managers and administrators can create branch-scoped automatic promotions or coupon-code discounts. Promotions support percentage or fixed discounts, start/end times, minimum subtotals, optional maximum discounts, and optional redemption limits. The checkout automatically applies the best eligible automatic offer or validates a coupon code; promotion usage is counted in the same transaction as the sale.

Migration `017_promotions_coupons.sql` creates the promotion records and stores the selected promotion and discount on each sale.

## Automated stock alerts

The POS shows a stock-alert bell for products at or below their branch reorder level, with out-of-stock items marked as critical. Alerts update on a one-minute interval, when the application becomes visible, and immediately after stock-changing checkout, receiving, return, transfer, and adjustment actions. Selecting an alert opens the low-stock inventory view. Alerts are calculated from current inventory and are not emailed or stored as a separate notification history.

## Time zones and date handling

The application stores event timestamps as PostgreSQL `TIMESTAMPTZ` values, so each event represents one absolute instant. The browser sends its IANA time zone with API requests; timestamps, daily dashboard totals, and date-based report filters are then displayed or calculated in that zone. The live clock in the top bar shows the browser's local date, time, and time zone. Date-only values such as purchase order dates remain calendar dates and are not converted between zones.

## Development

### Requirements

- Node.js 20 or newer
- PostgreSQL

### Backend

Create a backend environment file with:

```env
DATABASE_URL=postgresql://user:password@localhost:5432/supermarket
JWT_SECRET=replace-with-a-long-random-secret
FRONTEND_URL=http://localhost:5173
PORT=5000
```

```powershell
cd backend
npm install
npm run dev
```

The server automatically applies SQL migrations from `database/` before accepting traffic.

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

Set `VITE_API_URL` to an API URL ending in `/api` when it differs from the default `http://localhost:5000/api`.

## Project layout

- `frontend/src/types` - shared frontend domain types
- `frontend/src/utils` - browser-independent formatting and validation helpers
- `frontend/src/services` - HTTP client configuration
- `backend/src/app.ts` - Express middleware and route composition
- `backend/src/routes` - HTTP route definitions
- `backend/src/controllers` - request/response orchestration
- `backend/src/services` - business logic
- `backend/src/repositories` - PostgreSQL queries
- `backend/src/schemas` - Zod request validation
- `database/` - ordered SQL migrations

