# e-Likas civilian refactor for Gemini Neon

Implement the full development brief below in this existing workspace. The brief replaces the previous multi-role product scope. Follow AGENTS.md. Keep useful Expo SDK 58, TypeScript, Firebase, Leaflet and Camarines Norte work. Keep changes local. Preserve unrelated edits. Do not commit, publish, deploy, send real alerts or contact anyone. Use isolated test fixtures.

## Implementation order and review criteria

1. Remove the privileged workflow end to end. Trace App.tsx, OnboardingScreen, ELikasContext, models, seed data, web and native map layers, permissions copy, Firestore rules and indexes. Eliminate role switching, all-resident reads, fictitious dispatch, auto-sharing and privileged writes. Keep legitimate public emergency directory entries only when sourced. No user role field is needed.
2. Restore civilian identity and navigation. Replace the hand-switched root with Expo Router in src/app. Connect all 20 experiences listed below. Reuse existing screen components and mobile styling. Make guest access work without credentials or GPS. Connect real Firebase sign-in, account creation, profile updates, session restoration and sign-out. Never store passwords or imply authentication on failure.
3. Separate data sources before enabling routing or alerts. No simulated coordinates on denied permission. Keep sample geography and sample alerts in a clearly labeled, isolated demonstration. Live mode must tolerate empty snapshots, missing data and failures. Preserve origin, issue time, fetch time, verification and expiry across restarts. No fake hotline, order, precision score, delivery, weather or availability. Use the exact capacity fallback below. Never invent an agency API.
4. In aiRoutingEngine.ts, prevent preference bonuses from overriding hazard risk. Reject routes outside mapped coverage, invalid endpoints, blocked edges and unusable centers. Treat unknown capacity separately from zero. Test segment intersections even when both endpoints are outside a hazard. Monitor changes against the previous active path and show why it changed or why no alternative exists. Keep the user's destination when feasible and make any change explicit. Distinguish deterministic routing from optional AI interpretation.
5. Replace the global v1 offline bundle. Restore actual contents before saving, isolate users, protect sensitive data, persist offline writes, deduplicate retries, and never replay legacy sharing or rescue actions. Both map platforms need an offline path without remote scripts. Handle real network loss. Separate source age from device connectivity.
6. Enforce privacy in the backend and UI together. Default sharing off. Require accepted invitations, selected recipients, explicit consent, expiration and revocation. No GPS in check-ins without separate consent. Distinguish SMS composition, cancellation, pending sync and confirmed outcomes. Make MARK AS SAFE a manual, timestamped, editable status with personal history. Keep monitoring after check-in.
7. Provide working backend code and configuration for data reads, consent, check-ins, notifications and optional AI. Document schema, migration, owner-only access, provider setup, tests, deployment and limits. Keep secrets server-side. Update README and .env.example to describe actual capabilities. Verify guest and signed-in flows, loss of connectivity across restart, rerouting, revoked access and denied permissions. Report exact test results and any unverified integrations.

## Source checks for the Camarines Norte pilot

Use a source URL and review date on each entry. A published number is not proof of availability. Do not place test calls.

| Service | Public listing | Limits |
| --- | --- | --- |
| National emergency line | [911 · DILG](https://www.dilg.gov.ph/article/one-number-for-all-emergencies-unified-911-to-launch-nationwide-16890) | National coverage for medical, police, fire and disaster emergencies |
| Disaster information | [NDRRMC (02) 8911-1406 · eGov](https://ehotlines.e.gov.ph/) | National directory |
| Fire | [Daet Fire Station 0920-574-7702 · BFP Region V](https://region5.bfp.gov.ph/wp-content/uploads/2025/01/6th-Edition-PBDs_DOG-FOOD-2025.pdf#page=26) | Published in 2025. Check for updates before release |
| Hospital | [Camarines Norte Provincial Hospital 09480212783 · PhilHealth](https://www.philhealth.gov.ph/partners/providers/facilities/accredited/HOSP_022826.pdf#page=42) | General telephone, Bagasbas Road, Daet. Directory dated February 28, 2026 |
| Hospital | [Daet Doctors Hospital (054) 875-5592 · PhilHealth](https://www.philhealth.gov.ph/partners/providers/facilities/accredited/HOSP_022826.pdf#page=42) | General telephone, Governor Panotes Avenue, Daet. Same directory |

The [WMO register](https://alertingauthority.wmo.int/authorities.php?recId=127) identifies [PAGASA's CAP feed](https://publicalert.pagasa.dost.gov.ph/feeds/). Reachability and format still require verification. Fall back to links to [PAGASA](https://pagasa.dost.gov.ph/products-and-services) and [PHIVOLCS earthquake bulletins](https://earthquake.phivolcs.dost.gov.ph/) when data is unavailable. A source link alone must never set the live indicator. Honor the [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/) and use locally licensed vector data for offline downloads.

## Routing regression cases from the original application

Use a synthetic three-node fork with a critical flood zone across the midpoint of the shorter branch. Both endpoints are outside the zone. The longer branch avoids it. In the original build selecting the closer center reversed the risk ranking. The recommendation must keep the safer branch. Verify that empty nodes, nonfinite coordinates, an origin far beyond the coverage area, and all roads closed return an explicit no-route state. Never draw straight-line connections across unmapped areas as directions.

## Follow-up review of the first implementation

Resolve these observed cases and add regression coverage before delivery.

- In the same fork test, replace the live hazard expiry with a past ISO timestamp. The monitor flagged a reroute while the route planner ignored the event. Use the same clock and validity filter for alerts, routing, monitoring, notifications and map overlays. A removed edge of an active route currently returns unchanged. Flag missing coverage as uncertain and try a valid alternative. Missing data is not evidence of a road closure.
- A center moved to (0, 1) with its original nearestNodeId still returned a 1 km low-risk route. Moving the start 7.8 km off the graph also yielded low risk and a straight line. Validate both connectors. Omit unmapped connectors from guidance and provide an out-of-coverage state. Reject invalid graph geometry. Do not call stale roads or stale open centers low risk. Remove the five-point preferred-destination exposure allowance. An increase in risk must take priority over preference.
- Replace all inherited phone numbers without verifiable supporting links. Source attribution text alone cannot establish the number. Prefer the exact directory entries above to an unsupported claim about triage, 24-hour service or radio frequencies.
- Protect personal storage including exact last GPS, route, contacts and queued payloads. A secure storage failure must never silently downgrade to plaintext. Use a safe web alternative or limit sensitive web state to memory with a clear explanation. Prevent concurrent saves from corrupting data. Avoid sending account tokens over unencrypted network connections.
- Ensure invitations and location access are enforced by the backend using the recipient's independently authenticated acceptance. Never accept a client-supplied list as proof. Test that an uninvited user cannot read, an accepted recipient can read during sharing, and revocation or expiry immediately prevents access. Do not replay old coordinates after revocation. Ensure check-in notifications and push registration reach an actual configured service.

- In ELikasContext.tsx remove synthetic peer_ IDs and sender-controlled acceptance. An SMS-only contact, a guest, and a manual or demo point cannot start a live GPS share. Use an active, consent-bound foreground GPS watch with cleanup, expiry, recipient read UI and server revocation. Stop sharing on removal, logout, permission loss or stop. Be honest about offline revocation.
- Guard writes and flushes against a change in the authenticated user. Wait until the hydrated identity equals the active identity. Reset old location, previous route, preference, sharing and personal records when changing accounts. Only replay queue items owned by the active UID to the same service that will be read on restart. Never silently count an unhandled operation as synced.
- Confirm the configured live snapshot is actually refreshed on startup, resume and reconnect with new alert notifications deduplicated by stable source IDs. A permission request alone is insufficient.

## Final review checklist from the running mobile preview and API

1. At **390 × 844** the two first actions in the dashboard stack consume almost all the allocated height. Statistics render on top of the red Emergency Hotlines button and obscure Family Location Sharing. Apply percentage flexBasis only to the wide row layout. On narrow screens use intrinsic-height rows, wrapping text and full-width actions with sufficient touch padding. Keep guest entry visible early in onboarding. Trim the persistent toast and duplicated banner text. Keep the demo and offline indicators clear. Avoid implying the guest lives in Poblacion without a selected location. Show unavailable instead of zero hazards when no live snapshot exists.
2. A snapshot that contains only roads must not indicate a working live hazard feed. Road or center data fetched five minutes ago with expiresAt ten minutes ago still produced low risk. Check explicit expiry in addition to age. The empty graph case must explain missing data without asserting all roads are blocked. Clear removed roads on authoritative empty snapshots. Validate provider data before use, escape variable markup in Leaflet and WebView, and keep demonstration scenarios usable as time passes without changing official timestamps.
3. Align Firebase verification with the environment template, require verified recipient identity before linking by email, and support verification from the client. The current server requires a missing FIREBASE_WEB_API_KEY and does not use the configured service credentials. Prefer [Firebase ID token verification](https://firebase.google.com/docs/auth/admin/verify-id-tokens). With PostgreSQL as the sole backend, remove obsolete client Firestore writes and lock unused rules. Ignore local .env and backend secrets in git. Make sure the documented backend build, start, env loading and migration work. Verify SQL behavior, especially invitation acceptance, check-in retry, recipient revocation, and contact ownership.
4. Expo push delivery needs an [Expo token for this project](https://docs.expo.dev/push-notifications/push-notifications-setup/) and [per-ticket status checks](https://docs.expo.dev/push-notifications/sending-notifications/). A native device token is incompatible with that endpoint. Track submission separately from delivery, clean up on logout and support location-relevant safety alerts as well as personal check-ins. Avoid enabling an empty data source. Implement a configurable, validated official feed import path or clearly document fallback and disable inert poll options.
5. Fix TypeScript 6 baseUrl deprecation and React lint errors at source. Verify all routes and rerun tests, lint and typecheck. Do not suppress rules project-wide to get a passing result.

## Original product requirements

# DEVELOPMENT PROMPT: E-LIKAS — CIVILIAN-ONLY DISASTER EVACUATION AND SAFETY MOBILE APPLICATION

Act as a senior full-stack mobile application developer, UI/UX designer, GIS engineer, and AI integration specialist. Your task is to design, develop, and implement **e-Likas**, an AI-assisted geo-mapping mobile application that helps civilians navigate disasters, identify nearby safe zones, receive hazard alerts, and evacuate safely.

## 1. PROJECT OVERVIEW

**Application Name:** e-Likas  
**Full Title:** An AI-Assisted Geo-Mapping Mobile Application Aiding Delayed and Unguided Evacuation Response in Disaster-Prone Communities.

**Target Users: CIVILIANS ONLY.**

Build the application exclusively for the general public. There must be only one user type: Civilian.

IMPORTANT SCOPE RESTRICTION:
- Completely remove Admin accounts and interfaces.
- Completely remove LGU and Barangay Responder accounts.
- Completely remove Rescue Personnel accounts.
- Do not create an administrative dashboard.
- Do not implement rescue dispatch or responder coordination modules.
- Do not include role selection during registration or login.
- Do not create backend permissions or interfaces for administrative users.

All application features must be accessible through the civilian interface.

The application should empower individuals and families to independently receive disaster information, assess their surroundings, identify safe evacuation destinations, and make informed evacuation decisions.

## 2. CORE FEATURES AND FUNCTIONAL REQUIREMENTS

### A. AI-ASSISTED GEO-MAPPING

Develop an intelligent mapping system that uses the civilian's current GPS coordinates to determine their location relative to nearby hazards and evacuation centers.

The system should consider:
- Flood-prone areas.
- Earthquake fault lines.
- Fire-risk zones.
- Extreme heat-risk areas.
- Terrain elevation.
- Road networks.
- Rivers, cliffs, and other geographical barriers.
- Verified evacuation center locations.

Functional requirements:
1. Request location permission from the device.
2. Display the civilian's current location on an interactive map.
3. Identify nearby hazard zones.
4. Calculate the safest available evacuation route.
5. Recommend appropriate evacuation centers based on disaster type.
6. Display estimated travel distance and duration.
7. Clearly highlight dangerous areas and blocked or potentially unsafe routes when verified data is available.

The routing algorithm must prioritize safety over proximity. The nearest evacuation center should not automatically be considered the safest.

### B. REAL-TIME HAZARD DETECTION AND ALERTS

Integrate available official disaster information sources, including:

- PAGASA – Weather forecasts, typhoon bulletins, rainfall warnings, and heat index information.
- PHIVOLCS – Earthquake and volcanic activity information.
- NDRRMC / OCD – Official disaster advisories and emergency announcements.

Functional requirements:
1. Retrieve available information through official APIs or supported data feeds.
2. Display current hazard information relevant to the civilian's location.
3. Automatically identify hazards within a configurable geographical radius.
4. Send location-relevant notifications.
5. Display the hazard type, affected location, severity, source, and timestamp.
6. Provide recommended precautionary actions.

IMPORTANT: Do not fabricate real-time hazard information. If an official API is unavailable, use a clearly labeled demonstration dataset or provide a fallback mechanism. Distinguish official advisories from AI-generated assessments.

### C. NEAREST SAFE ZONE / EVACUATION CENTER LOCATOR

Create an interactive evacuation center locator.

Each evacuation center should display:
- Evacuation center name.
- Complete address.
- Distance from the civilian.
- Estimated travel time.
- Available facilities.
- Accessibility information.
- Supported disaster types.
- Last verified operational status.
- Available capacity, if reliable information exists.

Allow users to:
1. View nearby evacuation centers.
2. Search for evacuation centers.
3. Filter centers based on disaster type.
4. View evacuation center details.
5. Get directions to their selected destination.

Do not invent live occupancy or operational status. If real-time capacity information is unavailable, explicitly display "Capacity information unavailable" instead of presenting fabricated figures.

### D. DYNAMIC EVACUATION ROUTE RECALCULATION

Implement a navigation system that can update evacuation routes when new hazard information becomes available.

Functional requirements:
1. Monitor the user's current route against available hazard information.
2. Detect when a new hazard intersects the selected route.
3. Notify the civilian when their current route may be unsafe.
4. Automatically calculate an alternative route when sufficient data is available.
5. Display the updated route on the map.
6. Explain why the previous route was flagged.

Never claim that a road is blocked unless supported by verified information. When route safety cannot be confirmed, clearly communicate the uncertainty.

### E. OFFLINE / LOW-CONNECTIVITY MODE

Develop an offline capability to ensure that essential safety information remains accessible during network interruptions.

Functional requirements:
- Cache previously downloaded maps.
- Store the user's last-known location.
- Store nearby evacuation center information.
- Preserve previously retrieved hazard advisories with timestamps.
- Store emergency contact information locally.
- Allow access to previously downloaded evacuation routes.
- Display a clear offline status indicator.

Use device GPS when available, even without an internet connection.

IMPORTANT: Do not pretend that real-time hazard detection, live capacity information, or server-based route recalculation works offline. Clearly distinguish cached information from live information.

### F. PUSH NOTIFICATIONS AND EMERGENCY ALERTS

Implement a civilian-facing emergency notification system.

Users should receive relevant alerts based on their registered location or current GPS location.

Notification categories:
- Typhoon alerts.
- Flood warnings.
- Earthquake alerts.
- Volcanic activity advisories.
- Extreme heat warnings.
- Evacuation advisories.
- Official evacuation orders.
- Route safety warnings.
- All-clear announcements.

Each notification should contain:
- Alert title.
- Hazard category.
- Severity level.
- Affected geographical area.
- Date and time.
- Information source.
- Recommended safety action.

Allow civilians to manage notification preferences without disabling critical safety notifications.

### G. FAMILY AND EMERGENCY CONTACT LOCATION SHARING

Implement a feature that allows civilians to share their location with trusted family members and emergency contacts.

Functional requirements:
1. Allow users to add emergency contacts.
2. Allow users to invite family members who also use e-Likas.
3. Allow users to share their live location during an active evacuation.
4. Provide SMS-based location-sharing options when supported.
5. Allow users to stop sharing their location.
6. Display the location-sharing status clearly.

Location sharing must be consent-based, secure, and protected against unauthorized access.

Do not share a civilian's location with administrative or responder accounts because those accounts are outside the application scope.

### H. EMERGENCY CONTACT AND HOTLINE DIRECTORY

Develop an accessible emergency directory containing verified contact information for:

- Barangay emergency hotlines.
- Municipal disaster risk reduction offices.
- Hospitals.
- Fire departments.
- Police stations.
- Ambulance services.
- Other relevant emergency services.

Functional requirements:
- One-tap calling.
- Searchable contact directory.
- Categorized emergency contacts.
- Location-relevant contact recommendations.
- Offline access through locally stored information.

Use verified contact numbers. Never generate fictional emergency hotline numbers.

### I. CIVILIAN SAFETY AND ACCESSIBILITY PROFILE

During registration, allow civilians to provide relevant information that can improve their evacuation experience.

Profile fields:
- Full name.
- Contact number.
- Email address.
- Home address.
- Barangay and municipality.
- Emergency contacts.
- Optional accessibility requirements.
- Optional relevant evacuation assistance needs.

Accessibility categories may include:
- Person with disability.
- Elderly individual.
- Pregnant individual.
- Individual with chronic illness.
- Individual requiring mobility assistance.
- Other relevant accessibility requirements.

Use this information to recommend accessible evacuation destinations and adapt the application's interface.

Protect all personal and sensitive information through appropriate security measures.

### J. POST-DISASTER SAFETY CHECK-IN

Implement a civilian-controlled safety confirmation feature.

When a user reaches a safe location, they should be able to select:

**"MARK AS SAFE"**

Upon confirmation:
1. Update the user's personal evacuation status.
2. Notify their designated emergency contacts.
3. Record the date and time of confirmation.
4. Display the confirmation on their personal evacuation history.
5. Allow users to update their status if their situation changes.

Do not create an administrative monitoring dashboard or responder-facing check-in interface.

## 3. APPLICATION WORKFLOW

### PHASE 1: CIVILIAN ONBOARDING

1. Launch the e-Likas application.
2. Display an introductory onboarding screen explaining its purpose.
3. Allow the user to register or continue using basic location-based safety features without an account.
4. For registered users, collect the required profile information.
5. Request GPS and notification permissions.
6. Allow users to configure emergency contacts.
7. Download and cache available local map information.
8. Redirect the user to the main dashboard.

### PHASE 2: CIVILIAN DASHBOARD

The dashboard should provide immediate access to:

- Current location.
- Current local weather and hazard conditions.
- Active disaster alerts.
- Nearby evacuation centers.
- AI-assisted evacuation map.
- Emergency contacts.
- Family location sharing.
- Offline mode status.

Prioritize critical safety information. Avoid unnecessary decorative elements that could distract users during an emergency.

### PHASE 3: DISASTER MONITORING

1. Retrieve relevant hazard information from supported official sources.
2. Compare hazard locations against the civilian's current or registered location.
3. Display relevant warnings and advisories.
4. Send notifications when an applicable hazard is detected.
5. Provide recommended precautionary measures.
6. Allow the civilian to open the interactive evacuation map.

### PHASE 4: EVACUATION

1. The civilian opens the evacuation map.
2. The application identifies their current GPS coordinates.
3. The AI-assisted routing system analyzes available hazard and geographical information.
4. The application recommends an appropriate evacuation center.
5. The civilian selects their preferred safe destination.
6. The application displays the recommended evacuation route.
7. The user follows the navigation guidance.
8. If new verified hazard information affects the route, the application recalculates and recommends an alternative.
9. If internet connectivity is lost, the application switches to offline mode and displays available cached information.

### PHASE 5: POST-DISASTER

1. The civilian reaches a safe location.
2. The civilian manually selects "MARK AS SAFE."
3. Their designated emergency contacts receive a safety confirmation.
4. Their personal evacuation record is updated.
5. The user can continue receiving relevant disaster updates until an official all-clear advisory is available.

## 4. REQUIRED APPLICATION SCREENS

Develop the following screens:

1. Splash Screen
2. Onboarding Screen
3. Login Screen
4. Civilian Registration Screen
5. Civilian Dashboard
6. Interactive AI Geo-Mapping Screen
7. Hazard Alerts Screen
8. Evacuation Center Locator
9. Evacuation Center Details
10. Evacuation Navigation Screen
11. Route Recalculation Alert
12. Emergency Contact Directory
13. Family and Location Sharing Screen
14. Civilian Safety Profile
15. Accessibility Settings
16. Offline Mode Screen / Indicator
17. Mark as Safe Screen
18. Personal Evacuation History
19. Notification Settings
20. General Settings

All screens must be connected through functional navigation. Do not create placeholder buttons that do nothing.

## 5. DESIGN AND USER EXPERIENCE

Design e-Likas as a modern, intuitive, and emergency-focused mobile application.

Design requirements:
- Clean and professional interface.
- Accessible typography.
- Clear visual hierarchy.
- Simple navigation.
- High-contrast emergency indicators.
- Consistent color system.
- Readable map labels.
- Large touch targets.
- Responsive layouts.
- Accessibility support for elderly users and individuals with disabilities.

Suggested visual direction:
- Deep navy for navigation and primary elements.
- Green for verified safe locations.
- Yellow/orange for warnings.
- Red for critical hazards.
- Light neutral backgrounds for readability.

The application must be usable by individuals with limited technical experience, particularly during stressful emergency situations.

## 6. TECHNICAL REQUIREMENTS

Use a maintainable and scalable architecture.

Recommended technologies:
- Mobile frontend: React Native with Expo and TypeScript.
- Backend: Node.js with Express and TypeScript.
- Database: PostgreSQL.
- Maps: Google Maps Platform or another suitable mapping provider.
- Geolocation: Device GPS services.
- Notifications: Expo Notifications or Firebase Cloud Messaging.
- Authentication: Secure authentication with JWT or an appropriate managed authentication provider.
- Local storage: SQLite or another suitable offline storage solution.
- AI: Integrate an appropriate AI service for hazard interpretation and contextual safety recommendations.
- GIS: Use appropriate spatial data processing and routing capabilities.

Adapt the stack if an existing project already uses a different technology. Do not unnecessarily rewrite working infrastructure.

## 7. DATA SECURITY AND RELIABILITY

Implement:
- Secure authentication.
- Protected personal information.
- Encrypted communication.
- Permission-based GPS access.
- Consent-based location sharing.
- Secure emergency contact storage.
- Input validation.
- Error handling.
- Offline data synchronization.
- Accurate timestamps and data-source attribution.

The system must never fabricate:
- Hazard alerts.
- Evacuation center availability.
- Road conditions.
- Emergency contact numbers.
- Official evacuation orders.

Clearly distinguish official information, cached information, and AI-generated recommendations.

Include appropriate safety disclaimers explaining that e-Likas supplements, but does not replace, official government emergency advisories and instructions.

## 8. DEVELOPMENT EXECUTION INSTRUCTIONS

Do not simply produce a UI mockup or a static prototype.

Implement a functional application with:
- Working authentication.
- Functional civilian registration.
- GPS integration.
- Interactive mapping.
- Evacuation center search.
- Hazard information integration.
- Route calculation.
- Emergency notifications.
- Emergency contact management.
- Location sharing.
- Offline caching.
- Safety check-in.

Use realistic demonstration data only when external services or official datasets are unavailable. Clearly label all demonstration data.

Organize the source code into reusable components, services, screens, hooks, API integrations, and database models.

Implement proper loading states, empty states, permission handling, error messages, and network failure handling.

Test all major civilian workflows, especially location retrieval, evacuation routing, offline behavior, notification delivery, and safety check-in.

## 9. FINAL DELIVERABLES

Provide:

1. Complete civilian-only mobile application.
2. Complete source code.
3. Database schema and migrations.
4. Backend API implementation.
5. API integration documentation.
6. Environment configuration template.
7. Installation and setup instructions.
8. Functional testing documentation.
9. Known limitations and unsupported features.
10. Deployment instructions.

## FINAL DEVELOPMENT DIRECTIVE

Build e-Likas as a civilian-first disaster preparedness and evacuation assistance platform.

The entire system must revolve around one objective:

**HELP CIVILIANS UNDERSTAND THE DANGER AROUND THEM, IDENTIFY THE SAFEST AVAILABLE EVACUATION DESTINATION, AND REACH SAFETY WITH CLEAR, RELIABLE, AND ACCESSIBLE GUIDANCE.**

There must be only one application user role: CIVILIAN.

Do not implement Admin, LGU, Barangay Responder, Rescue Personnel, or any other privileged user interface or account.

Prioritize functional implementation, data accuracy, safety, reliability, accessibility, and a seamless user experience.
