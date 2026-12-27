# e-Likas Deployment Guide & Known Limitations

## Deployment Instructions

### 1. PostgreSQL Database & Authoritative Backend
1. Provision a managed PostgreSQL 16+ database with TLS enabled.
2. Apply migration:
   ```bash
   psql "$DATABASE_URL" -f backend/db/migrations/001_initial_civilian_schema.sql
   ```
3. Configure server-side environment variables in your host or local `backend/.env` (git-ignored; see `backend/.env.example`):
   - `DATABASE_URL` (PostgreSQL TLS connection string)
   - `FIREBASE_PROJECT_ID` and `GOOGLE_APPLICATION_CREDENTIALS` (path to Firebase Admin SDK service-account JSON for `verifyIdToken(token, true)`)
   - `CORS_ORIGIN` (allowed web origin)
   - Optional push: `EXPO_PUSH_ENDPOINT=https://exp.host/--/api/v2/push/send` and optional `EXPO_ACCESS_TOKEN`
   - Optional official feed import: `ENABLE_LIVE_PAGASA_CAP_POLL=true` and `PAGASA_CAP_FEED_URL=https://publicalert.pagasa.dost.gov.ph/feeds/` (only after verifying live reachability)
   - Optional AI interpretation: `GEMINI_API_KEY` (strictly server-side) and `GEMINI_MODEL`
4. Build and start the backend behind HTTPS (TLS termination required so the mobile client permits Bearer token transmission):
   ```bash
   cd backend
   npm ci
   npm run build
   npm start
   ```

### 2. Firebase Authentication & Locked Firestore Rules
1. Create or select a Firebase project and enable **Email/Password** sign-in in Firebase Auth (with Email Verification templates enabled so recipients can verify their email before accepting family location invitations).
2. Retrieve the Web App config (`npx -y firebase-tools@latest apps:sdkconfig WEB <APP_ID>`) and populate `.env` (`EXPO_PUBLIC_FIREBASE_*`, `EXPO_PUBLIC_API_BASE_URL=https://your-backend.example.com`, and optional `EXPO_PUBLIC_EAS_PROJECT_ID`).
3. Deploy the locked deny-all Firestore rules so any Firestore instance on the Firebase project remains strictly closed while PostgreSQL serves as the sole authoritative backend:
   ```bash
   npx -y firebase-tools@latest deploy --only firestore:rules,firestore:indexes
   ```

### 3. Mobile Builds with EAS (`eas-cli`)
Per `AGENTS.md`, build native Android/iOS binaries in the cloud via EAS:
```bash
npx eas-cli@latest build --profile development --platform android
npx eas-cli@latest build --profile production --platform all
```

---

## Known Limitations & Unsupported Features

1. **Official Agency Feeds Require Live Network Verification:**
   - `backend/src/agencyFeedImporter.ts` implements a validated CAP 1.2 XML parser and optional poller targeting the WMO-registered PAGASA CAP feed (`https://publicalert.pagasa.dost.gov.ph/feeds/`), disabled by default (`ENABLE_LIVE_PAGASA_CAP_POLL=false`). Live reachability and upstream CAP format changes must be verified in deployment; PHIVOLCS and NDRRMC currently serve as verified official reference links without setting the live indicator active.
2. **Expo Push Submission vs Delivery Receipts:**
   - Calling the Expo Push API returns per-message tickets confirming Expo accepted the push payload (`deliveryConfirmed: false`) and immediately prunes `DeviceNotRegistered` tokens. Confirming downstream APNs/FCM delivery requires polling Expo's push receipts endpoint asynchronously or verifying on physical devices.
3. **Offline Map Tiles & OSM Policy:**
   - Live OpenStreetMap tile rendering follows the [OSM Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/) and does not bulk-scrape OSM raster tiles. Offline mode uses the locally embedded Camarines Norte road topology vector renderer with zero remote scripts; expanding to other provinces requires adding locally licensed vector data (e.g., Geofabrik/Protomaps PMTiles).
4. **Web Browser Sensitive Storage Limit:**
   - Because web browsers lack hardware Keychain/Keystore encryption, sensitive personal data (profile, contacts, exact GPS, active route, check-ins, queued writes) is kept **in memory only** on Web and clears on page reload. Full encrypted persistence across restarts requires native Android/iOS via `expo-secure-store`.
5. **Offline Location-Sharing Revocation:**
   - Stopping a live share while offline immediately stops local GPS tracking and queues revocation, but backend access for previously synced coordinates cannot be revoked until connectivity returns.
6. **SMS Carrier Delivery Cannot Be Confirmed:**
   - Mobile OS sandboxes (`expo-sms`) only report whether the SMS composer opened or was cancelled — never whether the cellular carrier delivered the SMS. SMS composition is unavailable in desktop web browsers.
7. **Public Directory Coverage & Verification:**
   - Bundled hotlines include only the 5 verified sourced listings with official URLs and review dates. Municipal/barangay hotlines change frequently and must be re-verified with Camarines Norte offices before public release.
8. **Civilian-Only Scope (Intentionally Unsupported):**
   - No Admin dashboard, no LGU/Barangay Responder accounts, no Rescue Personnel dispatch, and no multi-resident surveillance exist anywhere in the client, backend, or database schema.
