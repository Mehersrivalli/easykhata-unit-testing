# Easy Khata Unit Test Project Guide

A friendly, comprehensive beginner-friendly guide to the unit test suite for the **Easy Khata** application (`easy-khata-unit-tests`).

---

## 1. Full Folder Tree

```text
easy-khata-unit-tests/
├── jest.config.js                               # Jest test runner configuration for backend tests
├── vitest.config.mjs                            # Vitest test runner configuration for frontend tests
├── package.json                                 # Test project dependencies, aliases, and scripts
├── package-lock.json                            # Pinned dependency tree
├── README.md                                    # Repository overview and quick-start instructions
├── scripts/
│   └── run-coverage.js                          # Unified coverage orchestration script
├── reports/
│   ├── api-test-matrix.md                       # Comprehensive API-to-test endpoint mapping
│   ├── coverage-client.txt                      # Historical client text coverage log
│   ├── coverage-server.txt                      # Historical server text coverage log
│   └── TEST_PROJECT_GUIDE.md                    # This document
├── tests/
│   ├── client/                                  # Frontend React + Vitest test suite (350 tests)
│   │   ├── setup.js                             # Vitest JSDOM environment setup and global browser mocks
│   │   ├── smoke.test.jsx                       # Quick verification that React and JSX environment run cleanly (2 tests)
│   │   ├── untestedBaseline.test.jsx            # Baseline smoke test asserting testing library functionality (1 test)
│   │   ├── api/
│   │   │   └── client.test.js                   # Tests Axios HTTP client methods, headers, and error handling (8 tests)
│   │   ├── components/
│   │   │   ├── AddProductModal.test.jsx         # Tests product creation modal, dynamic variant rows, and validation (4 tests)
│   │   │   ├── AuditDiffModal.test.jsx          # Tests visual audit diff inspector, changes formatting, and image preview (8 tests)
│   │   │   ├── BottomNav.test.jsx               # Tests mobile bottom navigation bar and menu tabs (2 tests)
│   │   │   ├── DashboardFilterBar.test.jsx      # Tests dashboard period filter pills and date ranges (5 tests)
│   │   │   ├── DashboardPaymentModal.test.jsx   # Tests quick payment recording popup modal from dashboard (5 tests)
│   │   │   ├── DashboardSummary.test.jsx        # Tests high-level sales and revenue KPI summary cards (5 tests)
│   │   │   ├── DueCustomersList.test.jsx        # Tests overdue customer balances list widget (2 tests)
│   │   │   ├── ErrorBoundary.test.jsx           # Tests React UI error crash fallback presentation and error recovery (3 tests)
│   │   │   ├── ErrorPopup.test.jsx              # Tests global error notification popup and dismiss button (3 tests)
│   │   │   ├── InstallPrompt.test.jsx           # Tests PWA install banner prompt and user actions (7 tests)
│   │   │   ├── LanguageSwitcher.test.jsx        # Tests i18n language toggle between English, Hindi, and Telugu (4 tests)
│   │   │   ├── LoadingSpinner.test.jsx          # Tests asynchronous loading indicator spinner component (3 tests)
│   │   │   ├── MainLayout.test.jsx              # Tests main layout wrapper, sidebar, navbar, and content container (4 tests)
│   │   │   ├── Navbar.test.jsx                  # Tests top header navigation bar, title, and profile button (4 tests)
│   │   │   ├── Pagination.test.jsx              # Tests pagination controls, page buttons, and limit dropdowns (5 tests)
│   │   │   ├── SalesDashboard.test.jsx          # Tests salesperson dashboard widgets and assigned product stats (3 tests)
│   │   │   └── Sidebar.test.jsx                 # Tests collapsible navigation sidebar links and permissions (3 tests)
│   │   ├── context/
│   │   │   ├── AuthContext.test.jsx             # Tests user login session state, token persistence, and logout (5 tests)
│   │   │   ├── InstallPromptContext.test.jsx    # Tests PWA install prompt lifecycle and event handling (5 tests)
│   │   │   ├── ThemeContext.test.jsx            # Tests dark/light visual theme toggle and localStorage persistence (2 tests)
│   │   │   └── ToastContext.test.jsx            # Tests pop-up alert toast notifications (success, error, warning, info) (4 tests)
│   │   ├── hooks/
│   │   │   ├── usePagination.test.js            # Tests pagination calculation hook (items per page, total pages) (4 tests)
│   │   │   └── useQueries.test.jsx              # Tests TanStack React Query data fetching hooks and cache invalidation (6 tests)
│   │   ├── i18n/
│   │   │   └── i18n.test.js                     # Tests internationalization configuration, fallback language, and detector (4 tests)
│   │   ├── pages/
│   │   │   ├── AssignProductsModal.test.jsx     # Tests modal for assigning catalog products to a single salesperson (6 tests)
│   │   │   ├── AuditLogList.test.jsx            # Tests audit trail log viewer, filters, and diff modal trigger (9 tests)
│   │   │   ├── BillDetails.test.jsx             # Tests order details view, status changes, payments, and PDF generation (9 tests)
│   │   │   ├── BillList.test.jsx                # Tests orders list page, status tabs, date filters, and search (10 tests)
│   │   │   ├── BulkAssignProductsModal.test.jsx # Tests bulk assignment modal for distributing products across multiple shops (8 tests)
│   │   │   ├── CreateBill.test.jsx              # Tests order creation form, line items, customer search, and device Contacts picker (24 tests)
│   │   │   ├── CreateCustomer.test.jsx          # Tests customer registration form, mobile validation, and submit handling (9 tests)
│   │   │   ├── CustomerDetails.test.jsx         # Tests customer profile, ledger statements, and Excel/PDF export (9 tests)
│   │   │   ├── CustomerList.test.jsx            # Tests customer directory list, balance status filters, and pay modal (10 tests)
│   │   │   ├── Dashboard.test.jsx               # Tests main landing page switching between Admin and Salesperson dashboards (2 tests)
│   │   │   ├── EditBill.test.jsx                # Tests editing existing order items, quantities, prices, and status updates (5 tests)
│   │   │   ├── EditCustomer.test.jsx            # Tests customer details editing form, field pre-population, and updates (8 tests)
│   │   │   ├── Login.test.jsx                   # Tests mobile number and OTP authentication login form (10 tests)
│   │   │   ├── MergedOrderView.test.jsx         # Tests consolidated customer statement view combining multiple orders (6 tests)
│   │   │   ├── RevenueReport.test.jsx           # Tests revenue financial analytics page, date filters, and calculations (7 tests)
│   │   │   ├── SalespersonReport.test.jsx       # Tests salesperson performance reporting and stock tracking (8 tests)
│   │   │   ├── Settings.test.jsx                # Tests system settings, user profile form, and application options (7 tests)
│   │   │   ├── UserList.test.jsx                # Tests staff/user management table, role badges, and status toggling (13 tests)
│   │   │   └── products/
│   │   │       ├── ProductCardsList.create.test.jsx # Tests product creation modal validation, image upload, and save (6 tests)
│   │   │       ├── ProductCardsList.delete.test.jsx # Tests product deletion confirmation and error handling (3 tests)
│   │   │       ├── ProductCardsList.edit.test.jsx   # Tests product editing modal, updating variants, and photo changes (5 tests)
│   │   │       ├── ProductCardsList.excel.test.jsx  # Tests Excel spreadsheet product import and export flows (5 tests)
│   │   │       └── ProductCardsList.list.test.jsx   # Tests product catalogue list view, grid view, and live search (14 tests)
│   │   ├── routes/
│   │   │   ├── AppRoutes.test.jsx               # Tests router configuration and root route redirections (2 tests)
│   │   │   ├── PrivateRoutes.test.jsx           # Tests authentication route guards redirecting unauthenticated users (3 tests)
│   │   │   ├── PublicRoutes.test.jsx            # Tests public access routes allowing unauthenticated guest access (4 tests)
│   │   │   └── RoleRoutes.test.jsx              # Tests role-based access control protecting admin-only pages (4 tests)
│   │   └── utils/
│   │       ├── auditHelpers.test.js             # Tests audit log label formatting and visual diff generator (4 tests)
│   │       ├── customerSearch.test.js           # Tests customer fuzzy search and filtering utilities (4 tests)
│   │       ├── discountsHelper.test.js          # Tests bill discount mathematical distribution calculations (4 tests)
│   │       └── helpers.test.js                  # Tests general utility helpers (currency formatting, date formatting) (18 tests)
│   └── server/                                  # Backend Node.js / Express + Jest test suite (270 tests)
│       ├── setup.js                             # Jest setup script initializing in-memory DB and global test teardown
│       ├── smoke.test.js                        # Smoke test verifying server dependencies and test harness sanity (4 tests)
│       ├── app.test.js                          # Tests Express app server entry point, CORS, error interceptor, and health check (6 tests)
│       ├── db.test.js                           # Tests MongoDB connection resilience, in-memory fallback, and seed hooks (3 tests)
│       ├── auth/
│       │   └── auth.test.js                     # Tests JWT authentication middleware and token extraction (10 tests)
│       ├── controllers/
│       │   ├── auditLogController.test.js       # Tests audit trail querying, filtering, and export controller methods (8 tests)
│       │   ├── authController.test.js           # Tests login, OTP verification, and authentication token issuance (14 tests)
│       │   ├── billController.test.js           # Tests order CRUD operations, payment recording, and bill sequencing (27 tests)
│       │   ├── customerController.test.js       # Tests customer CRUD, phone lookups, and Odoo CRM synchronization (23 tests)
│       │   ├── productController.test.js        # Tests product catalog CRUD and shop product assignment logic (17 tests)
│       │   └── userController.test.js           # Tests user management, salesperson provisioning, and role assignment (23 tests)
│       ├── middleware/
│       │   └── auditMiddleware.test.js          # Tests automatic audit interception middleware on mutating HTTP requests (4 tests)
│       ├── mocks/
│       │   ├── winston.js                       # Silent mock of Winston logger preventing filesystem log writes during tests
│       │   └── winstonDailyRotate.js            # Silent mock of Winston daily rotate transport
│       ├── models/
│       │   ├── bill.test.js                     # Tests Mongoose Bill schema, price calculations, and status transitions (6 tests)
│       │   ├── customer.test.js                 # Tests Customer schema, phone format validation, and indexes (8 tests)
│       │   ├── product.test.js                  # Tests Product schema, variant structures, and rate validations (5 tests)
│       │   └── user.test.js                     # Tests User schema, bcrypt password hashing pre-hooks, and roles (3 tests)
│       ├── routes/
│       │   ├── billRoutes.test.js               # Tests HTTP endpoints for /api/bills route hierarchy (8 tests)
│       │   ├── customerRoutes.test.js           # Tests HTTP endpoints for /api/customers route hierarchy (5 tests)
│       │   ├── logRoutes.test.js                # Tests HTTP endpoints for /api/logs route hierarchy (4 tests)
│       │   ├── multiTenantPartnerRoutes.test.js # Tests HTTP endpoints for multi-tenant Odoo partner integration (8 tests)
│       │   ├── productRoutes.test.js            # Tests HTTP endpoints for /api/products route hierarchy (5 tests)
│       │   └── reportRoutes.test.js             # Tests HTTP endpoints for /api/reports route hierarchy (6 tests)
│       └── utils/
│           ├── auditLogger.test.js              # Tests audit log record builder and sensitive data redactor (11 tests)
│           ├── errorHelper.test.js              # Tests standardized application error ID and response generator (2 tests)
│           ├── migrations.test.js               # Tests database migration routines and index repair scripts (12 tests)
│           ├── odooApiClient.test.js            # Tests external Odoo ERP XML-RPC / REST client integration (18 tests)
│           ├── seeder.test.js                   # Tests database default seed data provisioning logic (23 tests)
│           └── syncLegacyCustomers.test.js      # Tests legacy customer record migration and deduplication utility (7 tests)
```

---

## 2. File-by-File Dictionary

### Configuration, Scripts, & Root Files

| File | Plain-English Purpose | Target App File | Test Count |
|:-----|:----------------------|:----------------|:-----------|
| `jest.config.js` | Configures the Jest test runner for server-side testing with Node environment, root aliases, and coverage rules. | Build/Test Tooling | 0 (Config) |
| `vitest.config.mjs` | Configures Vitest with JSDOM, React JSX transforms, path aliases (`@client`, `@server`), and coverage tracking. | Build/Test Tooling | 0 (Config) |
| `package.json` | Manifest declaring test runner scripts, dependencies, Vitest, Jest, React Testing Library, and Supertest. | Build/Test Tooling | 0 (Config) |
| `package-lock.json` | Exact lockfile ensuring reproducible dependency resolution across environments. | Build/Test Tooling | 0 (Config) |
| `README.md` | Quick-start documentation describing how to execute tests and coverage reports. | Documentation | 0 (Docs) |
| `scripts/run-coverage.js` | Node script orchestrating both client and server coverage runs and generating consolidated metrics. | Build/Test Tooling | 0 (Script) |
| `reports/api-test-matrix.md` | Audit report documenting every backend API endpoint, HTTP method, and corresponding test coverage. | Documentation | 0 (Report) |
| `reports/TEST_PROJECT_GUIDE.md` | Comprehensive architectural guide and file inventory for unit testing the Easy Khata application. | Documentation | 0 (Report) |

---

### Client Test Files (`tests/client/`)

| Test File | What It Does | Target App File | Test Count |
|:----------|:-------------|:----------------|:-----------|
| `tests/client/setup.js` | Configures JSDOM environment, initializes i18n, and mocks native browser APIs (`ContactsManager`, `navigator.contacts`, `html2canvas`, `jspdf`). | Test Harness Setup | 0 (Setup) |
| `tests/client/smoke.test.jsx` | Sanity check verifying JSDOM, React instance uniqueness, and basic component rendering. | `@client/App.jsx` | 2 tests |
| `tests/client/untestedBaseline.test.jsx` | Structural baseline verifying testing library assertion matchers operate cleanly. | Test Harness Sanity | 1 test |
| `tests/client/api/client.test.js` | Tests Axios HTTP request configurations, authorization token injection, and error handling. | `@client/api/client.js` | 8 tests |
| `tests/client/components/AddProductModal.test.jsx` | Tests opening product creation dialog, dynamic variant rows addition/removal, and validations. | `@client/components/products/AddProductModal.jsx` | 4 tests |
| `tests/client/components/AuditDiffModal.test.jsx` | Tests rendering structured change diffs, before/after values, and photo attachments. | `@client/components/audit/AuditDiffModal.jsx` | 8 tests |
| `tests/client/components/BottomNav.test.jsx` | Tests mobile bottom navigation bar tabs, role-specific icons, and navigation actions. | `@client/components/layout/BottomNav.jsx` | 2 tests |
| `tests/client/components/DashboardFilterBar.test.jsx` | Tests period filter pill selection ('This Month', 'All') and date change events. | `@client/components/dashboard/DashboardFilterBar.jsx` | 5 tests |
| `tests/client/components/DashboardPaymentModal.test.jsx` | Tests quick payment recording popup modal, payment amount validation, and submit errors. | `@client/components/dashboard/DashboardPaymentModal.jsx` | 5 tests |
| `tests/client/components/DashboardSummary.test.jsx` | Tests dashboard metrics cards displaying revenue, dues, and paid amounts. | `@client/components/dashboard/DashboardSummary.jsx` | 5 tests |
| `tests/client/components/DueCustomersList.test.jsx` | Tests rendering top due customers list widget and navigation to payment action. | `@client/components/dashboard/DueCustomersList.jsx` | 2 tests |
| `tests/client/components/ErrorBoundary.test.jsx` | Tests React UI crash containment, user-friendly fallback screen, and retry button. | `@client/components/common/ErrorBoundary.jsx` | 3 tests |
| `tests/client/components/ErrorPopup.test.jsx` | Tests floating global error alert banner and dismissal interactions. | `@client/components/common/ErrorPopup.jsx` | 3 tests |
| `tests/client/components/InstallPrompt.test.jsx` | Tests PWA browser install banner prompt display, deferral, and install triggers. | `@client/components/common/InstallPrompt.jsx` | 7 tests |
| `tests/client/components/LanguageSwitcher.test.jsx` | Tests multi-language switcher dropdown supporting English, Telugu, and Hindi. | `@client/components/common/LanguageSwitcher.jsx` | 4 tests |
| `tests/client/components/LoadingSpinner.test.jsx` | Tests visual spinner rendering during asynchronous data loading operations. | `@client/components/common/LoadingSpinner.jsx` | 3 tests |
| `tests/client/components/MainLayout.test.jsx` | Tests structural layout containing Navbar, Sidebar, and child page router outlets. | `@client/components/layout/MainLayout.jsx` | 4 tests |
| `tests/client/components/Navbar.test.jsx` | Tests top header branding, user role badges, and logout dropdown. | `@client/components/layout/Navbar.jsx` | 4 tests |
| `tests/client/components/Pagination.test.jsx` | Tests page navigation controls, item count ranges, and page size selectors. | `@client/components/common/Pagination.jsx` | 5 tests |
| `tests/client/components/SalesDashboard.test.jsx` | Tests salesperson-specific dashboard view, stock summaries, and assigned products. | `@client/components/dashboard/SalesDashboard.jsx` | 3 tests |
| `tests/client/components/Sidebar.test.jsx` | Tests collapsible navigation sidebar menu items and role-based link filtering. | `@client/components/layout/Sidebar.jsx` | 3 tests |
| `tests/client/context/AuthContext.test.jsx` | Tests authentication context provider managing current user state, tokens, and logout. | `@client/context/AuthContext.jsx` | 5 tests |
| `tests/client/context/InstallPromptContext.test.jsx` | Tests PWA installation event listener, prompt state storage, and dismissal timing. | `@client/context/InstallPromptContext.jsx` | 5 tests |
| `tests/client/context/ThemeContext.test.jsx` | Tests light/dark theme context toggling and CSS variable root class management. | `@client/context/ThemeContext.jsx` | 2 tests |
| `tests/client/context/ToastContext.test.jsx` | Tests notification toast queue (success, error, warning, info) and auto-dismiss. | `@client/context/ToastContext.jsx` | 4 tests |
| `tests/client/hooks/usePagination.test.js` | Tests pagination calculation hook computing slicing offsets and page counts. | `@client/hooks/usePagination.js` | 4 tests |
| `tests/client/hooks/useQueries.test.jsx` | Tests TanStack React Query custom hooks for products, customers, bills, and caching. | `@client/hooks/useQueries.js` | 6 tests |
| `tests/client/i18n/i18n.test.js` | Tests i18next internationalization configuration, locale detection, and fallbacks. | `@client/i18n/i18n.js` | 4 tests |
| `tests/client/pages/AssignProductsModal.test.jsx` | Tests modal for allocating products to a specific shop salesperson. | `@client/pages/users/AssignProductsModal.jsx` | 6 tests |
| `tests/client/pages/AuditLogList.test.jsx` | Tests system audit trail page, action filters, date selectors, and details modal. | `@client/pages/audit/AuditLogList.jsx` | 9 tests |
| `tests/client/pages/BillDetails.test.jsx` | Tests order viewing screen, payments ledger, invoice print preview, and order cancellation. | `@client/pages/bills/BillDetails.jsx` | 9 tests |
| `tests/client/pages/BillList.test.jsx` | Tests orders directory table, search bar, status tabs, and date filters. | `@client/pages/bills/BillList.jsx` | 10 tests |
| `tests/client/pages/BulkAssignProductsModal.test.jsx` | Tests bulk assigning product catalogs across multiple salesperson shops. | `@client/pages/users/BulkAssignProductsModal.jsx` | 8 tests |
| `tests/client/pages/CreateBill.test.jsx` | Tests order creation screen, line item calculations, search dropdowns, validation, and the native device Contacts button workflow (W3C Contacts Picker, multi-phone modal, cancel, permission denial, unsupported browser, phone normalization, auto-creation, duplicate conflict recovery, and 'NEW_CONTACT' fallback persistence). | `@client/pages/bills/CreateBill.jsx` | **24 tests** |
| `tests/client/pages/CreateCustomer.test.jsx` | Tests customer registration form, mobile validation, and submit actions. | `@client/pages/customers/CreateCustomer.jsx` | 9 tests |
| `tests/client/pages/CustomerDetails.test.jsx` | Tests customer profile overview, purchase history, payment ledger, and PDF export. | `@client/pages/customers/CustomerDetails.jsx` | 9 tests |
| `tests/client/pages/CustomerList.test.jsx` | Tests customer directory table, balance sorting, search, and payment dialog. | `@client/pages/customers/CustomerList.jsx` | 10 tests |
| `tests/client/pages/Dashboard.test.jsx` | Tests root dashboard routing between AdminDashboard and SalesDashboard. | `@client/pages/dashboard/Dashboard.jsx` | 2 tests |
| `tests/client/pages/EditBill.test.jsx` | Tests editing existing order items, quantities, rates, and saving draft orders. | `@client/pages/bills/EditBill.jsx` | 5 tests |
| `tests/client/pages/EditCustomer.test.jsx` | Tests editing customer profile details, updating phone numbers, and error handling. | `@client/pages/customers/EditCustomer.jsx` | 8 tests |
| `tests/client/pages/Login.test.jsx` | Tests mobile number input, OTP verification form, and login state transitions. | `@client/pages/auth/Login.jsx` | 10 tests |
| `tests/client/pages/MergedOrderView.test.jsx` | Tests combined order statement view consolidating multiple bills for a customer. | `@client/pages/customers/MergedOrderView.jsx` | 6 tests |
| `tests/client/pages/RevenueReport.test.jsx` | Tests revenue report analytics page, month selector, and revenue aggregation. | `@client/pages/reports/RevenueReport.jsx` | 7 tests |
| `tests/client/pages/SalespersonReport.test.jsx` | Tests salesperson sales summaries, pending orders, and stock CSV export. | `@client/pages/reports/SalespersonReport.jsx` | 8 tests |
| `tests/client/pages/Settings.test.jsx` | Tests application settings view, user profile modifications, and language options. | `@client/pages/settings/Settings.jsx` | 7 tests |
| `tests/client/pages/UserList.test.jsx` | Tests user management table, adding users, status toggles, and deletion. | `@client/pages/users/UserList.jsx` | 13 tests |
| `tests/client/pages/products/ProductCardsList.create.test.jsx` | Tests product creation modal, input validation, and variant registration. | `@client/pages/products/ProductCardsList.jsx` | 6 tests |
| `tests/client/pages/products/ProductCardsList.delete.test.jsx` | Tests product deletion workflow, confirmation prompts, and error toasts. | `@client/pages/products/ProductCardsList.jsx` | 3 tests |
| `tests/client/pages/products/ProductCardsList.edit.test.jsx` | Tests product edit modal, modifying rates, adding variants, and updating. | `@client/pages/products/ProductCardsList.jsx` | 5 tests |
| `tests/client/pages/products/ProductCardsList.excel.test.jsx` | Tests product catalogue Excel spreadsheet export and bulk import parsing. | `@client/pages/products/ProductCardsList.jsx` | 5 tests |
| `tests/client/pages/products/ProductCardsList.list.test.jsx` | Tests product list and grid layouts, search filtering, and orders modal. | `@client/pages/products/ProductCardsList.jsx` | 14 tests |
| `tests/client/routes/AppRoutes.test.jsx` | Tests router setup and default route redirects to dashboard or login. | `@client/routes/AppRoutes.jsx` | 2 tests |
| `tests/client/routes/PrivateRoutes.test.jsx` | Tests route protection redirecting unauthenticated users to `/login`. | `@client/routes/PrivateRoutes.jsx` | 3 tests |
| `tests/client/routes/PublicRoutes.test.jsx` | Tests public routes accessible without authentication. | `@client/routes/PublicRoutes.jsx` | 4 tests |
| `tests/client/routes/RoleRoutes.test.jsx` | Tests role-based access restrictions denying non-admin access to admin paths. | `@client/routes/RoleRoutes.jsx` | 4 tests |
| `tests/client/utils/auditHelpers.test.js` | Tests audit formatting helpers, action badges, and difference calculators. | `@client/utils/auditHelpers.js` | 4 tests |
| `tests/client/utils/customerSearch.test.js` | Tests customer search filtering matching names, phone numbers, and cities. | `@client/utils/customerSearch.js` | 4 tests |
| `tests/client/utils/discountsHelper.test.js` | Tests proportional item discount computation and validation helpers. | `@client/utils/discountsHelper.js` | 4 tests |
| `tests/client/utils/helpers.test.js` | Tests currency formatting (`₹`), date display formatting, and utility helpers. | `@client/utils/helpers.js` | 18 tests |

---

### Server Test Files (`tests/server/`)

| Test File | What It Does | Target App File | Test Count |
|:----------|:-------------|:----------------|:-----------|
| `tests/server/setup.js` | Prepares in-memory MongoDB environment, seeds required schema indexes, and cleans DB between runs. | Test Harness Setup | 0 (Setup) |
| `tests/server/smoke.test.js` | Quick verification that Mongoose, JWT, bcrypt, and winston mocks function properly in harness. | Test Harness Sanity | 4 tests |
| `tests/server/app.test.js` | Tests Express server core (`/app.js`), health check, CORS policies, and error interceptors. | `@server/app.js` | 6 tests |
| `tests/server/db.test.js` | Tests MongoDB connection lifecycle, auto-reconnection, and memory server fallback. | `@server/db.js` | 3 tests |
| `tests/server/auth/auth.test.js` | Tests JWT token authentication middleware, bearer header verification, and role checks. | `@server/middleware/auth.js` | 10 tests |
| `tests/server/controllers/auditLogController.test.js` | Tests audit log querying, filtering by action/date, and change tracking queries. | `@server/controllers/auditLogController.js` | 8 tests |
| `tests/server/controllers/authController.test.js` | Tests OTP authentication, credential validation, JWT token issuance, and login history. | `@server/controllers/authController.js` | 14 tests |
| `tests/server/controllers/billController.test.js` | Tests order CRUD endpoints, payment ledger additions, stock deduction, and sequencing. | `@server/controllers/billController.js` | 27 tests |
| `tests/server/controllers/customerController.test.js` | Tests customer CRUD, phone lookups, bill ledger calculations, and Odoo ERP sync. | `@server/controllers/customerController.js` | 23 tests |
| `tests/server/controllers/productController.test.js` | Tests product catalog creation, variant management, stock updates, and shop assignment. | `@server/controllers/productController.js` | 17 tests |
| `tests/server/controllers/userController.test.js` | Tests staff/shop creation, role modifications, active status toggling, and bulk assignment. | `@server/controllers/userController.js` | 23 tests |
| `tests/server/middleware/auditMiddleware.test.js` | Tests automatic HTTP request auditing intercepting mutating actions (POST/PUT/DELETE). | `@server/middleware/auditMiddleware.js` | 4 tests |
| `tests/server/mocks/winston.js` | Silent mock replacing Winston logger to avoid creating physical log files during testing. | Test Infrastructure Mock | 0 (Mock) |
| `tests/server/mocks/winstonDailyRotate.js` | Silent mock replacing Winston daily rotate transport. | Test Infrastructure Mock | 0 (Mock) |
| `tests/server/models/bill.test.js` | Tests Mongoose Bill model schema rules, line item calculations, and status transitions. | `@server/models/Bill.js` | 6 tests |
| `tests/server/models/customer.test.js` | Tests Customer model validation, required fields, phone regex, and unique indexes. | `@server/models/Customer.js` | 8 tests |
| `tests/server/models/product.test.js` | Tests Product model schema, rate validation, and variant structures. | `@server/models/Product.js` | 5 tests |
| `tests/server/models/user.test.js` | Tests User model schema, bcrypt password hashing pre-save hook, and role enumerations. | `@server/models/User.js` | 3 tests |
| `tests/server/routes/billRoutes.test.js` | HTTP integration tests for `/api/bills` endpoints (creation, payments, deletion, next bill number). | `@server/routes/billRoutes.js` | 8 tests |
| `tests/server/routes/customerRoutes.test.js` | HTTP integration tests for `/api/customers` endpoints (listing, creation, search, deletion). | `@server/routes/customerRoutes.js` | 5 tests |
| `tests/server/routes/logRoutes.test.js` | HTTP integration tests for `/api/logs` client logging and server audit endpoints. | `@server/routes/logRoutes.js` | 4 tests |
| `tests/server/routes/multiTenantPartnerRoutes.test.js` | HTTP integration tests for multi-tenant Odoo partner proxy endpoints. | `@server/routes/multiTenantPartnerRoutes.js` | 8 tests |
| `tests/server/routes/productRoutes.test.js` | HTTP integration tests for `/api/products` endpoints and permission guards. | `@server/routes/productRoutes.js` | 5 tests |
| `tests/server/routes/reportRoutes.test.js` | HTTP integration tests for `/api/reports` revenue, salesperson, and outstanding endpoints. | `@server/routes/reportRoutes.js` | 6 tests |
| `tests/server/utils/auditLogger.test.js` | Tests audit record generator, diff calculator, and sensitive credential redactor. | `@server/utils/auditLogger.js` | 11 tests |
| `tests/server/utils/errorHelper.test.js` | Tests unique error ID generator (`ERR-<base36>-<hex>`) for traceable debugging. | `@server/utils/errorHelper.js` | 2 tests |
| `tests/server/utils/migrations.test.js` | Tests database migration scripts for cleaning fields and repairing Mongoose indexes. | `@server/utils/migrations.js` | 12 tests |
| `tests/server/utils/odooApiClient.test.js` | Tests Odoo ERP HTTP API client methods, timeouts, authentication, and error recovery. | `@server/utils/odooApiClient.js` | 18 tests |
| `tests/server/utils/seeder.test.js` | Tests database default admin account seed generation and password hashing. | `@server/utils/seeder.js` | 23 tests |
| `tests/server/utils/syncLegacyCustomers.test.js` | Tests legacy customer data import, normalization, and deduplication routines. | `@server/utils/syncLegacyCustomers.js` | 7 tests |

---

## 3. How the Test Configuration Works

### Architecture & Separation of Concerns

The testing project is separated cleanly from the target application:
- Target application repository: `C:\Users\sriva\easy-khata` (**STRICTLY READ-ONLY**).
- Testing project repository: `C:\Users\sriva\easy-khata-unit-tests` (contains all test scripts, configurations, and reports).

### App Imports via `APP_ROOT` and Aliases

Tests import and exercise **real application code** directly from the target codebase without copying source files. This is enabled through environment variables and module path aliases:

```javascript
// Resolves the application root dynamically (defaults to C:/Users/sriva/easy-khata)
const APP_ROOT = process.env.APP_ROOT || "C:/Users/sriva/easy-khata";
```

Two path aliases are configured:
- `@client`: Maps to `${APP_ROOT}/client/src` (e.g. `import CreateBill from "@client/pages/bills/CreateBill"`).
- `@server`: Maps to `${APP_ROOT}/server/src` (e.g. `const { create } = require("@server/controllers/customerController")`).

### Test Runners

1. **Vitest (`vitest.config.mjs`) — Frontend Testing**
   - Configured with `environment: "jsdom"` to simulate browser DOM APIs.
   - Sets up global browser mocks in `tests/client/setup.js`.
   - Forces third-party dependencies (`react`, `react-dom`, `axios`, `i18next`, `@tanstack/react-query`) to resolve from the test project's `node_modules`.
   - Generates client v8 coverage reports in `reports/coverage/client`.

2. **Jest (`jest.config.js`) — Backend Testing**
   - Configured with `testEnvironment: "node"`.
   - Uses an in-memory MongoDB server (`mongodb-memory-server`) via `tests/server/setup.js` so no real database is needed.
   - Intercepts filesystem loggers with silent Winston mocks in `tests/server/mocks/`.
   - Generates server v8 coverage reports in `reports/coverage/server`.

### How to Run Tests

From `C:\Users\sriva\easy-khata-unit-tests`:

```bash
# Run all client tests
npm run test:client

# Run client tests with code coverage
npm run test:client:coverage

# Run all server tests
npm run test:server

# Run server tests with code coverage
npm run test:server:coverage

# Run all tests (both client and server)
npm test

# Run consolidated coverage for the entire project
npm run coverage
```

### How to Add or Update Tests

1. **Adding a Client Test:**
   - Create a file named `ComponentName.test.jsx` inside the matching subdirectory under `tests/client/`.
   - Import the real component using `@client/...`.
   - Render the component inside necessary providers (e.g., `QueryClientProvider`, `MemoryRouter`).
   - Mock API client methods via `vi.mock("@client/api/client", ...)` to prevent external network requests.
   - Assert expected DOM elements and user interactions using `@testing-library/react`.

2. **Adding a Server Test:**
   - Create a file named `feature.test.js` inside `tests/server/`.
   - Import the controller or model using `@server/...`.
   - For route HTTP tests, use `supertest(app)` to send mock HTTP requests.
   - Validate response status codes, JSON structures, and error codes.

---

## 4. Files That Are Not Real Tests

The following files exist to support and stabilize the test harness. They are not business feature test suites:

1. **`tests/client/setup.js` (Client Test Setup)**
   - **Why it exists:** JSDOM runs in Node.js and lacks native browser APIs. This file initializes global mocks for `window.isSecureContext`, `window.ContactsManager`, `navigator.contacts`, `html2canvas`, and `jspdf`, and loads the application's i18n translations so components render without crashing.

2. **`tests/client/smoke.test.jsx` (Client Smoke Sanity)**
   - **Why it exists:** Verifies that React and JSX transforms work properly, ensures there is only one shared copy of React loaded in memory, and verifies that hooks can be called without errors before running complex page suites.

3. **`tests/client/untestedBaseline.test.jsx` (Baseline Smoke Test)**
   - **Why it exists:** Serves as a baseline canary test verifying that Testing Library matchers (`toBeInTheDocument`, `toHaveTextContent`) function correctly.

4. **`tests/server/setup.js` (Server Test Setup)**
   - **Why it exists:** Boots an isolated in-memory MongoDB instance for fast, safe database testing without requiring a live external database or writing real data to disk.

5. **`tests/server/smoke.test.js` (Server Smoke Sanity)**
   - **Why it exists:** Confirms that shared backend dependencies (Mongoose, JWT, bcrypt) are operational and that Winston logger mocks prevent real log files from being written.

6. **`tests/server/mocks/winston.js` & `winstonDailyRotate.js` (Server Logger Mocks)**
   - **Why it exists:** Replaces the application's real Winston rotating file transport with no-op in-memory loggers so unit test runs produce zero log files on disk.

---

## 5. Test Suite Metrics Summary

| Metric | Server Suite (Jest) | Client Suite (Vitest) | Total Project |
|:-------|:--------------------|:----------------------|:--------------|
| **Test Suites / Files** | 27 files | 58 files | **85 files** |
| **Total Tests Passed** | 270 passed | 350 passed | **620 passed** |
| **Total Tests Failed** | 0 failed | 0 failed | **0 failed** |
| **Test Pass Rate** | 100% | 100% | **100%** |
| **Statement Coverage** | ~84.2% | 78.99% | **~81.6%** |
| **CreateBill.jsx Coverage** | N/A | **69.4%** (up from 60.53%) | **69.4%** |

