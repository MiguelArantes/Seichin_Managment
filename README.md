# Seichin Dojo

Progressive Web App for managing dojo operations.

## Data architecture

- Google Drive / Google Sheets is the central and permanent data store.
- Each device keeps a local IndexedDB copy so the app remains usable offline.
- Changes made offline are kept in a durable local queue.
- When connectivity and Google authorization are available, the app appends pending changes to a shared change log and downloads changes from other devices.
- The `Registos` sheet is an append-only change log. Devices do not clear and rewrite the shared history, avoiding the lost-update race caused by simultaneous full-sheet rewrites.
- The local queue removes only the exact changes successfully sent. Edits made while a sync is running remain queued.
- The app opens without signing in. Google authorization is requested only when the user chooses to connect synchronization.

## Implemented application areas

- Student records with contacts, modalities, status and individual fees.
- Attendance records by date, modality and age group.
- Monthly and annual debt generation with catch-up and duplicate protection.
- Payment registration, partial payments and positive credit balances.
- Events, registrations and separate attendance state.
- Technical graduation history and alerts after more than nine months.
- Weekly class schedule records by day, time, modality and age group.
- Upcoming birthday overview.
- Local IndexedDB persistence and JSON backup/restore.
- PWA manifest and service-worker app-shell caching.

## Google connection

The owner creates one `Seichin Dojo` folder and one `Seichin Dojo - Dados` spreadsheet. Collaborators must select that existing spreadsheet through Google Picker; the app must never silently create a separate workbook for a collaborator. Access invitations and role management are applied to the shared spreadsheet itself. The app uses `drive.file` and Sheets scopes.

Google connection requires a Web OAuth Client ID, a Google Picker API key, the numeric Google Cloud project number (Picker App ID), and the relevant APIs enabled in the same Google Cloud project. The OAuth origin must include `https://miguelarantes.github.io`. These are application-owner deployment credentials, not per-user settings. They are currently placeholders in `src/integrations/google/client.js`; until replaced with real project credentials, Google sign-in and Picker cannot work in production. The app can still open and work offline.

## Operational notes

- The change log in the `Registos` sheet is append-only. It retains historical events to support synchronization across devices.
- Conflict resolution currently uses record timestamps, with event IDs as a deterministic tie-breaker. Devices should keep their clocks accurate.
- Export JSON backups regularly until multi-device synchronization has been tested with real data.
- Before production use, configure `GOOGLE_CLIENT_ID`, `GOOGLE_API_KEY`, and `GOOGLE_APP_ID` in `src/integrations/google/client.js`, enable Google Drive API, Google Sheets API, and Google Picker API, and test with separate owner, editor, and reader accounts.
- A collaborator signs in, chooses the shared dojo spreadsheet in the Picker, and thereafter syncs against that same workbook. A reader downloads cloud changes but never uploads local pending changes.
- This is not yet a production-validated system for student personal data. Test with sample records before relying on it operationally.

## Development

- `src/app/` — application shell and navigation
- `src/data/` — IndexedDB repository and pending sync queue
- `src/domain/` — dojo rules and calculations
- `src/integrations/google/` — Google OAuth, Drive setup and synchronization
- `src/styles/` — responsive UI
