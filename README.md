# CamLand — Cameroon Digital Land Registry System

A national digital land registry combining GIS, blockchain, AI (Google Gemini), and mobile money to eliminate land fraud, resolve disputes, and increase government land tax revenue.

## Monorepo Structure

```
camland/
├── apps/
│   ├── api/                  # Node.js + Express backend (REST API)
│   ├── citizen-portal/        # React — landowners, buyers, heirs
│   ├── ministry-portal/       # React — MINDCAF officers
│   ├── notary-portal/         # React — notaries (co-sign, verify)
│   ├── court-portal/          # React — judges, dispute resolution
│   ├── public-verification/  # React — read-only parcel lookup
│   └── field-agent/          # React Native — surveyors (offline-first)
├── packages/
│   ├── types/                # Shared TypeScript types
│   ├── database/             # Prisma + PostgreSQL + PostGIS schema
│   ├── ui/                   # Shared React components
│   ├── blockchain/           # Smart contracts (Solidity, Polygon)
│   ├── ai/                   # Google Gemini (OCR, assistant)
│   └── gis/                  # GIS utilities (overlap, area)
├── docker-compose.yml
└── package.json
```

## Prerequisites

- **Node.js** >= 20
- **pnpm** 9.x
- **Docker** (for PostgreSQL + Redis)
- **PostGIS** extension (included in docker image)

## Quick Start

### 1. Install dependencies

```bash
pnpm install
```

### 2. Start database & Redis

```bash
docker-compose up -d
```

### 3. Configure environment

```bash
cp .env.example .env
# Edit .env with your DATABASE_URL, GEMINI_API_KEY, VITE_MAPBOX_TOKEN
```

### 4. Run database migrations

```bash
pnpm db:migrate
pnpm db:postgis   # Enable PostGIS + spatial index (run after first migrate)
pnpm db:seed
```

### 5. Start all apps (development)

```bash
pnpm dev
```

This runs:
- **API** — http://localhost:4000
- **Citizen Portal** — http://localhost:5173
- **Ministry Portal** — http://localhost:5174
- **Notary Portal** — http://localhost:5175
- **Court Portal** — http://localhost:5176
- **Public Verification** — http://localhost:5177

For Field Agent (mobile): `pnpm --filter @camland/field-agent start`

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start all apps in dev mode |
| `pnpm build` | Build all packages and apps |
| `pnpm db:migrate` | Run Prisma migrations |
| `pnpm db:seed` | Seed development data |
| `pnpm db:studio` | Open Prisma Studio |
| `pnpm lint` | Lint all packages |

## Portals

| Portal | Port | Purpose |
|--------|------|---------|
| Citizen | 5173 | Register land, view titles, pay tax, verify parcels |
| Ministry | 5174 | Approve registrations, monitor transactions, reports |
| Notary | 5175 | Co-sign transactions, verify identity |
| Court | 5176 | Dispute resolution, rulings |
| Public Verification | 5177 | Read-only parcel lookup (no login) |
| Field Agent | (Expo) | GPS surveying, offline parcel mapping |

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Mapbox GL JS
- **Backend:** Node.js, Express, Prisma
- **Database:** PostgreSQL + PostGIS (spatial queries)
- **Cache:** Redis
- **Blockchain:** Polygon (MVP), Hyperledger Fabric (production)
- **AI:** Google Gemini (document OCR, citizen assistant)

## API Endpoints

| Endpoint | Auth | Description |
|----------|------|-------------|
| `POST /api/auth/login` | No | Login |
| `POST /api/auth/register` | No | Register citizen |
| `GET /api/auth/me` | Yes | Current user |
| `GET /api/parcels` | No | List parcels |
| `POST /api/parcels` | Yes | Create parcel (citizen, ministry, field_agent) |
| `POST /api/sales/initiate` | Yes | Initiate land sale |
| `POST /api/disputes/file` | Yes | File dispute |
| `POST /api/inheritance/will` | Yes | Create digital will |
| `POST /api/leases` | Yes | Create lease |
| `POST /api/mortgages` | Yes | Register mortgage |
| `POST /api/tax/pay` | Yes | Pay land tax |
| `GET /api/verification/search?q=` | No | Public parcel search |
| `GET /api/verification/parcel/:id` | No | Public parcel status |
| `POST /api/ussd` | No | USSD callback (telecom gateway) |

## Blockchain Contracts

- **LandParcel** — ERC-721 parcel tokens
- **TaxRegistry** — Tax clearance gate
- **TitleTransfer** — Sale escrow, 72h cooling, multi-sig
- **DisputeRegistry** — Dispute filing, court ruling execution
- **CustomaryRights** — Community land, council signatures

Deploy: `cd packages/blockchain && npx hardhat run scripts/deploy.ts --network polygon-amoy`

## SEO

Public-facing apps (public-verification, citizen-portal) include meta tags, Open Graph, Twitter Cards, JSON-LD structured data, `robots.txt`, and sitemaps. See [docs/SEO.md](docs/SEO.md) for details and production checklist.

## License

Proprietary — CamLand Project Team
