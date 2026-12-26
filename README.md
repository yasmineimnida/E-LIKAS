# e-Likas: AI-Assisted Geo-Mapping Evacuation & LGU Command System

**Pilot Area:** Province of Camarines Norte, Bicol Region, Philippines (Daet, Bagasbas, Lag-on, Magang, Gahonon, Calasgasan, Alawihao, Pamorangon, Borabod, Mercedes, Basud, Talisay, Vinzons, Labo)

**Platform Stack:** Expo (React Native — Android, iOS & Web) • TypeScript • OpenStreetMap + Leaflet GIS • Firebase (Auth, Firestore, Cloud Messaging) with Automatic Local/Offline Demo Fallback

---

## Implemented Features (All 10 Core Modules)

1. **AI Geo-Mapping Engine (`src/engine/aiRoutingEngine.ts`)**
   - Real-time GPS tracking (`expo-location`) + Camarines Norte barangay simulation presets.
   - Multi-factor hazard-aware & terrain-aware Dijkstra pathfinding over a 20-node / 27-segment Camarines Norte road graph.
   - Evaluates active confirmed hazards (flood, storm surge, fire, heat, earthquake), elevation contours, river bridges, road closures, and vulnerability accessibility — explaining *why* each route and shelter was chosen.
2. **Real-Time Hazard Detection & Agency Feeds (`src/services/hazardFeedService.ts`)**
   - PAGASA, PHIVOLCS, and NDRRMC telemetry verification queue in the LGU Admin portal.
   - Admins review severity and scope before confirming early warnings or escalating to Official Evacuation Orders.
3. **Nearest Safe Zone / Evacuation Center Locator (`src/screens/civilian/CivilianSheltersTab.tsx`)**
   - Live Camarines Norte shelter profiles (Agro-Sports Center, Provincial Capitol Open Grounds, Brgy. Lag-on Elevated Hub, Calasgasan Upland Complex, Basud Gym, Talisay Civic Center, Daet Central Elem. School [FULL], Mercedes Coastal Court [CLOSED]).
   - Filters strictly by operational status (`open`, `full`, `closed`, `damaged`), capacity headroom, disaster certification (e.g., open grounds for earthquakes vs. elevated shelters for floods), and PWD/medical amenities.
4. **Dynamic Route Recalculation (`src/screens/admin/AdminDashboard.tsx`)**
   - When an Admin marks any road segment (`flooded`, `collapsed`, `debris_blocked`), the AI immediately recalculates paths for affected evacuees and pushes a high-priority detour alert.
5. **Offline / Low-Connectivity Mode (`src/services/offlineCacheService.ts`)**
   - Persists the Camarines Norte GIS road graph, shelters, hazard layers, active route, emergency contacts, and hotline directory via `AsyncStorage`.
   - Switches Leaflet seamlessly to an **on-device vector map** with zero network requests and queues offline check-ins/SOS alerts for automatic sync on reconnect.
6. **Hybrid Push Notifications & Geo-Targeted Broadcasts**
   - Automatic alerts triggered immediately when PAGASA/PHIVOLCS thresholds are crossed; manual geo-targeted broadcasts issued by LGU Admins by municipality & barangay.
7. **User Location Sharing with Family & Emergency Contacts**
   - Supports both e-Likas App Users (in-app live map tracking) and Non-App Contacts (periodic SMS GPS links via `expo-sms` + real-time dispatch log). Auto-activates upon Official Evacuation Orders.
8. **Pre-Loaded Offline Emergency Hotline Directory (Camarines Norte)**
   - Locally stored, one-tap dial (`tel:`) directory for PDRRMO Camarines Norte, MDRRMO Daet, CNPH, Daet Doctors, LDHMH, BFP, PNP, Barangay PCPs, and 911 — including emergency VHF radio frequencies.
9. **Vulnerable Population Profiles & Accessible UI Mode**
   - Captures PWD (mobility/visual/hearing), pregnant, elderly, chronic illness, infant care, and rescue transport flags.
   - Prioritizes accessible/medical shelters, surfaces aggregate vulnerability counts on the LGU Admin SAR console, and provides a one-tap High-Contrast / Large-Text mode.
10. **Post-Disaster Check-In & Admin Arrival Confirmation (Phase 3)**
    - Civilians tap **"Mark as Safe"** (or **"SOS / Need Rescue"**); LGU Admins verify arrivals at evacuation centers (**Admin Confirmed Safe**), instantly relaying verified status to linked emergency contacts and dispatching SAR units to unaccounted/SOS residents.

---

## Quick Start

### 1. Run on Web (Desktop LGU Command Dashboard & Mobile Preview)
```bash
npm run web
```

### 2. Run on Android / iOS (Expo Go)
```bash
npm start
```
Scan the QR code using the **Expo Go** app on Android or iOS.

### 3. Run Automated AI Routing Engine Verification
```bash
node scripts/testAiEngine.mts
```

---

## Connecting Live Firebase (Auth + Firestore + FCM)

By default, e-Likas runs in **Demo + Offline Sync Mode** with realistic Camarines Norte data so all features work immediately without API keys.

To connect your own live Firebase project:
1. Copy `.env.example` to `.env` and fill in your Firebase Web App credentials (`EXPO_PUBLIC_FIREBASE_*`).
2. Deploy the included production-hardened security rules (`firebase/firestore.rules`) and composite indexes (`firebase/firestore.indexes.json`):
   ```bash
   npx -y firebase-tools@latest use <YOUR_PROJECT_ID>
   npx -y firebase-tools@latest deploy --only firestore:rules,firestore:indexes,auth
   ```
3. Grant LGU Admin privileges via Firebase Auth Custom Claims (`admin: true`) using the Firebase Admin SDK so civilians cannot self-escalate permissions.

---

## Sustainable Development Goals (SDGs) Addressed
- **SDG 11 (Target 11.5):** Significantly reduce disaster-related casualties and protect vulnerable populations in disaster-prone communities.
- **SDG 13:** Strengthen community resilience and adaptive capacity against climate-intensified typhoons, floods, storm surges, and extreme heat.
- **SDG 9:** Apply AI and open GIS geo-mapping innovation to public safety and emergency response infrastructure.
