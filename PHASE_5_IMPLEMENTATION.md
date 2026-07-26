# Phase 5 Implementation

## Goal

Phase 5 replaces demo-first setup assumptions with a tenant-aware bootstrap flow so a fresh Yabil installation can create its first company and administrator without seeded platform users.

## Delivered In Phase 5

- public setup API for:
  - setup status
  - first-run bootstrap
- platform setup states:
  - `bootstrap_required`
  - `ready`
  - `inconsistent`
- first-run bootstrap flow creates:
  - the first company
  - the first admin user
  - the admin membership for that company
  - an authenticated desktop session immediately after setup
- company bootstrap aligns with the one-database-per-company tenant model by generating a company-specific database name
- direct login now returns a setup-required conflict when the platform has not been initialized
- desktop startup now checks setup status before showing sign-in
- desktop first-run bootstrap screen added for:
  - company name
  - admin full name
  - admin username
  - admin password
- desktop inconsistent-state handling added so partial platform records do not silently fail as bad login attempts
- demo seeding is now opt-in instead of the default runtime behavior
- API integration tests added for:
  - fresh setup status
  - bootstrap flow
  - repeat-bootstrap blocking
  - inconsistent setup detection
  - Mongo-backed tenant bootstrap resolution

## Important Technical Notes

- Demo platform data is no longer assumed by default. `YABIL_SEED_DEMO_DATA=true` is now an explicit development choice.
- Bootstrap does not seed stock data. A newly created company starts with an empty stock workspace ready for real setup.
- Production routing continues through the Vercel `api/v1/index` entry so nested setup and stock routes resolve consistently.

## Verification Completed

- `corepack pnpm --filter @yabil/contracts build`
- `corepack pnpm --filter @yabil/domain build`
- `corepack pnpm --filter @yabil/api typecheck`
- `corepack pnpm --filter @yabil/api test`
- `corepack pnpm --filter @yabil/desktop typecheck`
- `corepack pnpm --filter @yabil/desktop build`
- tenant bootstrap verified through both in-memory and Mongo-backed API tests

## Manual Walkthrough

### Fresh system setup

1. Start the API with `YABIL_SEED_DEMO_DATA=false`.
2. Open the desktop app.
3. Confirm the first screen is the bootstrap screen, not the sign-in screen.
4. Enter:
   - company name
   - admin full name
   - admin username
   - admin password
   - confirm password
5. Submit the form.
6. Confirm the app signs in automatically and opens stock for the new company.
7. Confirm the stock master is empty instead of showing demo rows.

### Restart and sign-in

1. Sign out.
2. Confirm the sign-in screen appears instead of the bootstrap screen.
3. Sign in with the admin credentials created during bootstrap.
4. Confirm the company opens successfully.

### Inconsistent-state handling

1. Create a partial platform state manually in the platform database so a company exists without a matching user.
2. Open the desktop app.
3. Confirm the app shows a manual-recovery message instead of pretending sign-in failed.

## Next Phase Candidates

1. Wire invoice and GRV modules into stock history and quantity movements.
2. Expand role controls beyond the Phase 4 and Phase 5 basic-role foundation.
3. Add supplier and richer product maintenance workflows to the desktop UI.
