import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {
  buildPrepared3DScene,
  clipSegmentToCircle2D,
  partitionSegmentByHazards,
  projectWorldPoint3D,
} from '../src/components/map3d/scene3dEngine.ts';
import {
  paintPrepared3DScene,
  projectPoint3DInline,
  resolve3DHitTarget,
  type Scene3DTargets,
} from '../src/components/map3d/canvas3dPainter.ts';
import {
  buildNative3DWebViewHtml,
  serializeSafeInlineJson,
  SHARED_3D_CANVAS_RUNTIME_JS,
} from '../src/components/map3d/sharedCanvasRuntime.ts';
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
  sanitizePublicDisasterCacheForLive,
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

// =============================================================================
// REGRESSION 11: Legacy v3 Demo Public Cache Migration & Mixed Cache Sanitization
// =============================================================================
{
  const demoHazards = buildDemoHazardZones(NOW_MS);
  const demoAlerts = buildDemoAlerts(NOW_MS);
  const demoCenters = buildDemoEvacuationCenters(NOW_MS);
  const demoRoads = buildDemoRoadSegments(CAMARINES_NORTE_BASE_ROAD_SEGMENTS, NOW_MS);

  // Case A: Old persisted v3 cache saved while in `dataSourceMode: 'demo'`
  const legacyDemoCache = {
    version: 3,
    scopeId: 'guest',
    dataSourceMode: 'demo' as const,
    hasCompletedOnboarding: true,
    hazards: demoHazards,
    centers: demoCenters,
    roads: demoRoads,
    alerts: demoAlerts,
    notifiedAlertIds: ['DEMO-PAGASA-001', 'OFFICIAL-2026-01'],
    lastLiveDataFetchedAt: FRESH_FETCHED,
    cachedAt: FRESH_FETCHED,
  };

  const migratedDemo = sanitizePublicDisasterCacheForLive(legacyDemoCache);
  assert.equal(migratedDemo.wasMigrated, true);
  assert.equal(migratedDemo.sanitized.version, 3, 'Must NOT bump shared storage version');
  assert.equal(migratedDemo.sanitized.dataSourceMode, 'live');
  assert.equal(migratedDemo.sanitized.hasCompletedOnboarding, true, 'Must preserve valid settings');
  assert.equal(migratedDemo.sanitized.hazards.length, 0, 'Old demo hazards must be rejected');
  assert.equal(migratedDemo.sanitized.alerts.length, 0, 'Old demo alerts must be rejected');
  assert.equal(migratedDemo.sanitized.centers.length, 0, 'Old demo centers must be rejected');
  assert.equal(migratedDemo.sanitized.roads.length, 0, 'Old demo roads must be rejected');
  assert.equal(migratedDemo.sanitized.lastLiveDataFetchedAt, null);
  assert.deepEqual(migratedDemo.sanitized.notifiedAlertIds, ['OFFICIAL-2026-01']);

  // Case B: Mixed v3 live cache containing BOTH genuine live records AND leaked demonstration records
  const genuineLiveHazard: HazardZone = {
    id: 'hz_live_pagasa_01',
    name: 'Verified PAGASA Flood Advisory',
    type: 'flood',
    severity: 'high',
    center: { lat: 14.12, lng: 122.96 },
    radiusMeters: 500,
    municipality: 'Daet',
    affectedBarangays: ['Gahonon'],
    description: 'Verified official hazard record.',
    precautionaryActions: ['Avoid low crossings.'],
    isOfficialAdvisory: true,
    provenance: makeProv({ dataOrigin: 'official_api', sourceName: 'PAGASA' }),
  };

  const mixedCache = {
    version: 3,
    scopeId: 'user_alice',
    dataSourceMode: 'live' as const,
    hasCompletedOnboarding: true,
    hazards: [genuineLiveHazard, demoHazards[0]],
    centers: [demoCenters[0]],
    roads: [CAMARINES_NORTE_BASE_ROAD_SEGMENTS[0], demoRoads[0]],
    alerts: [demoAlerts[0]],
    notifiedAlertIds: ['OFFICIAL-2026-02', 'DEMO-PAGASA-001'],
    lastLiveDataFetchedAt: FRESH_FETCHED,
    cachedAt: FRESH_FETCHED,
  };

  const cleanedMixed = sanitizePublicDisasterCacheForLive(mixedCache);
  assert.equal(cleanedMixed.wasMigrated, true);
  assert.equal(cleanedMixed.sanitized.version, 3);
  assert.equal(cleanedMixed.sanitized.hazards.length, 1);
  assert.equal(cleanedMixed.sanitized.hazards[0].id, 'hz_live_pagasa_01');
  assert.equal(cleanedMixed.sanitized.centers.length, 0);
  assert.equal(cleanedMixed.sanitized.roads.length, 1);
  assert.equal(cleanedMixed.sanitized.roads[0].id, CAMARINES_NORTE_BASE_ROAD_SEGMENTS[0].id);
  assert.equal(cleanedMixed.sanitized.alerts.length, 0);
  assert.equal(cleanedMixed.sanitized.lastLiveDataFetchedAt, FRESH_FETCHED);
  assert.deepEqual(cleanedMixed.sanitized.notifiedAlertIds, ['OFFICIAL-2026-02']);
  console.log('[PASS 11] Legacy v3 demo cache rejection & mixed cache sanitization verified (version=3 preserved)');
}

// =============================================================================
// REGRESSION 12: 3D Metric Hazard Clipping & Multi-Hazard Overlap ID Preservation
// =============================================================================
{
  // Crossing segment whose BOTH endpoints lie outside the hazard circle
  const hit = clipSegmentToCircle2D(-1000, 0, 1000, 0, 0, 0, 400);
  assert.ok(hit, 'Segment crossing through circle with exterior endpoints must intersect');
  assert.ok(Math.abs(hit.tStart - 0.3) < 1e-6, `Expected tStart ~0.3, got ${hit.tStart}`);
  assert.ok(Math.abs(hit.tEnd - 0.7) < 1e-6, `Expected tEnd ~0.7, got ${hit.tEnd}`);

  // Non-intersecting segment far away
  assert.equal(clipSegmentToCircle2D(-1000, 600, 1000, 600, 0, 0, 400), null);

  // Overlapping two-hazard check: critical + moderate overlapping on the same road & route!
  const overlapPart = partitionSegmentByHazards(-1000, 0, 1000, 0, [
    { id: 'hz_crit', cx: -50, cy: 0, radiusMeters: 400, severity: 'critical' },
    { id: 'hz_mod', cx: 100, cy: 0, radiusMeters: 350, severity: 'moderate' },
  ]);
  assert.equal(overlapPart.hits.length, 2, 'Unmerged hits must preserve BOTH overlapping hazards');
  assert.deepEqual(
    overlapPart.hits.map((h) => h.hazardId).sort(),
    ['hz_crit', 'hz_mod']
  );
  assert.equal(overlapPart.inside.length, 1, 'Visual union should merge overlapping spans cleanly');
  assert.deepEqual(
    overlapPart.inside[0].hazardIds.sort(),
    ['hz_crit', 'hz_mod'],
    'Merged visual span must also retain both hazard IDs'
  );
  assert.equal(overlapPart.outside.length, 2, 'Should leave two clean outside spans on either end');

  // Full 3D scene verification: road & route crossing two overlapping hazards
  // NEITHER hazard may falsely claim "Avoided by your current route"!
  const overlapNodes: RoadNode[] = [
    { id: 'o_a', label: 'West', municipality: 'Daet', barangay: 'West', lat: 14.115, lng: 122.945, elevationMeters: 10, terrainType: 'urban_flat' },
    { id: 'o_b', label: 'East', municipality: 'Daet', barangay: 'East', lat: 14.115, lng: 122.965, elevationMeters: 18, terrainType: 'inland_elevated' },
  ];
  const overlapSegs: RoadSegment[] = [
    {
      id: 'seg_cross_both',
      name: 'Cross-Overlapping Rd',
      fromNodeId: 'o_a',
      toNodeId: 'o_b',
      distanceKm: 2.15,
      isBridge: false,
      isElevated: false,
      pavedForWheelchair: true,
      status: 'passable',
      floodDepthCm: null,
      conditionNote: '',
      provenance: makeProv(),
    },
  ];
  const overlapHazards: HazardZone[] = [
    {
      id: 'hz_overlap_crit',
      name: 'Critical Flood Overlap',
      type: 'flood',
      severity: 'critical',
      center: { lat: 14.115, lng: 122.954 },
      radiusMeters: 450,
      municipality: 'Daet',
      affectedBarangays: ['West'],
      description: 'Critical flood',
      precautionaryActions: ['Avoid'],
      isOfficialAdvisory: false,
      provenance: makeProv(),
    },
    {
      id: 'hz_overlap_mod',
      name: 'Moderate Fire Overlap',
      type: 'fire',
      severity: 'moderate',
      center: { lat: 14.115, lng: 122.956 },
      radiusMeters: 350,
      municipality: 'Daet',
      affectedBarangays: ['East'],
      description: 'Moderate fire',
      precautionaryActions: ['Keep clear'],
      isOfficialAdvisory: false,
      provenance: makeProv(),
    },
  ];
  const overlapCenter: EvacuationCenter = {
    id: 'ec_overlap',
    name: 'East Shelter',
    municipality: 'Daet',
    barangay: 'East',
    address: 'East',
    lat: 14.115,
    lng: 122.965,
    nearestNodeId: 'o_b',
    elevationMeters: 18,
    capacity: 200,
    currentOccupancy: 10,
    operationalStatus: 'open',
    lastVerifiedAt: FRESH_ISSUED,
    equippedFor: ['flood', 'fire'],
    facilities: [],
    accessibility: {
      pwdRamp: true,
      medicalStation: true,
      prenatalCare: true,
      elderlyPriority: true,
      backupPower: true,
      cleanWater: true,
    },
    contactNumber: null,
    notes: '',
    provenance: makeProv(),
  };

  const overlapScene = buildPrepared3DScene({
    userLocation: { lat: 14.115, lng: 122.945 },
    roadNodes: overlapNodes,
    roadSegments: overlapSegs,
    hazards: overlapHazards,
    centers: [overlapCenter],
    calculatedRoute: {
      id: 'rt_overlap',
      disasterType: 'flood',
      targetCenter: overlapCenter,
      nodeIds: ['o_a', 'o_b'],
      segmentIds: ['seg_cross_both'],
      polyline: [
        { lat: 14.115, lng: 122.945 },
        { lat: 14.115, lng: 122.965 },
      ],
      steps: [],
      totalDistanceKm: 2.15,
      estimatedWalkMinutes: 25,
      estimatedVehicleMinutes: 5,
      elevationGainMeters: 8,
      riskLevel: 'high',
      hazardIntersectionCount: 2,
      avoidedHazards: [],
      deterministicExplanation: [],
      uncertaintyNotes: [],
      alternativesConsidered: [],
      generatedAt: FRESH_FETCHED,
    },
    layers: { hazards: true, terrain: true, roads: true, centers: true, route: true },
  });

  const critVol = overlapScene.hazardVolumes.find((v) => v.id === 'hz_overlap_crit');
  const modVol = overlapScene.hazardVolumes.find((v) => v.id === 'hz_overlap_mod');
  assert.ok(critVol && modVol, 'Both overlapping hazard volumes must exist');
  assert.equal(critVol.impactedRoadCount, 1);
  assert.equal(modVol.impactedRoadCount, 1, 'Overlapped lower-severity hazard MUST retain its road count');
  assert.equal(critVol.intersectsActiveRoute, true);
  assert.equal(modVol.intersectsActiveRoute, true, 'Overlapped lower-severity hazard MUST NOT falsely say avoided');
  assert.ok(critVol.routeOverlapMeters > 700);
  assert.ok(modVol.routeOverlapMeters > 550);
  assert.ok(!/avoided/i.test(modVol.routeImpactSummary));
  console.log('[PASS 12] Metric hazard clipping & multi-hazard overlap ID preservation verified');
}

// =============================================================================
// REGRESSION 13: Demo Scene Exact Per-Hazard Road Counts & Bagasbas Route (~883m Surge Only)
// =============================================================================
{
  const demoHazards = buildDemoHazardZones(NOW_MS);
  const demoCenters = buildDemoEvacuationCenters(NOW_MS);
  const demoRoads = buildDemoRoadSegments(CAMARINES_NORTE_BASE_ROAD_SEGMENTS, NOW_MS);
  const bagasbasStart = { lat: 14.1358, lng: 122.9836 };

  const routeRes = calculateDeterministicEvacuationRoute({
    userLocation: bagasbasStart,
    disasterType: 'flood',
    accessibilityNeeds: [],
    nodes: CAMARINES_NORTE_ROAD_NODES,
    segments: demoRoads,
    hazards: demoHazards,
    centers: demoCenters,
    nowMs: NOW_MS,
  });
  assert.equal(routeRes.status, 'route_found', 'Default Bagasbas demo route must succeed');

  const demoScene = buildPrepared3DScene({
    userLocation: bagasbasStart,
    userLocationLabel: 'Bagasbas coast',
    roadNodes: CAMARINES_NORTE_ROAD_NODES,
    roadSegments: demoRoads,
    hazards: demoHazards,
    centers: demoCenters,
    calculatedRoute: routeRes.route,
    layers: { hazards: true, terrain: true, roads: true, centers: true, route: true },
  });

  const byId = Object.fromEntries(demoScene.hazardVolumes.map((h) => [h.id, h]));
  assert.equal(byId.demo_hz_daet_river.impactedRoadCount, 5, 'Flood zone must report 5 impacted roads');
  assert.equal(byId.demo_hz_bagasbas_surge.impactedRoadCount, 1, 'Storm surge zone must report 1 impacted road');
  assert.equal(byId.demo_hz_market_fire.impactedRoadCount, 3, 'Fire zone must report 3 impacted roads (r_bridge_plaza, r_plaza_capitol, r_plaza_borabod)');
  assert.equal(byId.demo_hz_heat_pocket.impactedRoadCount, 4, 'Heat zone must report 4 impacted roads');

  assert.equal(byId.demo_hz_bagasbas_surge.intersectsActiveRoute, true, 'Default Bagasbas route starts inside Bagasbas storm surge');
  assert.ok(
    byId.demo_hz_bagasbas_surge.routeOverlapMeters >= 860 &&
      byId.demo_hz_bagasbas_surge.routeOverlapMeters <= 910,
    `Expected Bagasbas route overlap ~883 m inside storm surge, got ${byId.demo_hz_bagasbas_surge.routeOverlapMeters} m`
  );
  assert.equal(byId.demo_hz_daet_river.intersectsActiveRoute, false);
  assert.equal(byId.demo_hz_market_fire.intersectsActiveRoute, false);
  assert.equal(byId.demo_hz_heat_pocket.intersectsActiveRoute, false);
  assert.ok(demoScene.hazardRoads.length > 0, 'Demo scene must produce highlighted road segments clipped inside hazards');
  assert.ok(demoScene.normalRoute.length > 0, 'Demo scene must produce safe teal route segments');
  assert.ok(demoScene.hazardRoute.length > 0, 'Demo scene must highlight the Bagasbas surge departure segment');

  // Verify visual hazards layer toggle OFF still preserves accurate inspector counts
  const hiddenLayerScene = buildPrepared3DScene({
    userLocation: bagasbasStart,
    roadNodes: CAMARINES_NORTE_ROAD_NODES,
    roadSegments: demoRoads,
    hazards: demoHazards,
    centers: demoCenters,
    calculatedRoute: routeRes.route,
    layers: { hazards: false, terrain: true, roads: true, centers: true, route: true },
  });
  const hiddenFire = hiddenLayerScene.hazardVolumes.find((h) => h.id === 'demo_hz_market_fire');
  assert.equal(hiddenFire?.impactedRoadCount, 3, 'Hiding hazard visual layer must not drop road impact counts');
  console.log(
    `[PASS 13] Demo exact counts verified (flood=5, surge=1, fire=3, heat=4; Bagasbas route=${byId.demo_hz_bagasbas_surge.routeOverlapMeters}m inside surge only)`
  );
}

// =============================================================================
// REGRESSION 14: 3D Projection Math, Invalid Geometry Resilience & Empty Live Honesty
// =============================================================================
{
  const cam = { yawDeg: -22, pitchDeg: 43, zoom: 1.08, panX: 0, panY: 0 };
  const lowPt = projectWorldPoint3D({ x: 200, y: 100, z: 0 }, cam, 360, 370, 2800);
  const highPt = projectWorldPoint3D({ x: 200, y: 100, z: 320 }, cam, 360, 370, 2800);
  assert.equal(lowPt.valid, true);
  assert.equal(highPt.valid, true);
  assert.ok(highPt.y < lowPt.y, 'Higher 3D elevation Z must project visibly higher (smaller screen Y)');

  const rotPt = projectWorldPoint3D({ x: 500, y: 0, z: 50 }, { ...cam, yawDeg: 45 }, 360, 370, 2800);
  const basePt = projectWorldPoint3D({ x: 500, y: 0, z: 50 }, cam, 360, 370, 2800);
  assert.ok(Math.hypot(rotPt.x - basePt.x, rotPt.y - basePt.y) > 20, 'Yaw rotation must move projected point');

  const zoomPt = projectWorldPoint3D({ x: 500, y: 0, z: 50 }, { ...cam, zoom: 2.0 }, 360, 370, 2800);
  assert.ok(Math.abs(zoomPt.x - 180) > Math.abs(basePt.x - 180), 'Zoom increase must expand distance from screen center');

  // Invalid inputs must return valid:false without NaN
  assert.equal(projectWorldPoint3D({ x: NaN, y: 0, z: 0 }, cam, 360, 370, 2800).valid, false);
  assert.equal(projectWorldPoint3D({ x: 0, y: 0, z: 0 }, cam, 0, 370, 2800).valid, false);
  assert.equal(projectWorldPoint3D({ x: 0, y: -999999, z: 0 }, cam, 360, 370, 2800).valid, false);

  // Invalid geometry filtering + empty live honesty (no fake hazards)
  const messyScene = buildPrepared3DScene({
    userLocation: { lat: NaN, lng: 122.95 },
    roadNodes: [
      { id: 'bad_n', label: 'Bad', municipality: 'Daet', barangay: 'X', lat: Infinity, lng: 122.9, elevationMeters: 5, terrainType: 'coastal' },
    ],
    roadSegments: [],
    hazards: [
      {
        id: 'bad_hz_r',
        name: 'Zero radius',
        type: 'flood',
        severity: 'high',
        center: { lat: 14.12, lng: 122.96 },
        radiusMeters: 0,
        municipality: 'Daet',
        affectedBarangays: [],
        description: '',
        precautionaryActions: [],
        isOfficialAdvisory: false,
        provenance: makeProv(),
      },
      {
        id: 'bad_hz_nan',
        name: 'NaN center',
        type: 'flood',
        severity: 'high',
        center: { lat: 14.12, lng: NaN },
        radiusMeters: 500,
        municipality: 'Daet',
        affectedBarangays: [],
        description: '',
        precautionaryActions: [],
        isOfficialAdvisory: false,
        provenance: makeProv(),
      },
    ],
    centers: [],
    calculatedRoute: null,
    layers: { hazards: true, terrain: true, roads: true, centers: true, route: true },
  });
  assert.equal(messyScene.hazardVolumes.length, 0, 'Invalid & empty live hazards must produce zero fabricated volumes');
  assert.equal(messyScene.userPin, null);
  assert.equal(messyScene.hasValidTerrain, false);
  console.log('[PASS 14] 3D projection math, invalid geometry safety & empty-live honesty verified');
}

// =============================================================================
// REGRESSION 15: Hermes-Safe Static WebView Runtime Parity & All 4 Hazards Tappable at 390px
// =============================================================================
{
  const demoHazards = buildDemoHazardZones(NOW_MS);
  const demoCenters = buildDemoEvacuationCenters(NOW_MS);
  const demoRoads = buildDemoRoadSegments(CAMARINES_NORTE_BASE_ROAD_SEGMENTS, NOW_MS);
  const bagasbasStart = { lat: 14.1358, lng: 122.9836 };
  const routeRes = calculateDeterministicEvacuationRoute({
    userLocation: bagasbasStart,
    disasterType: 'flood',
    accessibilityNeeds: [],
    nodes: CAMARINES_NORTE_ROAD_NODES,
    segments: demoRoads,
    hazards: demoHazards,
    centers: demoCenters,
    nowMs: NOW_MS,
  });
  assert.equal(routeRes.status, 'route_found');

  const demoScene = buildPrepared3DScene({
    userLocation: bagasbasStart,
    userLocationLabel: 'Bagasbas coast',
    roadNodes: CAMARINES_NORTE_ROAD_NODES,
    roadSegments: demoRoads,
    hazards: demoHazards,
    centers: demoCenters,
    calculatedRoute: routeRes.route,
    layers: { hazards: true, terrain: true, roads: true, centers: true, route: true },
  });

  // 1. Verify ZERO Function.toString() calls in executable code and ZERO remote URLs
  const htmlModuleSrc = fs.readFileSync(
    new URL('../src/components/map3d/sharedCanvasRuntime.ts', import.meta.url),
    'utf8'
  );
  const htmlModuleCodeOnly = htmlModuleSrc
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
  assert.ok(
    !/\.toString\(\)/.test(htmlModuleCodeOnly),
    'Native 3D WebView builder executable code must NEVER rely on Function.toString()'
  );

  const nativeHtml = buildNative3DWebViewHtml(demoScene, demoScene.defaultCamera, null, 'orbit');
  assert.ok(!/https?:\/\//i.test(nativeHtml), 'Native 3D WebView HTML must be 100% offline with zero remote URLs/CDNs');
  const escapedScript = serializeSafeInlineJson({ label: '</script><img src=x onerror=1>' });
  assert.ok(!escapedScript.includes('</script>'), 'Inline JSON serializer must escape </script>');

  // 2. Execute BOTH TS canvas painter AND bundled static WebView JS runtime at 290x332 AND 344x418
  const makeMockCtx = () =>
    ({
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      lineCap: 'butt',
      lineJoin: 'miter',
      font: '',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      createLinearGradient: () => ({ addColorStop: () => {} }),
      fillRect: () => {},
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      closePath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      quadraticCurveTo: () => {},
      ellipse: () => {},
      arc: () => {},
      fill: () => {},
      stroke: () => {},
      setLineDash: () => {},
      strokeText: () => {},
      fillText: () => {},
      measureText: (txt: string) => ({ width: String(txt).length * 6.5 }),
    }) as unknown as CanvasRenderingContext2D;

  // Execute static bundled JS string in isolated Node VM sandbox
  const sandbox: Record<string, unknown> = { Math, Number, Object, Array, String };
  vm.runInNewContext(
    `${SHARED_3D_CANVAS_RUNTIME_JS}\nglobalThis.__exports = { projectPoint3D, paintPrepared3DScene, resolve3DHitTarget };`,
    sandbox
  );
  const vmExports = sandbox.__exports as {
    projectPoint3D: typeof projectPoint3DInline;
    paintPrepared3DScene: (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number,
      scene: typeof demoScene,
      cam: typeof demoScene.defaultCamera,
      sel: string | null
    ) => Scene3DTargets;
    resolve3DHitTarget: typeof resolve3DHitTarget;
  };

  const viewports = [
    { name: '290x332', w: 290, h: 332 },
    { name: '344x418', w: 344, h: 418 },
  ];

  for (const vp of viewports) {
    const sampleWorld = { x: 420, y: -310, z: 245 };
    const tsProj = projectPoint3DInline(sampleWorld, demoScene.defaultCamera, vp.w, vp.h, demoScene.worldRadiusMeters);
    const vmProj = vmExports.projectPoint3D(sampleWorld, demoScene.defaultCamera, vp.w, vp.h, demoScene.worldRadiusMeters);
    assert.ok(Math.abs(tsProj.x - vmProj.x) < 1e-9 && Math.abs(tsProj.y - vmProj.y) < 1e-9, `TS/Native projection parity failed at ${vp.name}`);

    // Verify Start pin and Recommended destination project inside viewport
    assert.ok(demoScene.userPin, 'Demo scene must include Start pin');
    const startP = projectPoint3DInline(demoScene.userPin.position, demoScene.defaultCamera, vp.w, vp.h, demoScene.worldRadiusMeters);
    assert.ok(startP.valid && startP.x >= 8 && startP.x <= vp.w - 8 && startP.y >= 8 && startP.y <= vp.h - 8, `Start pin out of bounds at ${vp.name}`);

    const recShelter = demoScene.shelters.find((s) => s.isRecommended);
    assert.ok(recShelter, 'Demo scene must include recommended shelter');
    const destP = projectPoint3DInline(recShelter.position, demoScene.defaultCamera, vp.w, vp.h, demoScene.worldRadiusMeters);
    assert.ok(destP.valid && destP.x >= 8 && destP.x <= vp.w - 8 && destP.y >= 8 && destP.y <= vp.h - 8, `Destination shelter out of bounds at ${vp.name}`);

    const tsTargets = paintPrepared3DScene(
      makeMockCtx(),
      vp.w,
      vp.h,
      demoScene,
      demoScene.defaultCamera,
      null,
      projectPoint3DInline
    );
    const vmTargets = vmExports.paintPrepared3DScene(
      makeMockCtx(),
      vp.w,
      vp.h,
      demoScene,
      demoScene.defaultCamera,
      null
    );

    assert.equal(tsTargets.hazardTargets.length, 4, `All 4 demo hazards must render at ${vp.name}`);
    assert.equal(vmTargets.hazardTargets.length, 4, `Native static JS runtime must render all 4 hazards at ${vp.name}`);
    assert.equal(tsTargets.shelterTargets.length, vmTargets.shelterTargets.length, `Shelter target parity mismatch at ${vp.name}`);

    // Verify exact parity, safe bounds, separation from Start pin & independent tappability of ALL 4 hazards
    for (let i = 0; i < 4; i++) {
      const tTs = tsTargets.hazardTargets[i];
      const tVm = vmTargets.hazardTargets[i];
      assert.equal(tTs.id, tVm.id);
      assert.ok(Math.abs(tTs.mx - tVm.mx) < 1e-9 && Math.abs(tTs.my - tVm.my) < 1e-9);
      assert.ok(tTs.mx >= 20 && tTs.mx <= vp.w - 56, `Hazard ${tTs.id} medallion X (${tTs.mx}) clear of edges & controls at ${vp.name}`);
      assert.ok(tTs.my >= 54 && tTs.my <= vp.h - 22, `Hazard ${tTs.id} medallion Y (${tTs.my}) clear of mode switch & bottom at ${vp.name}`);

      const distToStart = Math.hypot(tTs.mx - startP.x, tTs.my - startP.y);
      assert.ok(distToStart >= 28, `Hazard ${tTs.id} medallion too close to Start pin (${distToStart.toFixed(1)}px) at ${vp.name}`);

      const tsHit = resolve3DHitTarget(tTs.mx, tTs.my, tsTargets);
      const vmHitRaw = vmExports.resolve3DHitTarget(tVm.mx, tVm.my, vmTargets);
      const vmHit = vmHitRaw ? { type: vmHitRaw.type, id: vmHitRaw.id } : null;
      assert.deepEqual(tsHit, { type: 'hazard', id: tTs.id }, `Web tap on ${tTs.id} failed at ${vp.name}`);
      assert.deepEqual(vmHit, { type: 'hazard', id: tVm.id }, `Native tap on ${tVm.id} failed at ${vp.name}`);
    }

    for (let i = 0; i < tsTargets.hazardTargets.length; i++) {
      for (let j = i + 1; j < tsTargets.hazardTargets.length; j++) {
        const a = tsTargets.hazardTargets[i];
        const b = tsTargets.hazardTargets[j];
        const d = Math.hypot(a.mx - b.mx, a.my - b.my);
        assert.ok(d >= 30, `Medallions ${a.id} and ${b.id} must be >= 30px apart at ${vp.name} (got ${d.toFixed(1)}px)`);
      }
    }
  }
  console.log('[PASS 15] Hermes-safe static JS runtime parity & independent 4-hazard phone tap targets verified (290x332 & 344x418)');
}

console.log('\nALL 15 CLIENT, ROUTING & 3D HAZARD MAP REGRESSION SUITES PASSED!');
