# e-Likas Database Schema, Migration & Access Control

## PostgreSQL Authoritative Schema

Migration file: `backend/db/migrations/001_initial_civilian_schema.sql`

### Applying the Migration
```bash
psql "$DATABASE_URL" -f backend/db/migrations/001_initial_civilian_schema.sql
```

### Civilian-Only Tables & Constraints
1. **`civilian_profiles`**: Owner-scoped personal details and accessibility preferences (defaults municipality/barangay to `''` rather than assuming a default barangay). No `role` or admin columns exist.
2. **`notification_preferences`**: Per-civilian monitoring radius and category preferences with SQL `CHECK (critical_safety_alerts_locked = TRUE)`.
3. **`push_tokens`**: Unique `(owner_uid, token)` mapping with deterministic SHA-256 row IDs (`pt_<hash>`) so a user can register multiple Expo push tokens on the same platform without primary-key collision. Stale tokens (`DeviceNotRegistered`) and signed-out device tokens are automatically deleted.
4. **`emergency_contacts` & `contact_id_owners`**: Personal contacts with `CHECK (invite_status <> 'accepted' OR linked_user_uid IS NOT NULL)`. `contact_id_owners` permanently binds each contact ID to its originating `owner_uid` so contact IDs can never be hijacked or reused across owners (even after deletion), and only an independently authenticated, **email-verified** recipient can transition an email-matched contact to `accepted`.
5. **`location_share_sessions` & `location_share_recipients`**: Consent-based timed shares using fresh `crypto.randomUUID()` primary keys (`share_<uuid>`) so consecutive sessions at identical timestamps never collide and revoked share IDs stay permanently revoked, with `CHECK (revoked_at IS NULL OR active = FALSE)` and `CHECK (expires_at <= consent_confirmed_at + INTERVAL '48 hours')`. Revocation (or deleting the last shared contact) immediately sets `active = FALSE`, sets `revoked_at`, and clears `last_lat`/`last_lng` to `NULL`.
6. **`personal_check_ins`**: Owner-only evacuation history with `UNIQUE (owner_uid, idempotency_key)` (inserted atomically via `ON CONFLICT (owner_uid, idempotency_key) DO NOTHING`) and `CHECK (include_location_consent = TRUE OR (lat IS NULL AND lng IS NULL))`.
7. **Read-Only Public Disaster Tables (`hazard_zones`, `civilian_alerts`, `evacuation_centers`, `road_segments`)**:
   - Store full provenance (`data_origin`, `source_name`, `source_url`, `advisory_ref`, `issued_at`, `fetched_at`, `expires_at`, `verification_status`).
   - `evacuation_centers.capacity` and `current_occupancy` are explicitly nullable (`NULL` = `"Capacity information unavailable"`, never coerced to `0`).
   - `civilian_alerts` deduplicates official CAP imports via `UNIQUE (source_alert_id)` and detects brand-new inserts via PostgreSQL `(xmax = 0) AS inserted` so re-polling never sends duplicate push notifications.

---

## Single Authoritative Backend & Locked Firestore Rules

- PostgreSQL via `backend/` is the **sole authoritative data store** for the application. All obsolete client Firestore imports and writes were removed from `src/services/firebaseConfig.ts`.
- `firebase/firestore.rules` is locked to strict deny-all (`allow read, write: if false;` on `/{document=**}`) so any legacy Firestore database on the same Firebase project cannot be read or written by clients.
