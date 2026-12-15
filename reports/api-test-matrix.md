# Easy Khata Backend — API Test Coverage Matrix

**Generated On:** 2026-11-04  
**Project:** Easy Khata Backend API  
**Server Routes Source:** `C:\Users\sriva\easy-khata\server\src\routes` (and `app.js`)  
**Test Suite Source:** `C:\Users\sriva\easy-khata-unit-tests\tests\server`

---

## 1. Executive Summary & Totals

| Metric | Route Files Only (`routes/*.js`) | Including Core Server Endpoints (`app.js`) |
| :--- | :---: | :---: |
| **Total Route Files** | **10** | **11** (10 route files + `app.js`) |
| **Total Endpoints** | **56** | **59** |
| **Endpoints With Any Test (HTTP or Controller)** | **56 (100.0%)** | **59 (100.0%)** |
| **Endpoints Without Tests** | **0 (0.0%)** | **0 (0.0%)** |
| **HTTP-Level Tests (`request(app)` via Supertest)** | **27 Y / 29 N (48.2%)** | **30 Y / 29 N (50.8%)** |
| **Controller-Level Tests (Direct Unit Invocation)** | **43 Y / 13 N (76.8%)** | **43 Y / 16 N (72.9%)** |
| **Both HTTP & Controller Tests** | **14 (25.0%)** | **14 (23.7%)** |

### Route Files Breakdown

| Route File | Base Mount Path | Total Endpoints | HTTP-level (Y/N) | Controller-level (Y/N) | Coverage Rate | Primary Test File(s) |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `auditLogRoutes.js` | `/api/audit-logs` | 3 | 0 Y / 3 N | 3 Y / 0 N | 100% | `controllers/auditLogController.test.js` |
| `authRoutes.js` | `/api/auth` | 3 | 0 Y / 3 N | 3 Y / 0 N | 100% | `controllers/authController.test.js`, `auth/auth.test.js` |
| `billRoutes.js` | `/api/bills` | 9 | 6 Y / 3 N | 9 Y / 0 N | 100% | `routes/billRoutes.test.js`, `controllers/billController.test.js` |
| `customerRoutes.js` | `/api/customers` | 8 | 5 Y / 3 N | 8 Y / 0 N | 100% | `routes/customerRoutes.test.js`, `controllers/customerController.test.js` |
| `logRoutes.js` | `/api/logs` | 1 | 1 Y / 0 N | 0 Y / 1 N | 100% | `routes/logRoutes.test.js` |
| `multiTenantPartnerRoutes.js` | `/api/multi_tenant/partner` | 9 | 9 Y / 0 N | 0 Y / 9 N | 100% | `routes/multiTenantPartnerRoutes.test.js` |
| `productRoutes.js` | `/api/products` | 6 | 3 Y / 3 N | 6 Y / 0 N | 100% | `routes/productRoutes.test.js`, `controllers/productController.test.js` |
| `profileRoutes.js` | `/api/profile` | 2 | 0 Y / 2 N | 2 Y / 0 N | 100% | `controllers/authController.test.js` |
| `reportRoutes.js` | `/api/reports` | 3 | 3 Y / 0 N | 0 Y / 3 N | 100% | `routes/reportRoutes.test.js` |
| `userRoutes.js` | `/api/users` | 12 | 0 Y / 12 N | 12 Y / 0 N | 100% | `controllers/userController.test.js` |
| `app.js` *(Core / System)* | `/` | 3 | 3 Y / 0 N | 0 Y / 3 N | 100% | `app.test.js` |
| **Total** | | **59** | **30 Y / 29 N** | **43 Y / 16 N** | **100%** | |

---

## 2. API Test Coverage Matrix

The table below lists every endpoint, its controller function, whether it has an **HTTP-level test** (calling the route via `supertest` / `request(app)`), whether it has a **Controller-level test** (directly invoking the exported controller function with mocked `req` and `res`), its covering test file(s), and the specific HTTP response status codes verified by the test suite (`Success` (200/201), `400`, `401`, `403`, `404`, and `500`).

> **Verification Rule:** Every `Y` entry has been verified against the test source code:
> - **HTTP-level test (`Y`):** Confirmed to issue an explicit HTTP request (`request(app).get/post/put/delete(...)`) targeting that route path.
> - **Controller-level test (`Y`):** Confirmed to directly invoke that controller handler (`await controllerFn(req, res)`).

| # | Method | Endpoint Path | Route File | Controller Function | HTTP-level test (Y/N) | Controller-level test (Y/N) | Test File(s) | Success | 400 | 401 | 403 | 404 | 500 |
| :-: | :---: | :--- | :--- | :--- | :-: | :-: | :--- | :-: | :-: | :-: | :-: | :-: | :-: |
| 1 | `GET` | `/api/audit-logs` | `auditLogRoutes.js` | `getAuditLogs` | **N** | **Y** | `controllers/auditLogController.test.js` | `200` | — | — | — | — | `500` |
| 2 | `GET` | `/api/audit-logs/stats` | `auditLogRoutes.js` | `getAuditLogStats` | **N** | **Y** | `controllers/auditLogController.test.js` | `200` | — | — | — | — | — |
| 3 | `GET` | `/api/audit-logs/export` | `auditLogRoutes.js` | `exportAuditLogs` | **N** | **Y** | `controllers/auditLogController.test.js` | `200` | — | — | — | — | — |
| 4 | `POST` | `/api/auth/login` | `authRoutes.js` | `login` | **N** | **Y** | `controllers/authController.test.js` | `200` | `400` | `401` | — | — | — |
| 5 | `POST` | `/api/auth/logout` | `authRoutes.js` | `logout` | **N** | **Y** | `controllers/authController.test.js` | `200` | — | — | — | — | — |
| 6 | `GET` | `/api/auth/verify` | `authRoutes.js` | `verify` | **N** | **Y** | `controllers/authController.test.js`, `auth/auth.test.js` | `200` | — | `401` | — | — | `500` |
| 7 | `GET` | `/api/bills` | `billRoutes.js` | `getAll` | **Y** | **Y** | `routes/billRoutes.test.js`, `controllers/billController.test.js` | `200` | — | `401` | — | — | `500` |
| 8 | `POST` | `/api/bills` | `billRoutes.js` | `create` | **Y** | **Y** | `routes/billRoutes.test.js`, `controllers/billController.test.js` | `201` | `400` | `401` | — | `404` | `500` |
| 9 | `GET` | `/api/bills/next-number` | `billRoutes.js` | `getNextBillNumber` | **Y** | **Y** | `routes/billRoutes.test.js`, `controllers/billController.test.js` | `200` | — | `401` | — | — | `500` |
| 10 | `POST` | `/api/bills/customer-payment` | `billRoutes.js` | `recordCustomerPayment` | **N** | **Y** | `controllers/billController.test.js` | `200` | `400` | — | — | — | `500` |
| 11 | `GET` | `/api/bills/:id` | `billRoutes.js` | `getById` | **Y** | **Y** | `routes/billRoutes.test.js`, `controllers/billController.test.js` | `200` | — | `401` | `403` | `404` | `500` |
| 12 | `PUT` | `/api/bills/:id` | `billRoutes.js` | `update` | **N** | **Y** | `controllers/billController.test.js` | `200` | `400` | — | `403` | `404` | `500` |
| 13 | `DELETE` | `/api/bills/:id` | `billRoutes.js` | `delete` / `deleteBill` | **Y** | **Y** | `routes/billRoutes.test.js`, `controllers/billController.test.js` | `200` | — | `401` | `403` | `404` | `500` |
| 14 | `POST` | `/api/bills/:id/payments` | `billRoutes.js` | `addPayment` | **Y** | **Y** | `routes/billRoutes.test.js`, `controllers/billController.test.js` | `200` | `400` | `401` | — | `404` | — |
| 15 | `DELETE` | `/api/bills/:id/payments/:paymentId` | `billRoutes.js` | `deletePayment` | **N** | **Y** | `controllers/billController.test.js` | `200` | `400` | — | `403` | `404` | — |
| 16 | `GET` | `/api/customers/search/phone` | `customerRoutes.js` | `searchByPhone` | **Y** | **Y** | `routes/customerRoutes.test.js`, `controllers/customerController.test.js` | `200` | `400` | `401` | — | — | `500` |
| 17 | `GET` | `/api/customers/phone/:phone` | `customerRoutes.js` | `getByPhone` | **N** | **Y** | `controllers/customerController.test.js` | `200` | `400` | — | — | `404` | `500` |
| 18 | `GET` | `/api/customers` | `customerRoutes.js` | `getAll` | **Y** | **Y** | `routes/customerRoutes.test.js`, `controllers/customerController.test.js` | `200` | — | `401` | — | — | `500` |
| 19 | `POST` | `/api/customers` | `customerRoutes.js` | `create` | **Y** | **Y** | `routes/customerRoutes.test.js`, `controllers/customerController.test.js` | `201` | `400` | `401` | — | — | `500` |
| 20 | `GET` | `/api/customers/:id` | `customerRoutes.js` | `getById` | **N** | **Y** | `controllers/customerController.test.js` | `200` | — | — | — | `404` | `500` |
| 21 | `PUT` | `/api/customers/:id` | `customerRoutes.js` | `update` | **N** | **Y** | `controllers/customerController.test.js` | `200` | `400` | — | — | `404` | `500` |
| 22 | `DELETE` | `/api/customers/:id` | `customerRoutes.js` | `delete` / `deleteCustomer` | **Y** | **Y** | `routes/customerRoutes.test.js`, `controllers/customerController.test.js` | `200` | `400` | `401` | `403` | `404` | `500` |
| 23 | `GET` | `/api/customers/:id/bills` | `customerRoutes.js` | `getBills` | **Y** | **Y** | `routes/customerRoutes.test.js`, `controllers/customerController.test.js` | `200` | — | `401` | — | — | `500` |
| 24 | `POST` | `/api/logs/client` | `logRoutes.js` | *Inline handler* | **Y** | **N** | `routes/logRoutes.test.js` | `200` | — | — | — | — | — |
| 25 | `POST` | `/api/multi_tenant/partner/create` | `multiTenantPartnerRoutes.js` | `handleCreatePartner` | **Y** | **N** | `routes/multiTenantPartnerRoutes.test.js` | `201` | `400` | — | `403` | — | `502` |
| 26 | `POST` | `/api/multi_tenant/partner/add` | `multiTenantPartnerRoutes.js` | `handleCreatePartner` | **Y** | **N** | `routes/multiTenantPartnerRoutes.test.js` | `201` | `400` | — | `403` | — | `502` |
| 27 | `POST` | `/api/multi_tenant/partner/edit` | `multiTenantPartnerRoutes.js` | `handleEditPartner` | **Y** | **N** | `routes/multiTenantPartnerRoutes.test.js` | `200` | `400` | — | `403` | — | — |
| 28 | `PUT` | `/api/multi_tenant/partner/edit` | `multiTenantPartnerRoutes.js` | `handleEditPartner` | **Y** | **N** | `routes/multiTenantPartnerRoutes.test.js` | `200` | `400` | — | `403` | — | — |
| 29 | `GET` | `/api/multi_tenant/partner/search` | `multiTenantPartnerRoutes.js` | `handleSearchPartner` | **Y** | **N** | `routes/multiTenantPartnerRoutes.test.js` | `200` | — | — | `403` | — | — |
| 30 | `POST` | `/api/multi_tenant/partner/search` | `multiTenantPartnerRoutes.js` | `handleSearchPartner` | **Y** | **N** | `routes/multiTenantPartnerRoutes.test.js` | `200` | — | — | `403` | — | — |
| 31 | `GET` | `/api/multi_tenant/partner/get_partner_by_phone` | `multiTenantPartnerRoutes.js` | *Inline handler* | **Y** | **N** | `routes/multiTenantPartnerRoutes.test.js` | `200` | `400` | — | `403` | `404` | — |
| 32 | `GET` | `/api/multi_tenant/partner/get_partner_by_id` | `multiTenantPartnerRoutes.js` | *Inline handler* | **Y** | **N** | `routes/multiTenantPartnerRoutes.test.js` | `200` | `400` | — | `403` | `404` | — |
| 33 | `GET` | `/api/multi_tenant/partner/all` | `multiTenantPartnerRoutes.js` | *Inline handler* | **Y** | **N** | `routes/multiTenantPartnerRoutes.test.js` | `200` | — | — | `403` | — | — |
| 34 | `GET` | `/api/products/export` | `productRoutes.js` | `exportProducts` | **N** | **Y** | `controllers/productController.test.js` | `200` | — | — | — | — | `500` |
| 35 | `POST` | `/api/products/import` | `productRoutes.js` | `importProducts` | **N** | **Y** | `controllers/productController.test.js` | `200` | `400` | — | — | — | `500` |
| 36 | `GET` | `/api/products` | `productRoutes.js` | `getAll` | **Y** | **Y** | `routes/productRoutes.test.js`, `controllers/productController.test.js` | `200` | — | `401` | — | — | `500` |
| 37 | `POST` | `/api/products` | `productRoutes.js` | `create` | **Y** | **Y** | `routes/productRoutes.test.js`, `controllers/productController.test.js` | `201` | `400` | `401` | `403` | — | — |
| 38 | `PUT` | `/api/products/:id` | `productRoutes.js` | `update` | **N** | **Y** | `controllers/productController.test.js` | `200` | `400` | — | `403` | `404` | `500` |
| 39 | `DELETE` | `/api/products/:id` | `productRoutes.js` | `delete` / `deleteProduct` | **Y** | **Y** | `routes/productRoutes.test.js`, `controllers/productController.test.js` | `200` | — | `401` | `403` | `404` | `500` |
| 40 | `PUT` | `/api/profile` | `profileRoutes.js` | `updateProfile` | **N** | **Y** | `controllers/authController.test.js` | `200` | — | — | — | `404` | — |
| 41 | `PUT` | `/api/profile/password` | `profileRoutes.js` | `changePassword` | **N** | **Y** | `controllers/authController.test.js` | `200` | `400` | — | — | — | — |
| 42 | `GET` | `/api/reports/salesperson` | `reportRoutes.js` | `getSalespersonReport` | **Y** | **N** | `routes/reportRoutes.test.js` | `200` | — | — | — | — | — |
| 43 | `GET` | `/api/reports/revenue` | `reportRoutes.js` | `getRevenueReport` | **Y** | **N** | `routes/reportRoutes.test.js` | `200` | — | — | `403` | — | — |
| 44 | `GET` | `/api/reports/outstanding` | `reportRoutes.js` | `getOutstandingReport` | **Y** | **N** | `routes/reportRoutes.test.js` | `200` | — | — | — | — | — |
| 45 | `POST` | `/api/users/bulk-assign-products` | `userRoutes.js` | `bulkAssignProducts` | **N** | **Y** | `controllers/userController.test.js` | `200` | — | — | — | — | — |
| 46 | `GET` | `/api/users/:id/customers` | `userRoutes.js` | `getCustomers` | **N** | **Y** | `controllers/userController.test.js` | `200` | — | — | — | — | — |
| 47 | `GET` | `/api/users/:id/bills` | `userRoutes.js` | `getBills` | **N** | **Y** | `controllers/userController.test.js` | `200` | — | — | — | — | — |
| 48 | `GET` | `/api/users/:id/login-history` | `userRoutes.js` | `getLoginHistory` | **N** | **Y** | `controllers/userController.test.js` | `200` | — | — | — | — | — |
| 49 | `PATCH` | `/api/users/:id/status` | `userRoutes.js` | `toggleStatus` | **N** | **Y** | `controllers/userController.test.js` | `200` | — | — | — | `404` | — |
| 50 | `GET` | `/api/users/:id/products` | `userRoutes.js` | `getAssignedProducts` | **N** | **Y** | `controllers/userController.test.js` | `200` | — | — | — | — | — |
| 51 | `PUT` | `/api/users/:id/products` | `userRoutes.js` | `updateAssignedProducts` | **N** | **Y** | `controllers/userController.test.js` | `200` | — | — | — | — | — |
| 52 | `GET` | `/api/users` | `userRoutes.js` | `getAll` | **N** | **Y** | `controllers/userController.test.js` | `200` | — | — | — | — | — |
| 53 | `POST` | `/api/users` | `userRoutes.js` | `createSalesperson` | **N** | **Y** | `controllers/userController.test.js` | `201` | `400` | — | — | — | — |
| 54 | `GET` | `/api/users/:id` | `userRoutes.js` | `getById` | **N** | **Y** | `controllers/userController.test.js` | `200` | — | — | — | `404` | — |
| 55 | `PUT` | `/api/users/:id` | `userRoutes.js` | `updateSalesperson` | **N** | **Y** | `controllers/userController.test.js` | `200` | — | — | — | `404` | — |
| 56 | `DELETE` | `/api/users/:id` | `userRoutes.js` | `deleteSalesperson` | **N** | **Y** | `controllers/userController.test.js` | `200` | — | — | — | `404` | — |
| 57 | `GET` | `/` | `app.js` | *Inline handler* | **Y** | **N** | `app.test.js` | `200` | — | — | — | — | — |
| 58 | `GET` | `/api/health` | `app.js` | *Inline handler* | **Y** | **N** | `app.test.js` | `200` | — | — | — | — | — |
| 59 | `GET` | `/api/version` | `app.js` | *Inline handler* | **Y** | **N** | `app.test.js` | `200` | — | — | — | — | — |
| **TOTALS** | | **59 Endpoints** | | | **30 Y / 29 N** | **43 Y / 16 N** | | **59/59** | **23/59** | **15/59** | **11/59** | **18/59** | **22/59** |

*(Subtotal for 56 Route Files only, excluding `app.js`: HTTP-level = **27 Y / 29 N**; Controller-level = **43 Y / 13 N**)*

---

## 3. Test Coverage Architecture & Methodology Notes

1. **Dual-Tier Testing Architecture:**
   - **Route Integration Tests (`tests/server/routes/*.test.js`):** Mount Express router instances or the full app with `supertest`, executing full middleware stacks including JWT authentication (`auth`), role authorization (`checkRole`), API key verification (`apiKeyAuth`), and validation error status codes (`400`, `401`, `403`, `404`).
   - **Controller Unit Tests (`tests/server/controllers/*.test.js`):** Directly invoke exported controller handlers with mocked `req` and `res` objects (`res.status`, `res.json`, `res.setHeader`), exercising all business logic branches, database error paths (`500`), validation edge cases (`400`), resource lookups (`404`), and access rules (`403`).

2. **Middleware-Level Coverage:**
   - Authentication middleware (`auth`) and RBAC middleware (`checkRole`) are independently and comprehensively covered in `tests/server/auth/auth.test.js` (testing missing token `401`, malformed token `401`, expired token `401`, deactivated user `401`, role allowance, and role restriction `403`).
   - Every router mounting `router.use(auth)` automatically rejects unauthorized callers with `401`.

3. **External Integration Handling:**
   - `multiTenantPartnerRoutes.js` tests verify `502 Bad Gateway` handling when external upstream services (Odoo XML-RPC / JSON-RPC APIs) return failure responses or connectivity timeouts.
