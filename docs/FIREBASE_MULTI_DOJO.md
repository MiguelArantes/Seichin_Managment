# Firebase multi-dojo architecture

## Tenant isolation
All business records live below `dojos/{dojoId}/{collection}/{recordId}`. A user's visible dojos are discovered through `users/{uid}/memberships/{dojoId}`. Membership roles are `owner`, `admin`, `editor`, and `reader`.

The Firestore rules check membership on the server for every read and write. A client-supplied dojo ID is never sufficient to grant access. A user can belong to several dojos; their records remain in separate tenant paths.

## Firebase setup already completed
- Firebase project: `seichin-dojo-3a1ae`
- Cloud Firestore database: default database, Europe region selected during setup.
- Google Authentication provider enabled.
- Add the rules in `firestore.rules` to Firebase Console > Firestore Database > Regras and publish them.

## Important deployment steps
1. Enable Google as an Authentication provider in Firebase Authentication.
2. Ensure `miguelarantes.github.io` is listed under Authentication > Settings > Authorized domains.
3. Deploy `firestore.rules` to the default Firestore database.
4. Configure Firebase App Check before public production use.
5. Provision collaborator memberships only through a trusted Cloud Function or Admin SDK service. Never allow a browser client to grant itself editor access.
6. Test with two distinct Google accounts and two dojo tenants before importing real student data.

## Current implementation boundary
`src/integrations/firebase/client.js` initializes the Firebase Web SDK and persistent local Firestore cache. `tenants.js` supplies tenant-scoped data operations and dojo creation. The existing app screens and IndexedDB repository have not yet been migrated to this service. Do not treat this branch as production-ready until that UI migration, invitation flow, migration tooling, and cross-account tests are complete.
