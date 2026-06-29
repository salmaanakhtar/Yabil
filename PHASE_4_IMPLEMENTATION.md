# Phase 4 Implementation

## Goal

Phase 4 delivers authenticated desktop access for Yabil so stock workflows run through a real login, session, and company-selection flow instead of legacy request headers.

## Delivered In Phase 4

- backend session API for:
  - login
  - refresh
  - current session lookup
  - company selection
  - logout
- JWT access tokens plus refresh-token-backed sessions
- multi-company session behavior:
  - users with one company auto-select into that company
  - users with multiple companies must choose an active company before company-scoped work
- Phase 4 demo auth seeding:
  - `admin` user with access to both seeded companies
  - `viewer` user with standard-user access to the primary seeded company
- desktop auth session persistence in local storage
- automatic desktop token refresh for authenticated API calls
- desktop login screen
- desktop company-selection screen
- stock workbench gating behind authenticated company context
- desktop company switching and sign-out actions
- desktop role-aware stock UI behavior:
  - admin users can maintain stock
  - standard users are limited to read-only review flows
- API auth integration tests covering:
  - login
  - required company selection
  - company switching
  - standard-user mutation blocking
  - refresh and logout
- Vercel production deployment updated for Phase 4 auth flows

## Important Technical Notes

- Desktop stock calls no longer send `x-company-id` and `x-user-role` as the main access path.
- The shared backend now expects bearer-authenticated desktop access for the Phase 4 flow.
- The Vercel deployment uses a single `api/v1/index.ts` function entry with rewrites so nested Phase 4 API routes resolve reliably in production.
- Legacy context-header support remains configurable through `YABIL_ALLOW_LEGACY_CONTEXT_HEADERS` for compatibility during transition and tests.

## Verification Completed

- `corepack pnpm --filter @yabil/api test`
- `corepack pnpm --filter @yabil/api build`
- `corepack pnpm --filter @yabil/api typecheck`
- `corepack pnpm --filter @yabil/desktop build`
- `corepack pnpm --filter @yabil/desktop typecheck`
- local API flow verified on `http://127.0.0.1:3100/api/v1`
- production API flow verified on `https://yabil-api.vercel.app/api/v1`

## Demo Session Walkthrough

### Admin flow

1. Sign in with:
   - username: `admin`
   - password: `Admin123!`
2. Confirm the company-selection screen appears.
3. Choose `Yabil Demo Company`.
4. Confirm the stock master opens with admin actions available.
5. Switch to `Yabil Demo Company Trade`.
6. Confirm the stock list refreshes into the trade-company dataset.

### Standard user flow

1. Sign in with:
   - username: `viewer`
   - password: `Viewer123!`
2. Confirm the app opens directly into the primary company without a company-selection step.
3. Confirm stock rows and detail are visible.
4. Confirm create/edit/opening-balance/deactivate actions are not available in the desktop UI.

## Next Phase Candidates

1. Replace demo bootstrap with tenant-aware onboarding and admin setup.
2. Connect invoice and GRV movements back into stock history and quantity.
3. Expand the permission model beyond the Phase 4 basic-role shape.
