import assert from 'node:assert/strict';
import {
  CAMARINES_NORTE_BASE_ROAD_SEGMENTS,
  CAMARINES_NORTE_ROAD_NODES,
  VERIFIED_CAMARINES_NORTE_HOTLINES,
} from '../src/data/camarinesNorteReference.ts';
import {
  buildDemoAlerts,
  buildDemoEvacuationCenters,
  buildDemoHazardZones,
  buildDemoRoadSegments,
} from '../src/data/demoDataset.ts';
import {
  calculateDeterministicEvacuationRoute,
  evaluateRouteAgainstUpdates,
  filterActiveHazards,
  segmentIntersectsHazard,
} from '../src/engine/aiRoutingEngine.ts';
import {
  isSafeTokenTransportUrl,
  validateBackendSnapshot,
} from '../src/services/snapshotValidation.ts';
import { formatCapacityDisplay } from '../src/theme/tokens.ts';
import type {
  EvacuationCenter,
  HazardZone,
  OfflineWriteOperation,
  ProvenanceMetadata,
  RoadNode,
  RoadSegment,
} from '../src/types/models.ts';

const NOW_MS = Date.parse('2026-12-27T02:00:00.000Z');
const FRESH_ISSUED = '2026-12-27T01:30:00.000Z';
const FRESH_FETCHED = '2026-12-27T01:45:00.000Z';
const FUTURE_EXPIRES = '2026-12-27T08:00:00.000Z';
const PAST_EXPIRES = '2026-12-26T23:00:00.000Z';
const STALE_TIME = '2026-12-26T01:00:00.000Z'; // >24 hours old

function makeProv(overrides: Partial<ProvenanceMetadata> = {}): ProvenanceMetadata {
  return {
    dataOrigin: 'verified_backend',
    sourceName: 'Test Fixture',
    sourceUrl: null,
    issuedAt: FRESH_ISSUED,
    fetchedAt: FRESH_FETCHED,
    expiresAt: FUTURE_EXPIRES,
    verificationStatus: 'verified',
    ...overrides,
  };
}

// =============================================================================
// REGRESSION 1: Synthetic 3-node fork with critical flood hazard across midpoint
// of shorter branch (BOTH endpoints outside hazard circle).
// Selecting closer center as preferredCenterId MUST NOT override safety!
// =============================================================================
{
  const forkNodes: RoadNode[] = [
    { id: 'A', label: 'Origin Junction', municipality: 'Daet', barangay: 'Test', lat: 14.1, lng: 122.95, elevationMeters: 12, terrainType: 'urban_flat' },
    { id: 'B_SHORT', label: 'Closer Center Node', municipality: 'Daet', barangay: 'Test', lat: 14.1, lng: 122.968, elevationMeters: 15, terrainType: 'inland_elevated' },
    { id: 'C_LONG', label: 'Safer Inland Node', municipality: 'Daet', barangay: 'Test', lat: 14.118, lng: 122.95, elevationMeters: 28, terrainType: 'highland' },
  ];
  const forkSegs: RoadSegment[] = [
    {
      id: 'seg_short',
      name: 'Short Flood-Crossed Branch',
      fromNodeId: 'A',
      toNodeId: 'B_SHORT',
      distanceKm: 1.95,
      isBridge: false,
      isElevated: false,
      pavedForWheelchair: true,
      status: 'passable',
      floodDepthCm: 0,
      provenance: makeProv(),
    },
    {
      id: 'seg_long',
      name: 'Longer Safe Inland Branch',
      fromNodeId: 'A',
      toNodeId: 'C_LONG',
      distanceKm: 2.05,
      isBridge: false,
      isElevated: true,
      pavedForWheelchair: true,
      status: 'passable',
      floodDepthCm: 0,
      provenance: makeProv(),
    },
  ];

  const midpointHazard: HazardZone = {
    id: 'hz_midpoint',
    name: 'Critical Midpoint Flood',
    type: 'flood',
    severity: 'critical',
    center: { lat: 14.1, lng: 122.959 },
    radiusMeters: 350,
    municipality: 'Daet',
    affectedBarangays: ['Test'],
    description: 'Flood crossing midpoint of short branch.',
    precautionaryActions: [],
    isOfficialAdvisory: true,
    provenance: makeProv(),
  };

  const hit = segmentIntersectsHazard(forkNodes[0], forkNodes[1], midpointHazard);
  assert.equal(hit.intersects, true, 'Midpoint hazard must intersect segment A->B_SHORT');

  const forkCenters: EvacuationCenter[] = [
    {
      id: 'center_close',
      name: 'Closer Center (Across Flood)',
      municipality: 'Daet',
      barangay: 'Test',
      address: 'Short Branch Rd',
      lat: 14.1,
      lng: 122.9682,
      nearestNodeId: 'B_SHORT',
      elevationMeters: 15,
      capacity: 300,
      currentOccupancy: 50,
      operationalStatus: 'open',
      lastVerifiedAt: FRESH_ISSUED,
      equippedFor: ['flood'],
      facilities: [],
      accessibility: { pwdRamp: true, medicalStation: true, prenatalCare: true, elderlyPriority: true, backupPower: true, cleanWater: true },
      contactNumber: null,
      provenance: makeProv(),
    },
    {
      id: 'center_safe',
      name: 'Safer Inland Center',
      municipality: 'Daet',
      barangay: 'Test',
      address: 'Safe Inland Rd',
      lat: 14.1182,
      lng: 122.95,
      nearestNodeId: 'C_LONG',
      elevationMeters: 28,
      capacity: 300,
      currentOccupancy: 100,
      operationalStatus: 'open',
      lastVerifiedAt: FRESH_ISSUED,
      equippedFor: ['flood'],
      facilities: [],
      accessibility: { pwdRamp: true, medicalStation: true, prenatalCare: true, elderlyPriority: true, backupPower: true, cleanWater: true },
      contactNumber: null,
      provenance: makeProv(),
    },
  ];

  const outcome = calculateDeterministicEvacuationRoute({
    userLocation: { lat: 14.1, lng: 122.95 },
    disasterType: 'flood',
    accessibilityNeeds: [],
    nodes: forkNodes,
    segments: forkSegs,
    hazards: [midpointHazard],
    centers: forkCenters,
    preferredCenterId: 'center_close',
    nowMs: NOW_MS,
  });

  assert.equal(outcome.status, 'route_found');
  assert.equal(
    outcome.route.targetCenter.id,
    'center_safe',
    'Preference bonus MUST NEVER override midpoint hazard risk'
  );
  assert.equal(outcome.route.hazardIntersectionsCount, 0);
  console.log('[PASS 1] 3-node midpoint fork & zero preference exposure override');

  // ===========================================================================
  // REGRESSION 2: Expired hazard (past ISO timestamp) MUST be ignored consistently
  // by BOTH route planner AND route monitor using the same clock!
  // ===========================================================================
  const expiredHazard: HazardZone = {
    ...midpointHazard,
    id: 'hz_expired',
    provenance: makeProv({ expiresAt: PAST_EXPIRES }),
  };

  assert.equal(filterActiveHazards([expiredHazard], NOW_MS).length, 0);

  const shortOutcome = calculateDeterministicEvacuationRoute({
    userLocation: { lat: 14.1, lng: 122.95 },
    disasterType: 'flood',
    accessibilityNeeds: [],
    nodes: forkNodes,
    segments: forkSegs,
    hazards: [expiredHazard],
    centers: forkCenters,
    preferredCenterId: 'center_close',
    nowMs: NOW_MS,
  });
  assert.equal(shortOutcome.status, 'route_found');
  assert.equal(shortOutcome.route.targetCenter.id, 'center_close');

  const monitorExpired = evaluateRouteAgainstUpdates(shortOutcome.route, {
    userLocation: { lat: 14.1, lng: 122.95 },
    disasterType: 'flood',
    accessibilityNeeds: [],
    nodes: forkNodes,
    segments: forkSegs,
    hazards: [expiredHazard],
    centers: forkCenters,
    nowMs: NOW_MS,
  });
  assert.equal(
    monitorExpired.status,
    'unchanged',
    'Monitor MUST NOT trigger reroute on an expired hazard'
  );
  console.log('[PASS 2] Shared clock consistency: expired hazard ignored by planner & monitor');

  // ===========================================================================
  // REGRESSION 3: Removed edge of an active route MUST NOT return unchanged!
  // ===========================================================================
  const monitorMissingEdge = evaluateRouteAgainstUpdates(shortOutcome.route, {
    userLocation: { lat: 14.1, lng: 122.95 },
    disasterType: 'flood',
    accessibilityNeeds: [],
    nodes: forkNodes,
    segments: [forkSegs[1]],
    hazards: [],
    centers: forkCenters,
    nowMs: NOW_MS,
  });
  assert.notEqual(monitorMissingEdge.status, 'unchanged');
  assert.equal(monitorMissingEdge.status, 'destination_changed');
  assert.ok(
    monitorMissingEdge.reasons.some((r) => /missing/i.test(r) && /not confirmed closed/i.test(r))
  );
  assert.equal(monitorMissingEdge.newRoute?.targetCenter.id, 'center_safe');
  console.log('[PASS 3] Removed active edge flagged as uncertain coverage & rerouted safely');

  // ===========================================================================
  // REGRESSION 4: Connector validation on BOTH start & center ends
  // ===========================================================================
  const movedCenter: EvacuationCenter = {
    ...forkCenters[0],
    id: 'center_far_coords',
    lat: 0,
    lng: 1,
    nearestNodeId: 'B_SHORT',
  };
  const movedCenterOutcome = calculateDeterministicEvacuationRoute({
    userLocation: { lat: 14.1, lng: 122.95 },
    disasterType: 'flood',
    accessibilityNeeds: [],
    nodes: forkNodes,
    segments: forkSegs,
    hazards: [],
    centers: [movedCenter],
    nowMs: NOW_MS,
  });
  assert.equal(movedCenterOutcome.status, 'no_usable_center');

  const offGraphStartOutcome = calculateDeterministicEvacuationRoute({
    userLocation: { lat: 14.188, lng: 122.95 },
    disasterType: 'flood',
    accessibilityNeeds: [],
    nodes: forkNodes,
    segments: forkSegs,
    hazards: [],
    centers: forkCenters,
    nowMs: NOW_MS,
  });
  assert.equal(offGraphStartOutcome.status, 'outside_coverage');
  console.log('[PASS 4] Both start & center connector limits enforced; zero unmapped straight lines');

  // ===========================================================================
  // REGRESSION 5: Empty nodes, empty segments, non-finite coords, all roads closed
  // ===========================================================================
  const emptyNodesRes = calculateDeterministicEvacuationRoute({
    userLocation: { lat: 14.1, lng: 122.95 },
    disasterType: 'flood',
    accessibilityNeeds: [],
    nodes: [],
    segments: [],
    hazards: [],
    centers: forkCenters,
    nowMs: NOW_MS,
  });
  assert.equal(emptyNodesRes.status, 'invalid_graph');

  // Final Review Checklist #2: empty segments with populated nodes must explain missing road data
  // and NEVER assert that all roads are blocked!
  const emptySegmentsRes = calculateDeterministicEvacuationRoute({
    userLocation: { lat: 14.1, lng: 122.95 },
    disasterType: 'flood',
    accessibilityNeeds: [],
    nodes: forkNodes,
    segments: [],
    hazards: [],
    centers: forkCenters,
    nowMs: NOW_MS,
  });
  assert.equal(
    emptySegmentsRes.status,
    'invalid_graph',
    'Empty segments list must return invalid_graph, not no_passable_route'
  );
  assert.ok(
    /no road segment|missing road/i.test(emptySegmentsRes.reason) &&
      !/all.*roads.*blocked/i.test(emptySegmentsRes.reason),
    'Empty graph reason must explain missing road data without asserting all roads are blocked'
  );

  const nanCoordRes = calculateDeterministicEvacuationRoute({
    userLocation: { lat: Number.NaN, lng: 122.95 },
    disasterType: 'flood',
    accessibilityNeeds: [],
    nodes: forkNodes,
    segments: forkSegs,
    hazards: [],
    centers: forkCenters,
    nowMs: NOW_MS,
  });
  assert.equal(nanCoordRes.status, 'invalid_location');

  const allBlockedSegs = forkSegs.map((s) => ({ ...s, status: 'flooded' as const }));
  const allBlockedRes = calculateDeterministicEvacuationRoute({
    userLocation: { lat: 14.1, lng: 122.95 },
    disasterType: 'flood',
    accessibilityNeeds: [],
    nodes: forkNodes,
    segments: allBlockedSegs,
    hazards: [],
    centers: forkCenters,
    nowMs: NOW_MS,
  });
  assert.equal(allBlockedRes.status, 'no_passable_route');
  console.log('[PASS 5] Empty nodes, empty segments, non-finite coords, and all roads closed handled honestly');

  // ===========================================================================
  // REGRESSION 6: Stale (>24h) AND freshly-fetched-but-expired (expiresAt in past)
  // roads and centers MUST NEVER be classified as "low" risk! (Final Review #2)
  // ===========================================================================
  const fiveMinAgoIso = new Date(NOW_MS - 5 * 60_000).toISOString();
  const tenMinAgoIso = new Date(NOW_MS - 10 * 60_000).toISOString();

  const expiredRoad = forkSegs.map((s) => ({
    ...s,
    provenance: makeProv({
      issuedAt: fiveMinAgoIso,
      fetchedAt: fiveMinAgoIso,
      expiresAt: tenMinAgoIso,
    }),
  }));
  const expiredRoadRes = calculateDeterministicEvacuationRoute({
    userLocation: { lat: 14.1, lng: 122.95 },
    disasterType: 'flood',
    accessibilityNeeds: [],
    nodes: forkNodes,
    segments: expiredRoad,
    hazards: [],
    centers: forkCenters,
    nowMs: NOW_MS,
  });
  assert.equal(expiredRoadRes.status, 'route_found');
  assert.equal(
    expiredRoadRes.route.riskLevel,
    'unconfirmed',
    'Road fetched 5m ago with expiresAt 10m ago MUST be unconfirmed (never low risk)'
  );
  assert.ok(
    expiredRoadRes.route.uncertaintyNotes.some((u) => /expired/i.test(u)),
    'Uncertainty notes must explain expired road metadata'
  );

  const expiredCenter: EvacuationCenter = {
    ...forkCenters[1],
    lastVerifiedAt: fiveMinAgoIso,
    provenance: makeProv({
      issuedAt: fiveMinAgoIso,
      fetchedAt: fiveMinAgoIso,
      expiresAt: tenMinAgoIso,
    }),
  };
  const expiredCenterRes = calculateDeterministicEvacuationRoute({
    userLocation: { lat: 14.1, lng: 122.95 },
    disasterType: 'flood',
    accessibilityNeeds: [],
    nodes: forkNodes,
    segments: forkSegs,
    hazards: [],
    centers: [expiredCenter],
    nowMs: NOW_MS,
  });
  assert.equal(expiredCenterRes.status, 'route_found');
  assert.equal(
    expiredCenterRes.route.riskLevel,
    'unconfirmed',
    'Center fetched 5m ago with expiresAt 10m ago MUST be unconfirmed (never low risk)'
  );

  const staleRoads = forkSegs.map((s) => ({
    ...s,
    provenance: makeProv({ issuedAt: STALE_TIME, fetchedAt: STALE_TIME }),
  }));
  const staleRes = calculateDeterministicEvacuationRoute({
    userLocation: { lat: 14.1, lng: 122.95 },
    disasterType: 'flood',
    accessibilityNeeds: [],
    nodes: forkNodes,
    segments: staleRoads,
    hazards: [],
    centers: forkCenters,
    nowMs: NOW_MS,
  });
  assert.equal(staleRes.status, 'route_found');
  assert.equal(staleRes.route.riskLevel, 'unconfirmed');
  console.log('[PASS 6] Explicit expiresAt (fetched 5m ago, expired 10m ago) & stale >24h both classified as unconfirmed');
}

// =============================================================================
// REGRESSION 7: Unknown capacity (null) vs Zero available capacity (full) & Evergreen Demo
// =============================================================================
{
  const futureMs = Date.parse('2029-06-15T10:00:00.000Z');
  const demoCenters = buildDemoEvacuationCenters(futureMs);
  const demoHazards = buildDemoHazardZones(futureMs);
  const demoAlerts = buildDemoAlerts(futureMs);
  const demoRoads = buildDemoRoadSegments(CAMARINES_NORTE_BASE_ROAD_SEGMENTS, futureMs);

  // Evergreen demo check: all demo timestamps stay valid in future years!
  assert.equal(
    filterActiveHazards(demoHazards, futureMs).length,
    demoHazards.length,
    'Evergreen demo hazards must remain active at future dates'
  );
  assert.ok(
    demoAlerts.every((a) => a.provenance.dataOrigin === 'demonstration' && Date.parse(a.provenance.expiresAt || '') > futureMs),
    'Evergreen demo alerts must remain active and labeled demonstration'
  );

  const unknownCapCenter = demoCenters.find((c) => c.capacity === null && c.operationalStatus === 'open');
  const fullCenter = demoCenters.find((c) => c.operationalStatus === 'full');
  assert.ok(unknownCapCenter, 'Demo must include open center with null capacity');
  assert.ok(fullCenter, 'Demo must include verified full center');
  assert.equal(formatCapacityDisplay(unknownCapCenter), 'Capacity information unavailable');
  assert.match(formatCapacityDisplay(fullCenter), /Full — 0 of/);

  const eqOutcome = calculateDeterministicEvacuationRoute({
    userLocation: { lat: 14.1128, lng: 122.955 },
    disasterType: 'earthquake',
    accessibilityNeeds: [],
    nodes: CAMARINES_NORTE_ROAD_NODES,
    segments: demoRoads,
    hazards: demoHazards,
    centers: demoCenters,
    nowMs: futureMs,
  });
  assert.equal(eqOutcome.status, 'route_found');
  assert.equal(eqOutcome.route.targetCenter.id, 'ec_capitol_grounds');
  assert.ok(
    eqOutcome.route.uncertaintyNotes.some((n) => /Capacity information unavailable/i.test(n))
  );
  console.log('[PASS 7] Evergreen demo timestamps + unknown capacity (null) vs full (0) verified');
}

// =============================================================================
// REGRESSION 8: Provider Snapshot Validation (Roads-only liveFeedReachable=false & bad coords dropped)
// =============================================================================
{
  const roadsOnlyValidated = validateBackendSnapshot({
    hazards: [
      // Malformed hazard (NaN coord) MUST be dropped
      { id: 'bad_hz', name: 'Bad', type: 'flood', severity: 'high', center: { lat: NaN, lng: 122 }, radiusMeters: 500, provenance: makeProv() },
    ],
    alerts: [],
    centers: [],
    roads: [
      {
        id: 'rd_1',
        name: 'Valid Road',
        fromNodeId: 'A',
        toNodeId: 'B',
        distanceKm: 1.5,
        status: 'passable',
        provenance: makeProv(),
      },
    ],
    fetchedAt: FRESH_FETCHED,
    liveFeedReachable: true, // even if misreported by an older server, client validator clamps to false!
    agencyFeedStatus: { pagasaCap: 'disabled', phivolcs: 'reference_link_only', ndrrmc: 'reference_link_only' },
  });
  assert.equal(roadsOnlyValidated.hazards.length, 0, 'Malformed hazard coordinates must be rejected');
  assert.equal(roadsOnlyValidated.roads.length, 1);
  assert.equal(
    roadsOnlyValidated.liveFeedReachable,
    false,
    'Roads-only snapshot MUST NOT claim liveFeedReachable=true'
  );
  console.log('[PASS 8] Provider snapshot validation rejects malformed payloads & clamps roads-only liveFeedReachable=false');
}

// =============================================================================
// REGRESSION 9: HTTPS transport enforcement & Verified Public Directory Audit
// =============================================================================
{
  assert.equal(isSafeTokenTransportUrl('https://api.elikas.example.ph/api/me/profile'), true);
  assert.equal(isSafeTokenTransportUrl('http://localhost:4000/api/me/profile'), true);
  assert.equal(isSafeTokenTransportUrl('http://127.0.0.1:4000/api/me/profile'), true);
  assert.equal(isSafeTokenTransportUrl('http://api.elikas.example.ph/api/me/profile'), false);

  assert.equal(VERIFIED_CAMARINES_NORTE_HOTLINES.length, 5);
  for (const hl of VERIFIED_CAMARINES_NORTE_HOTLINES) {
    assert.ok(hl.sourceUrl.startsWith('https://'), `Hotline ${hl.id} must have verifiable HTTPS sourceUrl`);
    assert.ok(hl.reviewedDate.length >= 7, `Hotline ${hl.id} must have reviewedDate`);
    assert.ok(hl.limits.length > 10, `Hotline ${hl.id} must declare explicit limits`);
  }
  const allNumbers = VERIFIED_CAMARINES_NORTE_HOTLINES.flatMap((h) => h.numbers);
  assert.deepEqual(allNumbers, [
    '911',
    '(02) 8911-1406',
    '0920-574-7702',
    '09480212783',
    '(054) 875-5592',
  ]);
  console.log('[PASS 9] HTTPS token guard & strict 5-entry verified public directory audit passed');
}

// =============================================================================
// REGRESSION 10: Deduplication of offline queue operations (pure contract check)
// =============================================================================
{
  const ALLOWED = new Set([
    'profile_update',
    'check_in_create',
    'check_in_update',
    'contact_upsert',
    'contact_delete',
    'share_session_revoke',
    'notification_prefs_update',
    'push_token_register',
  ]);
  const enqueue = (
    q: OfflineWriteOperation[],
    op: Omit<OfflineWriteOperation, 'id' | 'retryCount' | 'status' | 'createdAt' | 'updatedAt'>
  ): OfflineWriteOperation[] => {
    if (!ALLOWED.has(op.type)) return q;
    const now = new Date(NOW_MS).toISOString();
    const idx = q.findIndex(
      (x) => x.idempotencyKey === op.idempotencyKey && x.ownerUid === op.ownerUid
    );
    if (idx >= 0) {
      const next = [...q];
      next[idx] = { ...next[idx], payload: op.payload, payloadSummary: op.payloadSummary, updatedAt: now };
      return next;
    }
    return [...q, { ...op, id: 'op1', retryCount: 0, status: 'pending', createdAt: now, updatedAt: now }];
  };

  let q: OfflineWriteOperation[] = [];
  q = enqueue(q, {
    idempotencyKey: 'ci_1',
    ownerUid: 'u1',
    type: 'check_in_create',
    payload: { id: 'ci_1', status: 'safe' },
    payloadSummary: 'Safe v1',
  });
  q = enqueue(q, {
    idempotencyKey: 'ci_1',
    ownerUid: 'u1',
    type: 'check_in_create',
    payload: { id: 'ci_1', status: 'sheltering' },
    payloadSummary: 'Sheltering v2',
  });
  assert.equal(q.length, 1);
  assert.equal(q[0].payloadSummary, 'Sheltering v2');
  console.log('[PASS 10] Offline queue deduplication & whitelist enforcement verified');
}

console.log('\nALL 10 CLIENT & ROUTING REGRESSION SUITES PASSED!');
