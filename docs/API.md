# e-Likas Backend API & Agency Integration Documentation

## Transport & Authentication Rules

- **Authoritative Data Backend:** Node.js + Express + TypeScript (`backend/src/app.ts`) backed by PostgreSQL (`backend/db/migrations/001_initial_civilian_schema.sql`).
- **Identity Verification:** Official **Firebase Admin SDK** (`getAuth().verifyIdToken(token, true)`) using `GOOGLE_APPLICATION_CREDENTIALS` and `FIREBASE_PROJECT_ID` (aligned with `backend/.env.example`). Fails closed (`401`) if unconfigured or revoked.
- **HTTPS Guard (`src/services/snapshotValidation.ts` / `backendApiService.ts`):** The client refuses to send account Bearer tokens over unencrypted `http://` URLs except loopback dev hosts (`localhost`, `127.0.0.1`, `[::1]`, `10.0.2.2`).
- **Single User Type:** Civilian only. Any `role`, `admin`, or `isAdmin` field submitted on `PUT /api/me/profile` is rejected with `400 Bad Request`.

---

## Public Endpoints (Guest & Unauthenticated Safe Access)

### `GET /api/health`
Returns service health, `scope: "civilian-only"`, and current `pagasaCapFeed` status (`verified_live` | `unreachable` | `disabled`).

### `GET /api/disasters/snapshot`
Returns non-expired `hazards`, `alerts`, `centers`, and `roads` with full provenance (`dataOrigin`, `sourceName`, `sourceUrl`, `advisoryRef`, `issuedAt`, `fetchedAt`, `expiresAt`, `verificationStatus`).
- **Roads-only / empty hazard honesty:** `liveFeedReachable` is `true` ONLY when `pagasaCap === 'verified_live'` or non-expired hazards/alerts exist. A snapshot containing only static roads or shelters returns `liveFeedReachable: false`.
- Never fabricates live hazards, road closures, or shelter capacities.
- Unknown shelter capacities are returned as `capacity: null`, `currentOccupancy: null` so the client renders `"Capacity information unavailable"`.

### `POST /api/ai/interpret`
Optional server-side hazard interpretation.
- Reads `GEMINI_API_KEY` exclusively from server environment variables (never exposed to the client).
- When `GEMINI_API_KEY` is absent or unreachable, returns `mode: "deterministic_fallback"` with an explicit safety disclaimer.

---

## Owner-Only Authenticated Endpoints (`Authorization: Bearer <token>`)

### `GET /api/me/account-state`
Returns the caller's own profile, personal emergency contacts, incoming family invitations, active share session, active shares shared with the caller, personal check-in history, notification preferences, and `emailVerified` status.

### `PUT /api/me/profile`
Upserts the authenticated civilian's personal profile and accessibility preferences. Rejects role fields (`400`).

### `GET /api/me/contacts` | `POST /api/me/contacts` | `DELETE /api/me/contacts/:id`
Manages the caller's personal emergency contacts.
- **Ownership enforcement:** Attempting to upsert a contact ID owned by another user returns `403 Forbidden`.
- **Anti-spoofing rule:** `POST /api/me/contacts` ignores any client-supplied `inviteStatus: "accepted"` or `linkedUserUid`. New app-user invites always start as `pending` with `linkedUserUid: null`.
- **Cascading revocation:** Deleting a contact removes them from `location_share_recipients` and immediately revokes any active `location_share_sessions` owned by the user that have zero remaining recipients (clearing `last_lat`/`last_lng`).

### `GET /api/me/invitations` | `POST /api/me/invitations/:contactId/respond`
Recipient-side invitation management.
- **Verified recipient identity required:** Email-matched invitations are ONLY visible and actionable when the authenticated recipient's Firebase ID token has `email_verified === true` (unverified recipients receive `403 Email verification required`). The client provides **Send Verification Email** and **Refresh Verification Status** actions in Profile and Family screens.
- Only the independently authenticated recipient (`uid !== ownerUid`) may submit `{ "decision": "accepted" | "declined" }`.
- Upon `accepted`, the server binds `linked_user_uid = recipient.uid`.

### `POST /api/me/location-shares` | `PATCH /api/me/location-shares/:id/location` | `POST /api/me/location-shares/:id/revoke`
Consent-based temporary live GPS sharing.
- Requires `consentConfirmed: true`, `durationHours` (`1..24`), real `initialPoint`, and `selectedRecipientIds`.
- Server queries `emergency_contacts` to confirm EVERY requested recipient has `is_app_user = true` AND `invite_status = 'accepted'` AND `linked_user_uid IS NOT NULL`. Rejects pending or SMS-only contacts with `403 Forbidden`.
- Revocation immediately sets `active = false`, sets `revoked_at`, and clears `last_lat`/`last_lng` to `NULL`. Subsequent `PATCH /:id/location` returns `409 Conflict` so revoked sessions cannot replay old coordinates.

### `GET /api/shared-with-me`
Returns ONLY active, non-revoked, non-expired share sessions where the authenticated caller has an active accepted invitation.

### `GET /api/me/check-ins` | `POST /api/me/check-ins` | `PATCH /api/me/check-ins/:id`
Owner-only personal post-disaster safety check-ins.
- Supports `X-Idempotency-Key` header with atomic PostgreSQL `ON CONFLICT (owner_uid, idempotency_key) DO NOTHING` deduplication.
- **GPS Consent Invariant:** When `includeLocationConsent` is `false`, the server forces `location = null` even if coordinates were included in the payload.
- Submits push notifications via the Expo Push Service (`backend/src/pushService.ts`) ONLY to accepted contacts with valid Expo push tokens, and returns `pushSubmission: { submittedTicketCount, failedTicketCount, ticketIds, deliveryConfirmed: false }` — explicitly distinguishing Expo ticket submission from confirmed device receipt.

### `PUT /api/me/notification-preferences` | `POST /api/me/push-tokens` | `DELETE /api/me/push-tokens`
- Updates civilian alert preferences (enforcing `criticalSafetyAlertsLocked = true`).
- `POST /api/me/push-tokens` validates Expo Push Token format (`ExponentPushToken[...]` or `ExpoPushToken[...]`), rejecting incompatible raw native APNs/FCM tokens with `400 Bad Request`.
- `DELETE /api/me/push-tokens` unregisters the device's Expo push token on sign-out.
- Outbound Expo push calls parse per-ticket status and automatically prune tokens returning `DeviceNotRegistered`.

---

## Official Agency Integration & Location-Relevant Safety Alert Push

- **Validated PAGASA CAP 1.2 Importer (`backend/src/agencyFeedImporter.ts`):**
  - Identified in the [WMO Alerting Authority Register (#127)](https://alertingauthority.wmo.int/authorities.php?recId=127) at `https://publicalert.pagasa.dost.gov.ph/feeds/`.
  - **Disabled by default** (`ENABLE_LIVE_PAGASA_CAP_POLL=false`) so no inert background polling runs until reachability is verified in deployment.
  - When enabled (`ENABLE_LIVE_PAGASA_CAP_POLL=true`), fetches `PAGASA_CAP_FEED_URL`, parses and validates CAP 1.2 XML (`<status>Actual</status>` only, rejects expired & malformed entries, extracts `<circle>` hazard geometry), upserts newly discovered alerts into PostgreSQL (`(xmax = 0) AS inserted`), and dispatches location-relevant Expo safety alert pushes honoring user category preferences while keeping critical/evacuation orders locked ON.
- **Fallback Links:** When live feeds are disabled or unreachable, the app surfaces direct official links to [PAGASA Products & Services](https://pagasa.dost.gov.ph/products-and-services) and [PHIVOLCS Earthquake Bulletins](https://earthquake.phivolcs.dost.gov.ph/) without setting the live indicator active.
