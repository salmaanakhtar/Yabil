# Phase 1 Foundation Decisions

## Summary

This document completes Phase 1 for `Yabil` by locking the technical foundation for v1 implementation. It chooses the concrete desktop stack, backend stack, API shape, authentication model, MongoDB Atlas tenancy model, and deployment direction so the stock module can be built on stable technical decisions.

Phase 1 is architecture and stack selection only. It does not start app scaffolding or feature implementation.

## Chosen Stack

### Monorepo And Language

- Monorepo structure using `pnpm` workspaces
- Single language across desktop, backend, and shared packages: `TypeScript`
- Shared packages for:
  - API contracts and schemas
  - domain types
  - common utilities

### Desktop App

- Desktop framework: `Electron`
- Renderer: `React`
- Build tool: `Vite`
- UI component direction: `@carbon/react`
- Routing: `react-router`
- Server-state/data fetching: `@tanstack/react-query`

Reasoning:

- Electron is the safest fit for a business-heavy desktop product with dense forms, printable documents, keyboard workflows, and future invoice/report generation.
- React aligns well with the design direction and gives fast iteration for complex admin screens.
- Carbon React is the closest practical fit to the IBM/Carbon-inspired design language already documented in `DESIGN.md`.

### Backend API

- Runtime: `Node.js`
- Framework: `Fastify`
- Language: `TypeScript`
- Validation and request/response schemas: `Zod`
- Logging: `Pino`

Reasoning:

- Fastify gives a clean, fast JSON API with less framework overhead than a heavier server framework.
- Zod allows one shared schema strategy between frontend and backend.
- This keeps the system strongly typed end to end without splitting validation rules across layers.

### Database

- Primary database platform: `MongoDB Atlas`
- Driver: official `mongodb` Node.js driver
- No ODM in v1

Reasoning:

- The official driver keeps the data layer explicit and avoids ODM abstraction overhead while the domain is still being shaped.
- A plain driver also fits better with the one-database-per-company model and explicit repository patterns.

## API Shape

- API style: versioned `REST JSON`
- Base prefix: `/api/v1`
- Transport: `HTTPS`
- Desktop app communicates only with the backend API
- Desktop app does not connect directly to MongoDB Atlas

### API Conventions

- JSON request and response bodies
- Company context is resolved server-side from the authenticated session and the selected company
- Standard pagination for list endpoints
- Filter and sort parameters via query string
- All stock/business rules execute on the backend, not in the desktop client

Reasoning:

- REST is the simplest and most maintainable fit for the module-driven, form-heavy business workflows in scope.
- It is easier to debug, document, and secure for a multi-user desktop business application than introducing GraphQL or direct database access.

## Authentication And Authorization

### Auth Model

- Backend-managed username/password authentication
- Password hashing with `bcrypt`
- Short-lived JWT access tokens
- Long-lived refresh tokens
- Desktop app stores refresh tokens securely using the operating system credential store

### Session Flow

1. User logs in with username and password
2. Backend returns access token and refresh token
3. User selects an allowed company after login if they belong to more than one company
4. Backend issues company-scoped session context for subsequent requests
5. Desktop app refreshes access tokens through the backend when required

### Role Model For V1

- `admin`
- `standard_user`

V1 role behavior:

- `admin`: stock CRUD, opening balances, deactivate/reactivate, department maintenance
- `standard_user`: stock master viewing and detail viewing only

Reasoning:

- This is strong enough for multi-user protection without over-designing permissions before the accounting workflows exist.

## MongoDB Atlas Tenancy Model

### Company Isolation

- One MongoDB Atlas cluster per environment
- One database per company inside that environment
- One shared platform database for global metadata

### Database Split

Shared platform database stores:

- users
- company records
- user-to-company membership
- auth/session metadata
- tenant connection metadata

Each company database stores:

- stock data
- departments
- suppliers
- future invoices, GRVs, and accounting records for that company

### Backend Tenancy Rules

- Every authenticated request resolves the active company from the user session
- Backend opens or reuses the correct company database connection
- No request may access company data without an active company context
- Cross-company reads are not allowed in normal application flows

Reasoning:

- This keeps company data operationally isolated while still allowing one shared authentication and platform layer.
- It also reduces accidental cross-company query risk compared with storing all companies in one database.

## Desktop Packaging And Deployment

### Desktop Distribution

- Packaging tool: `electron-builder`
- Initial target platform: `Windows`
- Installer format: `NSIS`

Reasoning:

- This is the most practical starting point for a Sage-style business desktop app where Windows is the most likely first deployment environment.

### Backend Deployment

- Backend packaged as a `Docker` container
- Initial deployment target: managed container hosting such as `Render`
- Separate environments:
  - development
  - staging
  - production

Reasoning:

- Containerized deployment keeps infrastructure flexible while staying simple enough for early delivery.

## Repository Structure Direction

The project should be scaffolded later as a monorepo shaped roughly like this:

```text
apps/
  desktop/
  api/
packages/
  contracts/
  domain/
  ui/
  config/
```

Meaning:

- `apps/desktop`: Electron main process and React renderer
- `apps/api`: Fastify backend
- `packages/contracts`: Zod schemas and API contracts
- `packages/domain`: shared domain types and business constants
- `packages/ui`: shared desktop UI primitives if needed later
- `packages/config`: shared TypeScript, lint, and tooling config

## Non-Goals Of Phase 1

Phase 1 does not include:

- desktop scaffold creation
- backend scaffold creation
- database schema implementation
- stock CRUD implementation
- stock master UI implementation
- invoice or GRV implementation

## What Phase 2 Starts With

After this foundation, the next phase should:

1. Define shared stock contracts and validation schemas
2. Define collection structure and repository boundaries
3. Scaffold the monorepo
4. Implement the stock domain and stock APIs

## Locked Assumptions

- The desktop app will not talk directly to Atlas
- MongoDB Atlas remains the primary database choice
- The API remains REST over HTTPS
- The initial desktop target is Windows
- V1 authentication uses local system accounts managed by the backend rather than external SSO
- V1 permissions remain basic roles until later accounting modules require finer control
