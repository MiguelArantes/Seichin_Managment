# Seichin Dojo — Architecture

This document describes the current application boundaries and the rules that must be preserved during refactoring.

## Main layers

```text
Browser entry point
  └─ app/shell.js
       ├─ app/views/       Page rendering and page-specific interaction
       ├─ app/services/    Browser orchestration (sync, backups, session, background work)
       ├─ domain/          Dojo rules and application services
       ├─ data/            IndexedDB persistence and pending-change queue
       └─ integrations/
            └─ google/     Google Drive/Sheets access, workbook schema and record mapping
```

### Application shell

`src/app/shell.js` is the composition root. It creates the application services, selects the active view, connects view handlers and starts background tasks. Business rules, record mapping and Google API workflows should not be implemented here.

### Views and interaction

- `src/app/views/*.js` renders individual pages and student-facing panels.
- `src/app/views/bind-*.js` attaches interactions to the rendered page.
- `src/app/views/student-profile.js` owns the student profile and editor workflows.
- `src/app/views/attendance.js` owns attendance page data and presentation.
- `src/app/views/dashboard.js` owns dashboard presentation.

Views may call domain services, but should not duplicate business rules.

### Domain

- `dojo-constants.js` is the canonical source for modalities and age/class groups.
- `formatters.js` contains pure formatting and age helpers.
- `financial-rules.js`, `debt-rules.js` and `enrollment-rules.js` contain reusable rules.
- `finance-service.js`, `enrollment-service.js`, `training-service.js` and `dojo-insights.js` implement application-level domain operations.
- `dojo.js` remains a compatibility entry point so existing imports do not need to change during the migration.

### Data and synchronization

Google Sheets is the shared, persistent source of dojo data. IndexedDB is a local cache and offline workspace; pending changes are queued for synchronization.

- `data/repository.js` is the compatibility entry point used by existing consumers.
- `data/repository-core.js` owns IndexedDB, local CRUD, access checks and the pending-change queue.
- `data/repository-backups.js` owns backup export, automatic snapshots and validated restore.
- `integrations/google/oauth.js` owns Google sign-in and token state.
- `integrations/google/api.js` is the authenticated HTTP transport for Google APIs.
- `integrations/google/drive.js` owns Drive folder, workbook and permission operations.
- `integrations/google/schema.js` is the canonical list of workbook tabs and columns.
- `integrations/google/workbook-schema.js` creates required tabs, validates canonical headers and applies only declared additive schema migrations after preflight.
- `integrations/google/record-codec.js` maps domain records to and from sheet rows.
- `integrations/google/sync.js` reconciles pending local changes and remote sheet records.
- `app/services/sync-controller.js` coordinates user/session state, permissions, sync status and rendering.

New persisted fields must be added to the canonical schema and the record codec, with exact column-order and round-trip tests. The first-use workbook is created from that schema.

### Browser services

- `browser-actions.js` handles file import/export and loading the Google Identity script.
- `backup-service.js` decides when a scheduled local backup is due.
- `google-session.js` restores the Google session.
- `background-tasks.js` starts periodic synchronization and debt-generation checks. Startup is idempotent.

## Invariants

1. Do not write to `main` or publish from the refactoring branch before full validation.
2. Google Sheets remains the shared source of truth; local IndexedDB is not a competing permanent store.
3. Offline changes remain queued until successfully reconciled.
4. Do not clear pending changes unless the exact successfully reconciled queue snapshot still matches.
5. The owner and explicitly authorized writers can update shared data; readers must not write.
6. The first operational workbook is created from the canonical schema. Existing workbooks may receive only explicitly declared additive, versioned migrations after a complete preflight; reject every unexpected layout before changing the workbook.
7. A student may belong to multiple habitual classes.
8. Keep the compatibility exports in `domain/dojo.js` until all consumers have been migrated deliberately.

## Validation

The workflow in `.github/workflows/validate.yml` checks JavaScript syntax, domain tests, module imports, demo fixture integrity, Google Sheets schema consistency and a Chromium startup/navigation smoke test.

A green smoke test is not a substitute for end-to-end testing of financial operations, multi-user synchronization, backups/restoration and complete student/attendance workflows.
