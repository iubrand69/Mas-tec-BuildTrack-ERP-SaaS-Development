# MasTec — User Operations Guide (Phase 1–3)

## 1. Onboarding a Construction Company
1. Open the Web App (`http://localhost:3000`) and switch to **Register Company**.
2. Enter your Company Name, Code, GSTIN (optional), Home State Code (e.g., `27` Maharashtra), and Admin credentials.
3. Registration automatically provisions:
   - Isolated tenant workspace
   - System RBAC roles (`COMPANY_ADMIN`, `PROJECT_MANAGER`, `SITE_ENGINEER`, `STORE_KEEPER`, `PROCUREMENT_OFFICER`, `LABOUR_SUPERVISOR`, `ACCOUNTANT`)
   - Default `CW-MAIN` Central Warehouse
   - Indian GST Double-Entry Chart of Accounts

## 2. Projects & Construction Sites
1. Navigate to **Projects & Sites**.
2. Create a **Project** (Residential, Commercial, Civil, Infrastructure, or Interior) with Contract Value and Budget.
3. Add one or more **Sites** under the project. Every site automatically creates a linked **Site Store Warehouse** (`SW-<SITE_CODE>`).

## 3. Labour, Attendance, Wages & Advances
1. Navigate to **Labour & Wages**.
2. Register **Labour Contractors** (optional) and **Workers** choosing their wage model: `DAILY`, `HOURLY`, `PIECE_RATE`, or `MONTHLY`.
3. Mark **Daily Attendance** per project and site. Duplicate entries on the same site/date and cross-site working entries on the same date are blocked automatically.
4. For `PIECE_RATE` workers, log verified **Work Measurements** (task, unit, quantity, rate).
5. Run **Calculate Wage Run** for a site and date range, then **Approve & Post** (posts balanced `Direct Labour Expense` vs `Labour Advances Receivable` + `Labour Wages Payable` journals and updates each worker's ledger).
6. Issue **Labour Advances** or record **Partial / Full Wage Payments** (with duplicate & overpayment protection).

## 4. Procurement, GRN & Inventory
1. Navigate to **Procurement & GRN** to create **Suppliers** (with GST state code) and **Materials** (SKU, UOM, GST %, reorder level).
2. Raise **Purchase Requisitions (PR)** from sites, approve them, and issue **Purchase Orders (PO)** routed either to **Central Warehouse** or **Direct-to-Site Store**. GST (`CGST+SGST` intra-state vs `IGST` inter-state) is computed automatically.
3. Approve the PO and post a **Goods Receipt Note (GRN)** to receive stock into the destination warehouse and auto-post balanced Inventory + Input GST + Supplier Payable journals.
4. Navigate to **Warehouses & Inventory** to execute **Stock Transfers** (`Central ↔ Site`), record **Material Issuance** (staging to crew) separately from **Material Consumption** (expensed to project cost), or log **Wastage & Returns**.

## 5. Accounting & Audit Verification
Navigate to **Accounting & Audit** to inspect every auto-posted balanced Journal Entry, run the **Trial Balance**, post compensating reversals (never silent deletes), and review the immutable **Audit Trail**.
