# Easy Khata Unit Tests

An isolated unit and integration test project for Easy Khata, located in a completely separate directory without modifying or installing any packages inside the application repository.

---

## 1. Safety Rules & Project Layout

The application repository is treated as **STRICTLY READ-ONLY**:
- App Repo: `C:\Users\sriva\easy-khata`
- Test Project: `C:\Users\sriva\easy-khata-unit-tests`
- No git, container, or package installation commands are ever run against `easy-khata`.
- Real `.env` files are never read or committed (in-memory MongoDB and dummy JWT secrets are used).

### Complete Directory Layout

```text
easy-khata-unit-tests/
├── jest.config.js              # Jest configuration for server CommonJS testing
├── vitest.config.mjs           # Vitest configuration for client ESM/React testing
├── package.json                # Dedicated testing dependencies and runner scripts
├── README.md                   # Setup guide and architecture documentation
├── UNIT_TEST_PROMPT.md         # Reference specifications
└── tests/
    ├── server/                 # Backend Node.js / CommonJS test suite (Jest)
    │   ├── mocks/
    │   │   ├── winston.js              # In-memory logger mock (prevents disk writes)
    │   │   └── winstonDailyRotate.js   # Rotation transport mock
    │   ├── setup.js            # MongoMemoryServer in-memory DB & test JWT_SECRET
    │   ├── smoke.test.js       # Verifies singleton mongoose, jwt, bcrypt, logger
    │   ├── models/
    │   │   ├── bill.test.js            # Line totals, discounts, auto-due, status transitions
    │   │   ├── customer.test.js        # Required fields, trims, default country
    │   │   ├── product.test.js         # Variants, stock counts, trimming
    │   │   └── user.test.js            # Password hashing, bcrypt verification, role defaults
    │   ├── auth/
    │   │   └── auth.test.js            # Token authentication & RBAC checkRole
    │   ├── middleware/
    │   │   └── auditMiddleware.test.js # Mutating request audit hooks & error resilience
    │   ├── routes/
    │   │   ├── billRoutes.test.js      # CRUD, outStock tracking, sequential numbers
    │   │   ├── customerRoutes.test.js  # CRUD, phone search, customer ledger
    │   │   ├── productRoutes.test.js   # Catalog scoping, duplicate prevention
    │   │   └── reportRoutes.test.js    # Revenue, salesperson reports, date range checks
    │   └── utils/
    │       ├── errorHelper.test.js     # Unique error ID generation
    │       └── odooApiClient.test.js   # Mocked partner sync, timeouts, HTTP errors
    └── client/                 # Frontend React 19 / ESM test suite (Vitest)
        ├── setup.js            # JSDOM & @testing-library/jest-dom matchers
        ├── smoke.test.jsx      # Smoke tests proving single React 19 runtime
        ├── utils/
        │   ├── helpers.test.js         # Currency, formatting, dues percentage math
        │   ├── customerSearch.test.js  # Prefix and phone fuzzy search ranking
        │   ├── discountsHelper.test.js # Serialization & parsing of tagged notes
        │   └── auditHelpers.test.js    # Action labels, severity badges, summaries
        ├── context/
        │   └── AuthContext.test.jsx    # Token persistence, auto-verify, role exposure
        ├── api/
        │   └── client.test.js          # Request/response interceptors & 401 handling
        ├── components/
        │   ├── DashboardFilterBar.test.jsx # "This Month" / "All" pills, date ranges
        │   ├── BottomNav.test.jsx      # Primary nav & More menu validation
        │   ├── DueCustomersList.test.jsx   # Top Due Customers descending sorting
        │   ├── AddProductModal.test.jsx    # Required inputs, dynamic variant rows
        │   └── DashboardSummary.test.jsx   # Dual progress bar & breakdown stats
        └── i18n/
            └── i18n.test.js            # English, Hindi, Telugu translation switching
```

---

## 2. Configuration & Module Resolution

### APP_ROOT Constant
A single `APP_ROOT` constant defaults to `C:/Users/sriva/easy-khata`:
- Server (`jest.config.js`): Maps `@server/*` to `${APP_ROOT}/server/src/*`. Uses `require.resolve()` to enforce single shared instances of `mongoose`, `jsonwebtoken`, and `bcryptjs`.
- Client (`vitest.config.mjs`): Maps `@client/*` to `${APP_ROOT}/client/src/*`. Dedupes `react`, `react-dom`, `react-router`, `react-router-dom`, `@tanstack/react-query`, `react-i18next`, and `react-datepicker` so that all modules resolve to the single React 19 instance in `easy-khata-unit-tests/node_modules`.

---

## 3. How to Run the Tests

Run all commands from `C:\Users\sriva\easy-khata-unit-tests`:

```bash
# 1. Run all server tests (Jest)
npm run test:server

# 2. Run all client tests (Vitest)
npm run test:client

# 3. Run BOTH suites sequentially
npm run test:all

# 4. Run full test suite with code coverage on real app source files
npm run test:coverage
```

---

## 4. How to Add a New Test

### Adding a Server Test
1. Create a new test file in `tests/server/<category>/<name>.test.js`.
2. Import app files using the `@server` alias:
   ```javascript
   const Bill = require("@server/models/Bill");
   const app = require("@server/app");
   ```
3. Run Jest: `npx jest tests/server/<category>/<name>.test.js`.

### Adding a Client Test
1. Create a new test file in `tests/client/<category>/<name>.test.jsx`.
2. Import components using the `@client` alias:
   ```javascript
   import { render, screen } from "@testing-library/react";
   import DashboardFilterBar from "@client/components/dashboard/DashboardFilterBar";
   ```
3. Run Vitest: `npx vitest run tests/client/<category>/<name>.test.jsx`.

---

## 5. Summary of Domain Confirmations (`// CONFIRM`)

- **Report Date Boundaries**: `reportController.js` only parses `req.query.month` (`YYYY-MM`). It creates `startDate = new Date(year, mon - 1, 1)` and `endDate = new Date(year, mon, 1)` with query `{ billDate: { $gte: startDate, $lt: endDate } }`. The exclusive upper bound includes the last day up to `23:59:59.999` local time. Custom `startDate` / `endDate` query parameters are ignored.
- **Audit Log Date Boundaries**: `auditLogController.js` accepts `startDate` and `endDate` (`YYYY-MM-DD`). It sets `endDate` to `new Date(year, mon - 1, day, 23, 59, 59, 999)` with `{ createdAt: { $lte: end } }`, fully covering the final millisecond.
- **Stock Tracking in Bill Model**: Creating/updating bills updates `product.outStock` (the quantity sold), while leaving physical `product.inStock` intact.
- **Paid Amount Auto-Calculation**: In `Bill.js`, `paidAmount` is strictly recomputed from `payments.reduce(...)` during validation; directly supplying `paidAmount` without `payments` entries resets it to 0.

---

## 6. Suggested CI Workflow (GitHub Actions)

If enabled, this workflow checks out both repositories side-by-side:

```yaml
name: Test Easy Khata

on:
  push:
    branches: [main, master]
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout Easy Khata App Repo
        uses: actions/checkout@v4
        with:
          repository: FLTY-Services-Private-Limited/easy-khata
          path: easy-khata

      - name: Checkout Unit Test Project
        uses: actions/checkout@v4
        with:
          path: easy-khata-unit-tests

      - name: Set up Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'npm'
          cache-dependency-path: easy-khata-unit-tests/package.json

      - name: Install Test Dependencies
        working-directory: easy-khata-unit-tests
        run: npm ci

      - name: Run Server Tests
        working-directory: easy-khata-unit-tests
        env:
          APP_ROOT: ../easy-khata
        run: npm run test:server

      - name: Run Client Tests
        working-directory: easy-khata-unit-tests
        env:
          APP_ROOT: ../easy-khata
        run: npm run test:client
```
