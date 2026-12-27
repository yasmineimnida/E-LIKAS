# e-Likas — Civilian-Only Disaster Evacuation & Safety Application

**Scope:** Exclusively for civilians and families. There is **one user type (Civilian)** — zero admin portals, zero responder accounts, zero rescue dispatch modules, and zero user role fields.

**Pilot Area:** Camarines Norte, Philippines (with clear separation between Live Backend Mode and Isolated Demonstration Mode).

> **Safety Disclaimer:** e-Likas supplements — and does not replace — official PAGASA, PHIVOLCS, NDRRMC, and local government emergency advisories and evacuation instructions.

---

## Single Authoritative Architecture

| Responsibility | Authoritative Service | Notes |
| --- | --- | --- |
| **Civilian Identity** | Firebase Authentication (`src/services/firebaseConfig.ts`) | Real Email/Password sign-in, account creation, email verification (`sendEmailVerification` + status refresh), session restoration, sign-out. Guest mode works offline without signing in or GPS. Passwords are never stored. |
| **Application Data, Privacy, Sharing & Check-Ins** | Node.js + Express + PostgreSQL Backend (`backend/`) | Single authoritative data backend verified with Firebase Admin SDK (`verifyIdToken`), serving public disaster snapshots, owner profiles, email-verified recipient contact invitations, consent-based location shares, check-in history, Expo push notifications, validated PAGASA CAP 1.2 feed import, and optional AI interpretation. |
| **Evacuation Routing** | On-Device Deterministic Graph Router (`src/engine/aiRoutingEngine.ts`) | Works online and offline over the local Camarines Norte topology. Strictly separates deterministic routing from optional server-side AI interpretation. Explicit expiry & staleness checks prevent expired/stale roads or centers from reporting low risk. |
| **Unused Firestore Rules** | `firebase/firestore.rules` | Locked strict deny-all (`allow read, write: if false;`) with zero client Firestore imports or writes so PostgreSQL remains the sole authoritative data store. |
| **Offline Personal Storage** | `src/services/offlineCacheService.ts` | Native iOS/Android: OS Keychain/Keystore via `expo-secure-store` with per-key serialized writes and zero plaintext downgrade. Web: sensitive personal data kept in memory only; non-sensitive public advisories cached locally. |
| **Maps** | OpenStreetMap + Leaflet (`ELikasMap.web.tsx`, `ELikasMap.native.tsx`) | Online view honors the [OSM Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/) and escapes all dynamic markup. Offline view uses local vector geometry with **zero remote scripts or tile fetches** on both web and native. |

---

## All 20 Connected Civilian Screens (Expo Router in `src/app/`)

1. **Splash Screen** (`src/app/index.tsx`)
2. **Onboarding Screen** (`src/app/onboarding.tsx`)
3. **Login Screen** (`src/app/login.tsx`)
4. **Civilian Registration Screen** (`src/app/register.tsx`)
5. **Civilian Dashboard** (`src/app/(tabs)/index.tsx`)
6. **Interactive AI Geo-Mapping Screen** (`src/app/(tabs)/map.tsx`)
7. **Hazard Alerts Screen** (`src/app/(tabs)/alerts.tsx`)
8. **Evacuation Center Locator** (`src/app/(tabs)/shelters.tsx`)
9. **Evacuation Center Details** (`src/app/center/[id].tsx`)
10. **Evacuation Navigation Screen** (`src/app/navigation.tsx`)
11. **Route Recalculation Alert** (`src/app/route-alert.tsx`)
12. **Emergency Contact Directory** (`src/app/hotlines.tsx`)
13. **Family and Location Sharing Screen** (`src/app/(tabs)/family.tsx`)
14. **Civilian Safety Profile** (`src/app/profile.tsx`)
15. **Accessibility Settings** (`src/app/accessibility.tsx`)
16. **Offline Mode Screen / Indicator** (`src/app/offline.tsx`)
17. **Mark as Safe Screen** (`src/app/mark-safe.tsx`)
18. **Personal Evacuation History** (`src/app/history.tsx`)
19. **Notification Settings** (`src/app/notification-settings.tsx`)
20. **General Settings** (`src/app/settings.tsx`)

---

## Verified Public Emergency Directory Sources

Only verified public listings with source URLs, review dates, and explicit limits are bundled in `src/data/camarinesNorteReference.ts` (a published number is not proof of immediate availability):
- **Unified 911** (`911`) — [DILG](https://www.dilg.gov.ph/article/one-number-for-all-emergencies-unified-911-to-launch-nationwide-16890)
- **NDRRMC Disaster Info** (`(02) 8911-1406`) — [eGov eHotlines](https://ehotlines.e.gov.ph/)
- **Daet Fire Station** (`0920-574-7702`) — [BFP Region V (2025, p. 26)](https://region5.bfp.gov.ph/wp-content/uploads/2025/01/6th-Edition-PBDs_DOG-FOOD-2025.pdf#page=26)
- **Camarines Norte Provincial Hospital** (`09480212783`) — [PhilHealth Accredited Hospitals Directory (2026-02-28, p. 42)](https://www.philhealth.gov.ph/partners/providers/facilities/accredited/HOSP_022826.pdf#page=42)
- **Daet Doctors Hospital** (`(054) 875-5592`) — [PhilHealth Accredited Hospitals Directory (2026-02-28, p. 42)](https://www.philhealth.gov.ph/partners/providers/facilities/accredited/HOSP_022826.pdf#page=42)

---

## Installation & Local Setup

### 1. Mobile / Web Client (Expo SDK 58)
```bash
npm install
cp .env.example .env
npm run web      # Web preview
npm start        # Expo Go (Android / iOS)
```

### 2. Authoritative Backend API (Express + PostgreSQL)
```bash
cd backend
npm install
cp .env.example .env
# Apply PostgreSQL migration:
psql "$DATABASE_URL" -f db/migrations/001_initial_civilian_schema.sql
npm run build
npm start
```

### 3. Validation, Lint, Typecheck & Automated Tests
```bash
npm run typecheck
npm run lint
npm test
cd backend && npm run typecheck && npm test
```

---

## Documentation Index

- **Backend API & Agency Integration:** [docs/API.md](./docs/API.md)
- **Database Schema, Migrations & Owner-Only Security:** [docs/DATABASE.md](./docs/DATABASE.md)
- **Functional & Regression Testing:** [docs/TESTING.md](./docs/TESTING.md)
- **Deployment & Known Limitations:** [docs/DEPLOYMENT_AND_LIMITATIONS.md](./docs/DEPLOYMENT_AND_LIMITATIONS.md)
