# Firebase multi-dojo

## Data model
Business records are tenant-scoped below `dojos/{dojoId}/{collection}/{recordId}`:
`students`, `attendance`, `events`, `registrations`, `debts`, `payments`, `schedules`, `graduations`, and `settings`.

Memberships are stored in `dojos/{dojoId}/members/{uid}` and indexed for each user at `users/{uid}/memberships/{dojoId}`. Roles are `owner`, `admin`, `editor`, and `reader`. Firestore Rules enforce tenant membership and role; hiding controls in the UI is not the security boundary.

Firestore does not require empty collections to be pre-created. Each collection appears automatically when its first document is written.

## Client implementation
- Firebase Authentication uses Google sign-in.
- The first signed-in user can create a dojo with its name. The owner membership and user membership are written atomically.
- The app loads the selected dojo into a dojo-specific IndexedDB cache. Offline writes are queued per dojo and retried when connectivity returns.
- Existing unscoped IndexedDB records are preserved. When creating the first dojo on a device, the app offers to copy those legacy records into the new dojo; it does not silently move or delete the originals.
- The owner can add existing Firebase users by email as reader, editor, or admin. A collaborator must sign in to this Firebase project at least once before being added.
- The old Google Sheets integration files remain in the repository for historical/reference purposes, but the application shell no longer uses them as its live data backend.

## Firebase project setup and deployment
Project: `seichin-dojo-3a1ae`. The client config is in `src/integrations/firebase/client.js`.

Before the app can be used against the live project:
1. In Firebase Console, confirm Cloud Firestore is initialized in the default database.
2. In Authentication, enable Google sign-in.
3. Add `miguelarantes.github.io` to Authentication > Settings > Authorized domains.
4. Install Firebase CLI and authenticate with an account that has access to this project.
5. From the repository root, install Functions dependencies and deploy:
   ```sh
   cd functions && npm install && cd ..
   firebase deploy --project seichin-dojo-3a1ae --only firestore:rules,functions
   ```
   Cloud Functions deployment may require the Firebase project to be on the Blaze billing plan.
6. Configure Firebase App Check before broad public production use.
7. Test with at least two Google accounts and two separate dojos, including reader/editor access, before importing live student and finance data.

## Important operational limits
- A source-code merge does not publish Firestore Rules or Cloud Functions. Those deploy steps require authorized access to the Firebase project.
- Cloud Function membership management uses the `europe-west1` region.
- The app has not yet been validated against the live Firebase project or the Emulator Suite in this repository workflow.
- Legacy Google Sheets data is not automatically imported. The UI offers to migrate the device's existing IndexedDB records when a new dojo is created. Export a backup first and verify the imported counts.
