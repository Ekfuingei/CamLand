# CamLand Testing Guide

Complete unit, integration, end-to-end, and security test suite.

## Prerequisites

- Node.js 20+
- PostgreSQL (for integration tests)
- `DATABASE_URL` in `.env` for API integration tests

## Test Scripts

| Command | Description |
|---------|-------------|
| `pnpm test` | Run all package tests (Turbo) |
| `pnpm test:api` | API unit + integration tests |
| `pnpm test:e2e` | Playwright E2E tests |
| `pnpm --filter @camland/api test:coverage` | API with coverage report |
| `pnpm --filter @camland/blockchain test` | Smart contract tests |

## 1. API Unit & Integration Tests (Vitest)

**Location:** `apps/api/src/__tests__/`

**Setup:**
```bash
cd apps/api
pnpm install  # Install vitest, supertest
```

**Run:**
```bash
pnpm test
# or with coverage
pnpm test:coverage
```

**Test files:**
- `health.test.ts` – Health check (requires DB)
- `auth.test.ts` – Login, register, /me (requires DB)
- `parcels.test.ts` – Parcel CRUD (requires DB)
- `verification.test.ts` – Public verification (requires DB)
- `security.test.ts` – Auth bypass, injection, headers (no DB)

**Note:** Integration tests that use Prisma require `DATABASE_URL` pointing to a PostgreSQL instance. If the database is unavailable, health and some auth/parcel/verification tests may fail or skip.

## 2. E2E Tests (Playwright)

**Location:** `e2e/`

**Setup:**
```bash
pnpm install  # Install @playwright/test
pnpm exec playwright install  # Install browsers (chromium, etc.)
```

**Run:**
```bash
pnpm test:e2e
```

By default, Playwright starts the API and Citizen Portal before running. Set `CI=1` to use already-running servers.

**Projects:**
- `api` – `e2e/api/*.spec.ts` – API HTTP tests
- `portal` – `e2e/portal/*.spec.ts` – Citizen portal UI tests

**Env vars:**
- `API_URL` – API base URL (default: http://localhost:4000)
- `PORTAL_URL` – Citizen portal URL (default: http://localhost:5173)

## 3. Security Tests

**Location:** `apps/api/src/__tests__/security.test.ts`

**Coverage:**
- Protected routes return 401 without JWT
- Invalid/expired tokens rejected
- SQL injection attempts in login and verification
- Helmet security headers present

## 4. Blockchain Unit Tests (Hardhat)

**Location:** `packages/blockchain/test/`

**Run:**
```bash
cd packages/blockchain
pnpm test
```

**Contracts tested:**
- `RevenueSplit` – Fee distribution logic, constants, events

## Test Matrix

| Layer | Framework | DB Required | Notes |
|-------|-----------|-------------|-------|
| API unit | Vitest | No | Auth validation, security |
| API integration | Vitest + supertest | Yes | Auth, parcels, verification |
| E2E API | Playwright | Yes | HTTP against running API |
| E2E portal | Playwright | Optional | UI flows |
| Security | Vitest | No | Auth bypass, injection |
| Blockchain | Hardhat | No | In-memory network |

## CI/CD

Example GitHub Actions snippet:

```yaml
- name: Run API tests
  run: pnpm test:api
  env:
    DATABASE_URL: postgresql://...
    JWT_SECRET: ci-secret
    DISPUTE_FEE_BYPASS: "1"

- name: Run E2E
  run: pnpm test:e2e
```
