# Seichin Dojo

Progressive Web App for managing dojo operations.

## Data architecture

- The dojo owner's Google Drive contains the shared Google Sheets workbook.
- Each operational dataset has its own worksheet; records are identified by stable IDs and related through IDs, not names.
- Each device keeps a local IndexedDB copy so the app remains usable offline.
- Offline business-data changes are kept in a durable local queue and synchronized with the owner's workbook when authorized.
- Synchronization uses per-record rows and tombstones (`apagado`), with timestamps in `sync_atualizado_em`. It does not use `Registos` as the operational data store.
- Google account connection and backup scheduling are device-local metadata; they are not synchronized as dojo data.
- The owner creates the workbook in their own Google account. Collaborators select that same workbook through Google Picker and receive the access level granted by the owner.

## Operational worksheets

The workbook contains separate tabs for students, modalities, student-modality links, class types, attendance, events, registrations, graduations, graduation catalogue, debts, payments, schedules, settings and metadata.

The current application still keeps some values in its local model as labels/arrays and maps them to stable IDs when writing the normalized Sheets representation. The relational schema document describes the intended normalized operational model and identifies migration work that is not yet applied to IndexedDB.

## Implemented application areas

- Student records with contacts, modalities, status and individual fees.
- Attendance records by date, modality and age group.
- Monthly and annual debt generation with catch-up and duplicate protection.
- Payment registration, partial payments and positive credit balances.
- Events, registrations and separate attendance state.
- Technical graduation history and alerts after more than nine months.
- Weekly class schedule records by day, time, modality and age group.
- Upcoming birthday overview and dedicated birthday page.
- Student profile with consolidated personal, enrollment, attendance, event, graduation and financial history.
- Financial debt filters by type and status, monthly receipts KPI, and graduation history filters by student and modality.
- Local IndexedDB persistence and JSON backup/restore.
- PWA manifest and service-worker app-shell caching.

## Google connection and deployment

The owner creates one `Seichin Dojo` folder and one `Seichin Dojo - Dados` spreadsheet. Collaborators select that existing spreadsheet through Google Picker; they should not create a separate workbook for the same dojo. Access invitations and role management are applied directly to the shared spreadsheet.

The Google OAuth Client ID, Picker API key and Cloud project number in `src/integrations/google/client.js` are application-level public identifiers/configuration, not the owner's personal Google credentials. Google OAuth consent, authorized origins, API enablement, key restrictions and production deployment must be verified in the owning Google Cloud project. Never add a client secret to this repository.

## Synchronization and migration

- Existing workbooks are upgraded additively: expected columns are appended only when the current header row is a compatible prefix. Incompatible headers stop synchronization without overwriting existing data.
- **Single source of truth for Google Sheets structure:** `src/integrations/google/schema.js` defines every worksheet and business column. Both workbook creation (`client.js`) and synchronization/migration (`sync.js`) import this schema. Add every new persisted field there; new workbooks receive it automatically and compatible existing workbooks receive an additive column migration before the technical `apagado` and `sync_atualizado_em` columns. CI checks that generator and synchronizer use the same schema.
- Legacy `Registos` history is imported into the corresponding entity worksheets when an owner/editor synchronizes. The legacy tab is retained; it is not the active data store.
- Record timestamps are used for conflict resolution. Device clocks should be accurate.
- Export a JSON backup before migration and test with sample data before relying on the workbook operationally.
- Backup restore validates IDs and student/event references before replacing local operational tables in one IndexedDB transaction. Device-local Google connection and backup preferences are preserved; an automatic pre-restore snapshot is created by the UI.
- The dojo owner and collaborators granted edit access can write operational data to the shared workbook. Collaborators with read-only access can consult and download cloud changes but cannot upload local business-data changes. The owner alone manages collaborator permissions.

## Validation status

Automated CI currently checks JavaScript syntax. That is not equivalent to behavioral tests or a live Google integration test. Before production use, test workbook creation, migration, create/update/delete, offline recovery, and owner/editor/reader access with separate Google accounts and non-production sample data.

## Development

- `src/app/` — application shell and navigation
- `src/data/` — IndexedDB repository and pending sync queue
- `src/domain/` — dojo rules and calculations
- `src/integrations/google/` — Google OAuth, Drive setup and synchronization
- `src/styles/` — responsive UI

## Isolated demo environment

Open the application with `?demo=1` to use a separate IndexedDB database named `seichin-dojo-demo`. The normal production database is not read or modified. In Gestão, use **Carregar dataset de demonstração** to load `tests/fixtures/seichin-dojo-demo.json` (20 fictitious students, 120 attendance records, 5 events, 12 graduations, 40 debts, 14 payments and 8 schedules). If connecting Google Sheets, associate only a dedicated test workbook; the demo database can synchronize just like the normal app, so never link it to the production workbook.

See [the end-to-end test plan](./docs/TEST_PLAN.md) for the manual validation sequence. See [the v16 prototype parity audit](./docs/PROTOTYPE_PARITY_AUDIT.md) for the feature-by-feature comparison and the two model decisions still open. CI validates fixture shape and referential integrity; this does not replace live Google account and multi-device testing.
