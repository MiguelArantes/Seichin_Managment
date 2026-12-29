# Seichin Dojo

Progressive Web App for managing dojo operations.

## Implemented in the current prototype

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

## Important limitations

- Google OAuth requires a valid Web OAuth Client ID and the Google APIs enabled in a Google Cloud project.
- Google Drive workbook creation is implemented as an initial setup step. Full bidirectional synchronization, conflict resolution and reliable retry queue are not yet implemented.
- The current app is a functional prototype, not yet validated for production use with real student personal data.
- The service worker caches the current app shell; offline behavior still needs end-to-end testing on Android/Chrome.
- The repository is source code. GitHub Pages is only the optional HTTPS host for installation and updates; it is not the local data store.

## Local data

Records are stored in IndexedDB on the device. Export JSON backups regularly. Import merges records by stable IDs and should be tested on a copy before restoring important data.

## Development

- `src/app/` — application shell and navigation
- `src/data/` — IndexedDB repository
- `src/domain/` — dojo rules and calculations
- `src/integrations/google/` — Google OAuth and Drive/Sheets setup
- `src/styles/` — responsive UI
