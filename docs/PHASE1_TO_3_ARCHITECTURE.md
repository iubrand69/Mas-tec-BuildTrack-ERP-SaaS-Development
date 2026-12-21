# MasTec — Module Architecture & Acceptance Matrix (Phase 1–3)

## Implemented & Verified Modules (Phase 1–3)
| Module | Backend (`apps/api`) | Web UI (`apps/web`) | Core Guarantees |
|---|---|---|---|
| 1. SaaS Platform Admin | `modules/saas` | `/saas` | Plan limits, tenant status (`ACTIVE`/`SUSPENDED`), super-admin guard |
| 2. Company & RBAC | `modules/auth`, `modules/company` | `/company`, `AuthScreen` | Tenant isolation, `@RequirePermissions`, audit logs |
| 3. Projects & Sites | `modules/projects` | `/projects`, `/` | Project/site validation, auto Site Store warehouse |
| 4–9. Labour, Attendance, Wages, Advances, Payments, Contractors | `modules/labour` | `/labour` | Duplicate & cross-site attendance block, 4 wage models, advance recovery, idempotent payment & overpayment guard, worker ledger |
| 10–15. Suppliers, Materials, PR, Quotations, PO, GRN | `modules/procurement` | `/procurement` | Intra/Inter-state GST, Central Warehouse & Direct-to-Site POs, GRN over-receipt block |
| 16–21. Central & Site Inventory, Transfers, Consumption, Wastage/Returns | `modules/inventory` | `/inventory` | Immutable `StockMovement`, negative-stock block, Issuance vs Consumption separation |
| Double-Entry GST Accounting & Audit | `modules/accounting`, `common/audit` | `/accounting` | `SUM(debit) === SUM(credit)` enforcement, reversal-only immutability |

## Roadmap (Next Phases 4–8)
- Phase 4: BOQ & Estimation, Project Budgeting & Costing variance dashboards
- Phase 5: Complete Financial Statements (P&L, Balance Sheet, Cash/Bank Reconciliation, GSTR-1/2B/3B exports)
- Phase 6: Client Management, Client RA Billing, Subcontractor Work Orders & Billing, Equipment & Machinery logs
- Phase 7: Document Management (MinIO S3), Daily Site Progress, Analytics, React Native (Android & iOS) with Offline Sync queue
- Phase 8: Load/security penetration testing & production hardening
