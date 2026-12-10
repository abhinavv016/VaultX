# VaultX — Cloud-Based File Storage System

VaultX is a production-oriented cloud file storage platform (inspired by Google Drive and Dropbox) built with a decoupled TypeScript frontend and backend architecture.

## Current Status: Phase 4 (Tigris Object Storage Integration)

Phase 1 established the decoupled React + Vite + TypeScript frontend (`client/`) and Express + TypeScript backend (`server/`) with `/api/health` connectivity.

Phase 2 added the normalized PostgreSQL database schema (`User`, `Folder`, `File`, `FileShare`, `FolderShare`), migrations, recursive cycle-prevention trigger, reusable Prisma client singleton, and transactional storage integrity helpers.

Phase 3 added Clerk authentication and authorization (`@clerk/react` and `@clerk/express`) with protected routes, PostgreSQL user sync, and resource permission checks.

Phase 4 adds:
- AWS SDK v3 (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`) configured for Tigris S3-compatible object storage (`server/src/config/tigris.ts`)
- Reusable `TigrisStorageService` (`server/src/services/tigris.service.ts`) supporting object CRUD, `HeadObjectCommand` verification, existence checks, CORS configuration, and short-lived presigned PUT/GET URLs
- Direct-to-Tigris file APIs (`POST /api/files/upload-url`, `POST /api/files/complete-upload`, `GET /api/files/:fileId/download-url`, `GET /api/files/:fileId/metadata`, `DELETE /api/files/:fileId`)
- Strict input validation (`server/src/validators/file.validator.ts`), `HeadObjectCommand` authoritative size/type verification, orphan object cleanup, and transactional delete rollback consistency
- Automated file API & Tigris storage test suite (`npm --prefix server run files:test`)

The complete frontend upload UI remains deferred to the next phase.

## Project Structure

```text
VaultX/
├── client/
│   ├── src/
│   │   ├── assets/          # Static assets
│   │   ├── components/      # Reusable UI components & route guards (ProtectedRoute, ClerkApiBridge)
│   │   ├── contexts/        # React context providers (reserved for future phases)
│   │   ├── hooks/           # Custom hooks & TanStack Query hooks (useHealthCheck, useCurrentUser)
│   │   ├── layouts/         # Page shell layouts (MainLayout)
│   │   ├── pages/           # Route views (HomePage, LoginPage, SignUpPage, DashboardPage, AccountPage, HealthPage)
│   │   ├── services/        # Axios instance & API modules (apiClient, healthService, authService)
│   │   ├── types/           # Shared TypeScript interfaces
│   │   └── utils/           # Environment & formatting helpers
│   ├── .env.example
│   ├── eslint.config.js
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── server/
│   ├── prisma/
│   │   ├── migrations/      # Versioned PostgreSQL migrations & integrity triggers
│   │   └── schema.prisma    # Normalized Prisma data model
│   ├── src/
│   │   ├── config/          # Typed environment loader & Prisma client singleton
│   │   ├── controllers/     # HTTP request/response handlers
│   │   ├── middlewares/     # Auth, authorization, error & 404 handlers
│   │   ├── routes/          # Express route definitions
│   │   ├── scripts/         # Database & auth verification scripts
│   │   ├── services/        # Business logic, Clerk sync & transactional DB services
│   │   ├── types/           # Backend TypeScript interfaces & Express augmentations
│   │   ├── utils/           # AppError & asyncHandler utilities
│   │   ├── validators/      # Request validation schemas & UUID helpers
│   │   ├── app.ts           # Express application factory
│   │   └── server.ts        # HTTP server entry point & graceful shutdown
│   ├── .env.example
│   ├── eslint.config.js
│   ├── package.json
│   └── tsconfig.json
├── docker-compose.yml
├── .gitignore
├── .prettierrc
└── package.json
```

## Local Setup & Running

### 1. Install Dependencies

```bash
npm --prefix server install
npm --prefix client install
```

### 2. Configure Environment Variables

Copy the example environment files if `.env` files are not already present:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

### 3. Run Development Servers

Start the backend (`http://localhost:5001`) and frontend (`http://localhost:5173`) in separate terminals:

```bash
# Terminal 1 — Backend API
npm --prefix server run dev

# Terminal 2 — Frontend SPA
npm --prefix client run dev
```

### 4. Verify Health Endpoints

- Backend API health check: `GET http://localhost:5001/api/health`
- Frontend application: `http://localhost:5173`
- Frontend health page: `http://localhost:5173/health`

## Database, Auth & Storage Verification Commands

```bash
npm --prefix server run db:validate
npm --prefix server run db:generate
npm --prefix server run db:deploy
npm --prefix server run db:status
npm --prefix server run db:test
npm --prefix server run auth:test
npm --prefix server run files:test
```

## Tigris Object Storage Setup

1. Create a **private** bucket in Tigris (`https://console.tigris.dev`) and generate an Access Key ID and Secret Access Key scoped to that bucket.
2. Set `TIGRIS_ACCESS_KEY_ID`, `TIGRIS_SECRET_ACCESS_KEY`, `TIGRIS_BUCKET_NAME`, and `TIGRIS_ENDPOINT` (`https://fly.storage.tigris.dev`) in `server/.env`.
3. Configure bucket CORS to allow your frontend origin (`CLIENT_URL`, e.g., `http://localhost:5173`) with `GET`, `PUT`, and `HEAD` methods and `Content-Type`, `Content-Length` headers (`TigrisStorageService.configureCors()` is also provided for programmatic CORS setup).

## Quality Checks

From the repository root:

```bash
npm run typecheck
npm run lint
npm run format:check
npm run build
```
