import assert from 'node:assert/strict';
import http from 'node:http';
import {
  PagasaCapFeedService,
  parsePagasaCapXml,
  type AgencyFeedStatusValue,
} from '../dist/agencyFeedImporter.js';
import {
  createCivilianApp,
  dispatchSafetyAlertPush,
  type PushDispatchEvent,
} from '../dist/app.js';
import {
  createExpoPushDispatcher,
  isValidExpoPushToken,
} from '../dist/pushService.js';
import {
  InMemoryCivilianStore,
  PostgresCivilianStore,
  type AuthUser,
  type CivilianDataStore,
} from '../dist/store.js';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL?.trim() || '';

async function runBackendSuite(
  suiteLabel: string,
  store: CivilianDataStore,
  setPublicRoadsOnly?: (roads: Record<string, unknown>[]) => Promise<void>
) {
  console.log(`\n=== Running Backend Suite: ${suiteLabel} ===`);

  // Isolated test token directory (test environment ONLY)
  const TEST_USERS: Record<string, AuthUser> = {
    'tok-alice': { uid: 'uid_alice', email: 'alice@example.test', emailVerified: true },
    'tok-bob-unverified': { uid: 'uid_bob', email: 'bob@example.test', emailVerified: false },
    'tok-bob': { uid: 'uid_bob', email: 'bob@example.test', emailVerified: true },
    'tok-eve': { uid: 'uid_eve', email: 'eve@example.test', emailVerified: true },
  };

  let currentNowMs = Date.parse('2026-12-27T02:00:00.000Z');
  let pagasaStatus: AgencyFeedStatusValue = 'disabled';
  const sentExpoRequests: { to: string; title: string; body: string }[][] = [];

  // Mock Expo Push API returning per-ticket status (ok + DeviceNotRegistered pruning)
  const mockExpoFetch: typeof fetch = async (_input, init) => {
    const messages = JSON.parse(String(init?.body || '[]')) as {
      to: string;
      title: string;
      body: string;
    }[];
    sentExpoRequests.push(messages);
    const data = messages.map((msg, idx) => {
      if (msg.to.includes('stale-device')) {
        return {
          status: 'error',
          message: 'DeviceNotRegistered',
          details: { error: 'DeviceNotRegistered' },
        };
      }
      return {
        status: 'ok',
        id: `expo-ticket-${sentExpoRequests.length}-${idx}`,
      };
    });
    return new Response(JSON.stringify({ data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  const pushDispatcher = createExpoPushDispatcher({
    endpoint: 'https://exp.host/--/api/v2/push/send',
    fetchImpl: mockExpoFetch,
    onDeviceNotRegistered: async (token) => {
      await store.deletePushTokenByValue(token);
    },
  });

  const app = createCivilianApp({
    store,
    verifyBearerToken: async (token) => TEST_USERS[token] ?? null,
    nowMs: () => currentNowMs,
    dispatchPushNotification: pushDispatcher,
    getPagasaFeedStatus: () => pagasaStatus,
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const BASE = `http://127.0.0.1:${addr.port}`;

  async function req(
    path: string,
    opts: { method?: string; token?: string; body?: unknown; headers?: Record<string, string> } = {}
  ) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    };
    if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
    const res = await fetch(`${BASE}${path}`, {
      method: opts.method || 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const text = await res.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = text;
    }
    return { status: res.status, json };
  }

  try {
    // 1. Unauthenticated private endpoints return 401
    assert.equal((await req('/api/me/account-state')).status, 401);
    assert.equal((await req('/api/shared-with-me')).status, 401);
    console.log('[PASS 1] Unauthenticated access strictly rejected (401)');

    // 2. Role injection rejected (400) & civilian profile saved
    const roleInject = await req('/api/me/profile', {
      method: 'PUT',
      token: 'tok-alice',
      body: { fullName: 'Alice', phone: '09170000001', role: 'admin' },
    });
    assert.equal(roleInject.status, 400);

    assert.equal(
      (
        await req('/api/me/profile', {
          method: 'PUT',
          token: 'tok-alice',
          body: { fullName: 'Alice Santos', phone: '09170000001', municipality: 'Daet', barangay: 'Bagasbas' },
        })
      ).status,
      200
    );
    assert.equal(
      (
        await req('/api/me/profile', {
          method: 'PUT',
          token: 'tok-bob',
          body: { fullName: 'Bob Santos', phone: '09170000002', municipality: 'Daet', barangay: 'Lag-on' },
        })
      ).status,
      200
    );
    assert.equal(
      (
        await req('/api/me/profile', {
          method: 'PUT',
          token: 'tok-eve',
          body: { fullName: 'Eve Distant', phone: '09170000003', municipality: 'Paracale', barangay: 'Poblacion Norte' },
        })
      ).status,
      200
    );
    console.log('[PASS 2] Civilian-only profile writes work & reject role injection');

    // 3. Sender cannot forge accepted status, contact ownership is enforced (403), & unverified email CANNOT link/accept!
    const addBob = await req('/api/me/contacts', {
      method: 'POST',
      token: 'tok-alice',
      body: {
        id: 'ct_bob',
        name: 'Bob Santos',
        relationship: 'Brother',
        phone: '09170000002',
        email: 'bob@example.test',
        isAppUser: true,
        inviteStatus: 'accepted',
        linkedUserUid: 'uid_bob',
      },
    });
    assert.equal(addBob.status, 201);
    assert.equal(addBob.json.inviteStatus, 'pending');
    assert.equal(addBob.json.linkedUserUid, null);

    // Ownership check: Bob CANNOT overwrite or delete Alice's contact ID 'ct_bob'!
    const hijackContact = await req('/api/me/contacts', {
      method: 'POST',
      token: 'tok-bob',
      body: {
        id: 'ct_bob',
        name: 'Hijacked',
        relationship: 'Other',
        phone: '09999999999',
        isAppUser: false,
      },
    });
    assert.equal(hijackContact.status, 403, 'User B must NEVER overwrite User A contact ID');

    // Bob trying to delete Alice's contact ID must leave Alice's contact completely intact
    await req('/api/me/contacts/ct_bob', { method: 'DELETE', token: 'tok-bob' });
    const aliceContactsAfterHijack = await req('/api/me/contacts', { token: 'tok-alice' });
    assert.equal(aliceContactsAfterHijack.status, 200);
    assert.equal(aliceContactsAfterHijack.json.contacts.length, 1);
    assert.equal(aliceContactsAfterHijack.json.contacts[0].name, 'Bob Santos');

    // Sender self-accept & uninvited Eve blocked (403)
    assert.equal(
      (
        await req('/api/me/invitations/ct_bob/respond', {
          method: 'POST',
          token: 'tok-alice',
          body: { decision: 'accepted' },
        })
      ).status,
      403
    );
    assert.equal(
      (
        await req('/api/me/invitations/ct_bob/respond', {
          method: 'POST',
          token: 'tok-eve',
          body: { decision: 'accepted' },
        })
      ).status,
      403
    );

    // Final Review #3: Unverified recipient email CANNOT list or accept email-matched invitations!
    const bobUnverifiedList = await req('/api/me/invitations', { token: 'tok-bob-unverified' });
    assert.equal(bobUnverifiedList.status, 200);
    assert.equal(
      bobUnverifiedList.json.invitations.length,
      0,
      'Unverified email must NOT see email-matched invitations'
    );
    const bobUnverifiedAccept = await req('/api/me/invitations/ct_bob/respond', {
      method: 'POST',
      token: 'tok-bob-unverified',
      body: { decision: 'accepted' },
    });
    assert.equal(
      bobUnverifiedAccept.status,
      403,
      'Unverified email must NOT be able to accept email-matched invitation'
    );
    assert.match(String(bobUnverifiedAccept.json.error), /email verification required/i);

    // Cannot share while pending or with SMS-only contact
    assert.equal(
      (
        await req('/api/me/location-shares', {
          method: 'POST',
          token: 'tok-alice',
          body: {
            selectedRecipientIds: ['ct_bob'],
            durationHours: 2,
            consentConfirmed: true,
            initialPoint: { lat: 14.135, lng: 122.982 },
          },
        })
      ).status,
      403
    );
    console.log('[PASS 3] Contact ownership (403), sender spoofing, and unverified email invitation block verified');

    // 4. Verified Bob sees & accepts invitation; Alice shares live GPS; Bob reads, Eve denied
    const bobInvites = await req('/api/me/invitations', { token: 'tok-bob' });
    assert.equal(bobInvites.status, 200);
    assert.equal(bobInvites.json.invitations.length, 1);

    const bobAccept = await req('/api/me/invitations/ct_bob/respond', {
      method: 'POST',
      token: 'tok-bob',
      body: { decision: 'accepted' },
    });
    assert.equal(bobAccept.status, 200);
    assert.equal(bobAccept.json.inviteStatus, 'accepted');

    const shareCreated = await req('/api/me/location-shares', {
      method: 'POST',
      token: 'tok-alice',
      body: {
        selectedRecipientIds: ['ct_bob'],
        durationHours: 2,
        consentConfirmed: true,
        initialPoint: { lat: 14.1352, lng: 122.9825 },
        destinationName: 'Brgy. Lag-on Elevated Evacuation Hub',
      },
    });
    assert.equal(shareCreated.status, 201);
    const shareId: string = shareCreated.json.id;

    assert.equal((await req('/api/shared-with-me', { token: 'tok-eve' })).json.shares.length, 0);
    const bobRead = await req('/api/shared-with-me', { token: 'tok-bob' });
    assert.equal(bobRead.json.shares.length, 1);
    assert.equal(bobRead.json.shares[0].lastSharedPoint.lat, 14.1352);
    console.log('[PASS 4] Email-verified recipient accepts & reads live share; uninvited user denied');

    // 5. Revocation immediately blocks recipient read & rejects coordinate replay (409)
    assert.equal(
      (
        await req(`/api/me/location-shares/${shareId}/revoke`, {
          method: 'POST',
          token: 'tok-alice',
          body: {},
        })
      ).status,
      200
    );
    assert.equal((await req('/api/shared-with-me', { token: 'tok-bob' })).json.shares.length, 0);
    assert.equal(
      (
        await req(`/api/me/location-shares/${shareId}/location`, {
          method: 'PATCH',
          token: 'tok-alice',
          body: { point: { lat: 14.12, lng: 122.96 }, destinationName: 'Should Fail' },
        })
      ).status,
      409
    );

    // Same-millisecond new share right after revocation MUST receive a fresh distinct UUID,
    // and the previously revoked share ID MUST stay revoked even while the new share is active!
    const share2 = await req('/api/me/location-shares', {
      method: 'POST',
      token: 'tok-alice',
      body: {
        selectedRecipientIds: ['ct_bob'],
        durationHours: 1,
        consentConfirmed: true,
        initialPoint: { lat: 14.12, lng: 122.96 },
      },
    });
    assert.equal(
      share2.status,
      201,
      'Creating a new share in the exact same millisecond after revoke must succeed with a fresh UUID'
    );
    assert.notEqual(
      share2.json.id,
      shareId,
      'New share at identical timestamp MUST have a distinct UUID from the revoked share'
    );

    // Revoked shareId MUST STILL stay revoked even while share2 is active!
    const replayRevokedWhileNewActive = await req(
      `/api/me/location-shares/${shareId}/location`,
      {
        method: 'PATCH',
        token: 'tok-alice',
        body: { point: { lat: 14.121, lng: 122.961 }, destinationName: 'Old Revoked ID' },
      }
    );
    assert.equal(
      replayRevokedWhileNewActive.status,
      409,
      'Previously revoked share ID must stay revoked when a newer share exists'
    );

    // New share2 IS readable by Bob until expiry
    const bobReadShare2 = await req('/api/shared-with-me', { token: 'tok-bob' });
    assert.equal(bobReadShare2.json.shares.length, 1);
    assert.equal(bobReadShare2.json.shares[0].shareId, share2.json.id);

    currentNowMs += 61 * 60 * 1000;
    assert.equal((await req('/api/shared-with-me', { token: 'tok-bob' })).json.shares.length, 0);
    console.log('[PASS 5] Revocation, same-ms distinct UUIDs, permanent revoke immutability, replay blocking (409), and expiry verified');

    // 6. Expo Push Token validation (reject native tokens), per-ticket parsing, DeviceNotRegistered pruning, & logout DELETE
    assert.equal(isValidExpoPushToken('ExponentPushToken[abc123]'), true);
    assert.equal(isValidExpoPushToken('fcm-raw-native-device-token-12345'), false);

    const badTokenRes = await req('/api/me/push-tokens', {
      method: 'POST',
      token: 'tok-bob',
      body: { token: 'fcm-raw-native-device-token-12345', platform: 'android' },
    });
    assert.equal(badTokenRes.status, 400, 'Raw non-Expo device token must be rejected');

    // Register TWO Expo tokens for Bob on the same platform (verifies no PK collision + stale token pruning!)
    assert.equal(
      (
        await req('/api/me/push-tokens', {
          method: 'POST',
          token: 'tok-bob',
          body: { token: 'ExponentPushToken[bob-valid-device]', platform: 'android' },
        })
      ).status,
      201
    );
    assert.equal(
      (
        await req('/api/me/push-tokens', {
          method: 'POST',
          token: 'tok-bob',
          body: { token: 'ExponentPushToken[bob-stale-device]', platform: 'android' },
        })
      ).status,
      201
    );

    // Check-in with GPS consent=false, idempotency dedup, per-ticket push summary!
    const checkInRes = await req('/api/me/check-ins', {
      method: 'POST',
      token: 'tok-alice',
      headers: { 'X-Idempotency-Key': 'idem-safe-001' },
      body: {
        id: 'ci_001',
        status: 'safe',
        centerId: 'ec_lagon_hub',
        centerName: 'Brgy. Lag-on Elevated Evacuation Hub',
        includeLocationConsent: false,
        location: { lat: 14.1152, lng: 122.9378 },
        note: 'Arrived safe',
        notifiedContactIds: ['ct_bob'],
      },
    });
    assert.equal(checkInRes.status, 201);
    assert.equal(checkInRes.json.checkIn.location, null);
    assert.equal(checkInRes.json.pushSubmission.submittedTicketCount, 1);
    assert.equal(checkInRes.json.pushSubmission.failedTicketCount, 1);
    assert.equal(checkInRes.json.pushSubmission.ticketIds.length, 1);
    assert.equal(
      checkInRes.json.pushSubmission.deliveryConfirmed,
      false,
      'Expo ticket submission MUST NOT claim confirmed device delivery'
    );

    // Stale DeviceNotRegistered token must have been pruned automatically!
    const remainingBobTokens = await store.getPushTokensForUids(['uid_bob']);
    assert.deepEqual(
      remainingBobTokens.map((t) => t.token),
      ['ExponentPushToken[bob-valid-device]'],
      'DeviceNotRegistered token must be pruned from store'
    );

    // Replay same idempotency key -> deduplicated, no second Expo push!
    const prevPushCount = sentExpoRequests.length;
    const dupCheckIn = await req('/api/me/check-ins', {
      method: 'POST',
      token: 'tok-alice',
      headers: { 'X-Idempotency-Key': 'idem-safe-001' },
      body: {
        id: 'ci_001_retry',
        status: 'safe',
        includeLocationConsent: false,
        note: 'Arrived safe',
        notifiedContactIds: ['ct_bob'],
      },
    });
    assert.equal(dupCheckIn.status, 200);
    assert.equal(dupCheckIn.json.deduplicated, true);
    assert.equal(sentExpoRequests.length, prevPushCount);
    console.log('[PASS 6] Expo token validation, per-ticket checks, DeviceNotRegistered pruning & check-in dedup verified');

    // 7. Location-relevant safety alert push dispatch respecting notification prefs & critical lock!
    assert.equal(
      (
        await req('/api/me/push-tokens', {
          method: 'POST',
          token: 'tok-alice',
          body: { token: 'ExponentPushToken[alice-daet-device]', platform: 'ios' },
        })
      ).status,
      201
    );
    assert.equal(
      (
        await req('/api/me/push-tokens', {
          method: 'POST',
          token: 'tok-eve',
          body: { token: 'ExponentPushToken[eve-paracale-device]', platform: 'android' },
        })
      ).status,
      201
    );
    // Bob turns OFF flood warnings (non-critical)
    assert.equal(
      (
        await req('/api/me/notification-preferences', {
          method: 'PUT',
          token: 'tok-bob',
          body: {
            typhoonAlerts: true,
            floodWarnings: false,
            earthquakeAlerts: true,
            volcanicAdvisories: true,
            extremeHeatWarnings: true,
            evacuationAdvisories: true,
            routeSafetyWarnings: true,
            allClearAnnouncements: true,
            monitoringRadiusKm: 10,
          },
        })
      ).status,
      200
    );

    const modFloodPush = await dispatchSafetyAlertPush({
      store,
      dispatchPushNotification: pushDispatcher,
      alert: {
        id: 'al_mod_flood',
        sourceAlertId: 'pagasa-mod-1',
        title: 'Moderate Rainfall Advisory',
        message: 'Moderate rain over Daet.',
        category: 'flood_warning',
        severity: 'moderate',
        disasterType: 'flood',
        municipality: 'Daet',
        affectedBarangays: ['Bagasbas'],
        center: { lat: 14.1122, lng: 122.9553 },
        radiusKm: 5,
        recommendedAction: 'Monitor waterways.',
      },
    });
    assert.equal(modFloodPush.submittedTicketCount, 1);
    assert.deepEqual(
      sentExpoRequests[sentExpoRequests.length - 1].map((m) => m.to),
      ['ExponentPushToken[alice-daet-device]'],
      'Moderate Daet flood alert must target only Alice (Bob muted flood, Eve in Paracale)'
    );

    // Critical official evacuation order in Daet overrides Bob's mute!
    const critEvacPush = await dispatchSafetyAlertPush({
      store,
      dispatchPushNotification: pushDispatcher,
      alert: {
        id: 'al_crit_evac',
        sourceAlertId: 'pagasa-crit-1',
        title: 'Immediate Evacuation Order',
        message: 'Critical surge in Daet.',
        category: 'official_evacuation_order',
        severity: 'critical',
        disasterType: 'flood',
        municipality: 'Daet',
        affectedBarangays: ['Bagasbas', 'Lag-on'],
        center: { lat: 14.1122, lng: 122.9553 },
        radiusKm: 5,
        recommendedAction: 'Evacuate to inland shelter immediately.',
      },
    });
    assert.equal(critEvacPush.submittedTicketCount, 2);
    const critRecipients = sentExpoRequests[sentExpoRequests.length - 1].map((m) => m.to).sort();
    assert.deepEqual(critRecipients, [
      'ExponentPushToken[alice-daet-device]',
      'ExponentPushToken[bob-valid-device]',
    ]);

    // Logout token cleanup via DELETE /api/me/push-tokens
    assert.equal(
      (
        await req('/api/me/push-tokens', {
          method: 'DELETE',
          token: 'tok-bob',
          body: { token: 'ExponentPushToken[bob-valid-device]' },
        })
      ).status,
      204
    );
    assert.equal((await store.getPushTokensForUids(['uid_bob'])).length, 0);
    console.log('[PASS 7] Location-relevant safety alert push dispatch & logout token cleanup verified');

    // 8. Contact deletion auto-revokes active share session and clears stored coordinates!
    const shareBeforeDelete = await req('/api/me/location-shares', {
      method: 'POST',
      token: 'tok-alice',
      body: {
        selectedRecipientIds: ['ct_bob'],
        durationHours: 2,
        consentConfirmed: true,
        initialPoint: { lat: 14.13, lng: 122.98 },
      },
    });
    assert.equal(shareBeforeDelete.status, 201);
    assert.equal(
      (await req('/api/me/contacts/ct_bob', { method: 'DELETE', token: 'tok-alice' })).status,
      204
    );
    const activeAfterDelete = await store.getActiveShareSession('uid_alice', currentNowMs);
    assert.equal(
      activeAfterDelete,
      null,
      'Deleting the last shared contact MUST immediately auto-revoke the active share session'
    );
    assert.equal((await req('/api/shared-with-me', { token: 'tok-bob' })).json.shares.length, 0);

    // Cross-owner contact ID reuse check AFTER deletion: Bob STILL cannot reuse Alice's deleted ID 'ct_bob'!
    const reuseDeletedContactId = await req('/api/me/contacts', {
      method: 'POST',
      token: 'tok-bob',
      body: {
        id: 'ct_bob',
        name: 'Reused After Delete',
        relationship: 'Friend',
        phone: '09171234567',
        isAppUser: false,
      },
    });
    assert.equal(
      reuseDeletedContactId.status,
      403,
      'Contact IDs must NEVER be reusable across owners even after original owner deletes them'
    );
    console.log('[PASS 8] Contact deletion cascades into immediate share revocation & blocks cross-owner ID reuse after deletion');

    // 9. Roads-only snapshot MUST return liveFeedReachable: false! (Final Review #2)
    if (setPublicRoadsOnly) {
      await setPublicRoadsOnly([
        {
          id: 'rd_only_1',
          name: 'Static Reference Road',
          fromNodeId: 'N1',
          toNodeId: 'N2',
          distanceKm: 1.2,
          isBridge: false,
          isElevated: false,
          pavedForWheelchair: true,
          status: 'passable',
          floodDepthCm: 0,
          conditionNote: null,
          provenance: {
            dataOrigin: 'verified_backend',
            sourceName: 'OSM Reference',
            sourceUrl: null,
            issuedAt: new Date(currentNowMs).toISOString(),
            fetchedAt: new Date(currentNowMs).toISOString(),
            expiresAt: null,
            verificationStatus: 'verified',
          },
        },
      ]);
      const roadsOnlySnap = await req('/api/disasters/snapshot');
      assert.equal(roadsOnlySnap.status, 200);
      assert.equal(roadsOnlySnap.json.roads.length, 1);
      assert.equal(
        roadsOnlySnap.json.liveFeedReachable,
        false,
        'Roads-only snapshot MUST NOT indicate a working live hazard feed'
      );
      console.log('[PASS 9] Roads-only disaster snapshot honestly returns liveFeedReachable=false');
    }

    // 10. Validated Official PAGASA CAP 1.2 Feed Importer (valid, expired, Test-status, malformed, dedup!)
    const futureExp = new Date(currentNowMs + 6 * 3600_000).toISOString();
    const pastExp = new Date(currentNowMs - 60_000).toISOString();
    const sentIso = new Date(currentNowMs - 300_000).toISOString();

    const sampleCapXml = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">
    <identifier>PAGASA-CAP-2026-LIVE-01</identifier>
    <status>Actual</status>
    <sent>${sentIso}</sent>
    <info>
      <event>Heavy Rainfall &amp; Flood Warning</event>
      <urgency>Immediate</urgency>
      <severity>Severe</severity>
      <expires>${futureExp}</expires>
      <senderName>PAGASA-DOST</senderName>
      <headline>Red Rainfall Warning over Daet, Camarines Norte</headline>
      <description>Serious flooding expected in low-lying barangays of Daet.</description>
      <instruction>Move immediately to higher ground or designated shelters.</instruction>
      <web>https://publicalert.pagasa.dost.gov.ph/feeds/live-01</web>
      <area>
        <areaDesc>Daet, Camarines Norte</areaDesc>
        <circle>14.1122,122.9553 4.5</circle>
      </area>
    </info>
  </alert>
  <alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">
    <identifier>PAGASA-CAP-EXPIRED</identifier>
    <status>Actual</status>
    <sent>${sentIso}</sent>
    <info>
      <event>Expired Flood Warning</event>
      <severity>Moderate</severity>
      <expires>${pastExp}</expires>
      <headline>Old Expired Bulletin</headline>
      <description>Should be dropped.</description>
    </info>
  </alert>
  <alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">
    <identifier>PAGASA-CAP-TEST-DRILL</identifier>
    <status>Test</status>
    <sent>${sentIso}</sent>
    <info>
      <event>Test Drill</event>
      <severity>Extreme</severity>
      <expires>${futureExp}</expires>
      <headline>Test Only</headline>
      <description>Must never be ingested as actual alert.</description>
    </info>
  </alert>
</feed>`;

    const malformed = parsePagasaCapXml(
      '<html><body>503 Service Unavailable</body></html>',
      'https://publicalert.pagasa.dost.gov.ph/feeds/',
      new Date(currentNowMs).toISOString(),
      currentNowMs
    );
    assert.equal(malformed.validFeedFormat, false);

    let capPushCount = 0;
    const capService = new PagasaCapFeedService({
      enabled: true,
      feedUrl: 'https://publicalert.pagasa.dost.gov.ph/feeds/',
      fetchImpl: async () =>
        new Response(sampleCapXml, {
          status: 200,
          headers: { 'Content-Type': 'application/xml' },
        }),
      onIngestedBatch: async (batch) => {
        const { insertedAlertIds } = await store.upsertOfficialDisasters({
          alerts: batch.alerts,
          hazards: batch.hazards,
        });
        for (const c of batch.pushCandidates) {
          if (insertedAlertIds.includes(c.sourceAlertId)) {
            const res = await dispatchSafetyAlertPush({
              store,
              dispatchPushNotification: pushDispatcher,
              alert: c,
            });
            capPushCount += res.submittedTicketCount;
          }
        }
      },
    });

    pagasaStatus = await capService.pollOnce(currentNowMs);
    assert.equal(pagasaStatus, 'verified_live');
    assert.equal(capPushCount, 1, 'First CAP poll must dispatch location-relevant push to Alice in Daet');

    // Second poll with exact same CAP XML must NOT send duplicate push!
    pagasaStatus = await capService.pollOnce(currentNowMs);
    assert.equal(capPushCount, 1, 'Re-polling same CAP alert must NOT duplicate push notifications');

    const liveSnapAfterCap = await req('/api/disasters/snapshot');
    assert.equal(liveSnapAfterCap.status, 200);
    assert.equal(liveSnapAfterCap.json.liveFeedReachable, true);
    assert.equal(liveSnapAfterCap.json.agencyFeedStatus.pagasaCap, 'verified_live');
    assert.equal(liveSnapAfterCap.json.alerts.length, 1);
    assert.equal(liveSnapAfterCap.json.alerts[0].sourceAlertId, 'PAGASA-CAP-2026-LIVE-01');
    assert.equal(liveSnapAfterCap.json.hazards.length, 1);
    assert.equal(liveSnapAfterCap.json.hazards[0].radiusMeters, 4500);
    console.log('[PASS 10] Validated PAGASA CAP 1.2 XML importer (valid/expired/test/malformed/dedup) verified');

    console.log(`ALL 10 TESTS PASSED FOR [${suiteLabel}]!`);
  } finally {
    server.close();
  }
}

// Always run full integration suite against InMemoryCivilianStore
const memStore = new InMemoryCivilianStore();
await runBackendSuite('InMemoryCivilianStore', memStore, async (roads) => {
  memStore.publicData.roads = roads;
});

// When TEST_DATABASE_URL is supplied, run the IDENTICAL 10-test suite directly against real PostgreSQL!
if (TEST_DATABASE_URL) {
  const pgStore = new PostgresCivilianStore(TEST_DATABASE_URL);
  const { Pool } = await import('pg');
  const helperPool = new Pool({ connectionString: TEST_DATABASE_URL });
  try {
    await runBackendSuite('PostgresCivilianStore (Real PostgreSQL)', pgStore, async (roads) => {
      for (const rd of roads) {
        const prov = rd.provenance as Record<string, unknown>;
        await helperPool.query(
          `INSERT INTO road_segments
             (id, name, from_node_id, to_node_id, distance_km, is_bridge, is_elevated, paved_for_wheelchair, status, flood_depth_cm, condition_note, data_origin, source_name, source_url, issued_at, fetched_at, expires_at, verification_status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
           ON CONFLICT (id) DO NOTHING`,
          [
            rd.id,
            rd.name,
            rd.fromNodeId,
            rd.toNodeId,
            rd.distanceKm,
            rd.isBridge,
            rd.isElevated,
            rd.pavedForWheelchair,
            rd.status,
            rd.floodDepthCm,
            rd.conditionNote,
            prov.dataOrigin,
            prov.sourceName,
            prov.sourceUrl,
            new Date(String(prov.issuedAt)),
            new Date(String(prov.fetchedAt)),
            prov.expiresAt ? new Date(String(prov.expiresAt)) : null,
            prov.verificationStatus,
          ]
        );
      }
    });
  } finally {
    await helperPool.end();
    await pgStore.close();
  }
} else {
  console.log('\n(Note: Set TEST_DATABASE_URL to also run the full suite against a live PostgreSQL database.)');
}
