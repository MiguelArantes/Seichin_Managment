# Seichin Dojo

Progressive Web App (PWA) for dojo administration.

## Architecture

- `src/app/` — application bootstrap and navigation
- `src/modules/` — students, attendance, finance, events and dashboard
- `src/services/` — storage, synchronization and domain services
- `src/integrations/google/` — Google OAuth, Drive and Sheets adapters
- `src/styles/` — application styles
- `manifest.webmanifest` and `sw.js` — installability and offline app shell

## Design principles

1. Offline-first: local persistence is the immediate source for edits.
2. Google Sheets synchronization is an adapter, not coupled to UI modules.
3. Stable UUIDs identify records; row numbers are never used as identifiers.
4. Setup is idempotent: detect existing Drive resources, create only missing resources, and persist spreadsheet/sheet IDs.
5. No secrets or OAuth client secrets are committed to this repository.
6. Synchronization must be retryable and conflict-aware; never silently overwrite newer data.

## Planned Google Sheets data model

Separate sheets for: metadata, students, modalities, graduations, class schedules, attendance, events, event registrations, debts, payments, and settings. Relationships use stable IDs.

## Development

This repository is the source code. The installed PWA must cache its complete application shell so its core interface can open without the hosting repository being available. Google Sheets operations require connectivity.
