# e-Likas Testing & Verification Documentation

## Automated Test Suites

### 1. Client Routing, Provenance, Storage & Validation Suite (`npm test` -> `scripts/runAllTests.mts`)
Covers all 10 regression categories:
1. **3-node midpoint fork & zero preference override**: critical flood across midpoint of shorter branch (both endpoints outside hazard circle) forces safer longer branch even when closer center is `preferredCenterId`.
2. **Unified clock & expired hazard filtering**: expired hazard (past ISO `expiresAt`) is ignored identically by both `calculateDeterministicEvacuationRoute` and `evaluateRouteAgainstUpdates`.
3. **Removed active edge detection**: removing a segment of an active route flags missing coverage as uncertain (not confirmed closure) and calculates a valid alternative.
4. **Connector validation on both ends**: center moved to `(0, 1)` with stale `nearestNodeId` is excluded (`no_usable_center`); start 7.8 km off graph returns `outside_coverage` with zero unmapped straight-line connectors.
5. **Invalid graph & empty segment honesty**: empty nodes, empty road segments (`segments: []`), non-finite coordinates, and all roads blocked return explicit structured states (`invalid_graph` explains missing road data without claiming all roads are blocked).
6. **Explicit `expiresAt` AND >24h staleness on roads and centers**: roads or centers fetched 5 minutes ago with `expiresAt` 10 minutes ago are classified as `riskLevel: 'unconfirmed'` (never `'low'`).
7. **Evergreen demonstration dataset & unknown capacity (`null`) vs full (`0`)**: demo fixtures remain non-expired in future years, `capacity: null` renders `"Capacity information unavailable"`, and `available === 0` is excluded as full.
8. **Provider snapshot validation (`validateBackendSnapshot`)**: drops malformed/NaN coordinates and ensures a roads-only snapshot never sets `liveFeedReachable: true`.
9. **HTTPS token transport guard & verified public directory audit**: verifies non-localhost plain `http://` is blocked for Bearer tokens and exactly 5 verified sourced directory entries exist.
10. **Offline queue deduplication & whitelist check**: coalesces duplicate `idempotencyKey` entries and rejects disallowed legacy operation types.

### 2. Authoritative Backend Security, Push, CAP Importer & PostgreSQL SQL Suite (`cd backend && npm test` -> `backend/tests/backend.test.mts`)
Runs the compiled JavaScript build (`backend/dist/`) over loopback HTTP against `InMemoryCivilianStore` (and identically against real PostgreSQL via `PostgresCivilianStore` when `TEST_DATABASE_URL` is set):
1. Unauthenticated private endpoints return `401`.
2. Civilian-only profile writes succeed and reject role injection (`400`).
3. Contact ownership (`403` when User B attempts to overwrite User A's contact ID), sender spoofing/self-accept rejection, and **unverified email (`emailVerified: false`) blocked from viewing or accepting email-matched invitations (`403`)**.
4. Email-verified recipient accepts invitation and reads live share; uninvited third party denied.
5. Share revocation immediately removes recipient access and blocks coordinate replay (`409`); expiry immediately ends access.
6. **Expo push token validation & per-ticket parsing**: rejects raw native FCM/APNs tokens (`400`), supports multiple Expo tokens per platform, parses `ok` vs `DeviceNotRegistered` tickets, prunes `DeviceNotRegistered` tokens automatically, reports `deliveryConfirmed: false`, and deduplicates check-in retries via `X-Idempotency-Key`.
7. **Location-relevant safety alert push dispatch & logout cleanup**: respects category preferences, keeps critical/evacuation orders locked ON, filters by municipality/radius, and removes tokens via `DELETE /api/me/push-tokens`.
8. **Contact deletion cascade**: deleting the last shared contact immediately revokes the active share session and clears stored coordinates.
9. **Roads-only snapshot honesty**: `GET /api/disasters/snapshot` with only road segments returns `liveFeedReachable: false`.
10. **Validated PAGASA CAP 1.2 XML importer**: parses valid CAP XML with `<circle>` hazards, skips expired and `Test`-status alerts, rejects malformed HTML/XML, deduplicates re-polls so alerts push only once, and reports `verified_live` only on validated feeds.

## Manual Device / Credential Verification Checklist (Requires Real Credentials or Physical Hardware)
1. **Real Firebase Auth & Admin SDK**: configure `.env` (`EXPO_PUBLIC_FIREBASE_*`) and `backend/.env` (`GOOGLE_APPLICATION_CREDENTIALS`, `FIREBASE_PROJECT_ID`); verify registration, email verification link, sign-in, session restore across cold restart, and sign-out.
2. **Physical Android / iOS Device (Expo Go or EAS Development Build)**:
   - Deny GPS permission -> confirm zero fabricated coordinates; grant GPS -> confirm foreground GPS watch updates and cleanup on Stop/Logout.
   - Toggle Airplane Mode -> confirm zero-CDN offline vector map renders, cached advisories preserve timestamps, and offline check-ins queue & sync on reconnect.
   - Test native `tel:` dialer on verified hotlines (do NOT place real emergency calls during testing!) and native SMS composer open/cancel state reporting.
   - Test `expo-secure-store` persistence across app restart and account switching.
   - Configure `EXPO_PUBLIC_EAS_PROJECT_ID` and `EXPO_PUSH_ENDPOINT=https://exp.host/--/api/v2/push/send` to verify live Expo Push delivery and receipt checks on physical hardware.
3. **Live PAGASA CAP Feed**: verify live network reachability and XML schema of `https://publicalert.pagasa.dost.gov.ph/feeds/` before setting `ENABLE_LIVE_PAGASA_CAP_POLL=true`.
