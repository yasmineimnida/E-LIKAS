import type {
  AccessibilityNeed,
  AlternativeShelterEvaluation,
  CalculatedRoute,
  CivilianAlert,
  DeterministicRouteOutcome,
  DisasterType,
  EvacuationCenter,
  GeoPoint,
  HazardZone,
  ProvenanceMetadata,
  RoadNode,
  RoadSegment,
  RouteChangeAssessment,
  RouteStep,
} from '../types/models';

const EARTH_RADIUS_KM = 6371;
/**
 * Maximum straight-line connector distance (km) from either the start point
 * OR an evacuation center to its mapped road-graph node.
 * Prevents unmapped straight lines across multi-kilometer gaps.
 */
export const MAX_CONNECTOR_DISTANCE_KM = 1.5;

/**
 * Maximum age (6 hours) before road status or shelter operational verification
 * is considered stale (cannot be reported as "low risk").
 */
export const STALE_DATA_MAX_AGE_MS = 6 * 60 * 60 * 1000;

export function isValidGeoPoint(point: GeoPoint | null | undefined): point is GeoPoint {
  if (!point) return false;
  return (
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lng) &&
    point.lat >= -90 &&
    point.lat <= 90 &&
    point.lng >= -180 &&
    point.lng <= 180
  );
}

/**
 * Unified expiry check shared by routing, route monitoring, alerts,
 * notifications, and map overlays using a single consistent clock (`nowMs`).
 */
export function isRecordExpired(
  provenance: ProvenanceMetadata | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!provenance?.expiresAt) return false;
  const expMs = Date.parse(provenance.expiresAt);
  if (!Number.isFinite(expMs)) return false;
  return expMs <= nowMs;
}

export function isTimestampStale(
  isoTimestamp: string | null | undefined,
  nowMs: number = Date.now(),
  maxAgeMs: number = STALE_DATA_MAX_AGE_MS
): boolean {
  if (!isoTimestamp) return true;
  const ts = Date.parse(isoTimestamp);
  if (!Number.isFinite(ts)) return true;
  return nowMs - ts > maxAgeMs;
}

/**
 * Single authoritative active-hazard filter used by map overlays, router,
 * route monitor, and alert panels so all subsystems agree on expired items.
 */
export function filterActiveHazards(
  hazards: HazardZone[],
  nowMs: number = Date.now()
): HazardZone[] {
  return hazards.filter(
    (h) =>
      isValidGeoPoint(h.center) &&
      Number.isFinite(h.radiusMeters) &&
      h.radiusMeters > 0 &&
      !isRecordExpired(h.provenance, nowMs)
  );
}

export function filterActiveAlerts(
  alerts: CivilianAlert[],
  nowMs: number = Date.now()
): CivilianAlert[] {
  return alerts.filter((a) => !isRecordExpired(a.provenance, nowMs));
}

export function haversineDistanceKm(a: GeoPoint, b: GeoPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Minimum distance in meters from point P to line segment AB.
 * Detects hazard intersections even when BOTH endpoints A and B lie outside the hazard zone.
 */
export function pointToSegmentDistanceMeters(
  p: GeoPoint,
  a: GeoPoint,
  b: GeoPoint
): number {
  const cosLat = Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180));
  const mPerDegLat = 111320;
  const mPerDegLng = 111320 * cosLat;

  const px = (p.lng - a.lng) * mPerDegLng;
  const py = (p.lat - a.lat) * mPerDegLat;
  const bx = (b.lng - a.lng) * mPerDegLng;
  const by = (b.lat - a.lat) * mPerDegLat;

  const lenSq = bx * bx + by * by;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, (px * bx + py * by) / lenSq));
  const projX = t * bx;
  const projY = t * by;
  const dx = px - projX;
  const dy = py - projY;
  return Math.sqrt(dx * dx + dy * dy);
}

export function segmentIntersectsHazard(
  fromNode: GeoPoint,
  toNode: GeoPoint,
  hazard: HazardZone,
  bufferMultiplier = 1.05
): { intersects: boolean; distanceMeters: number } {
  const distanceMeters = pointToSegmentDistanceMeters(hazard.center, fromNode, toNode);
  const effectiveRadius = Math.max(50, hazard.radiusMeters) * bufferMultiplier;
  return {
    intersects: distanceMeters <= effectiveRadius,
    distanceMeters,
  };
}

export function isSegmentBlocked(segment: RoadSegment): boolean {
  return (
    segment.status === 'flooded' ||
    segment.status === 'collapsed' ||
    segment.status === 'debris_blocked'
  );
}

export function validateRoadGraph(
  nodes: RoadNode[],
  segments: RoadSegment[]
): { valid: boolean; reason?: string; nodesById: Map<string, RoadNode> } {
  const nodesById = new Map<string, RoadNode>();
  if (nodes.length === 0) {
    return {
      valid: false,
      reason: 'Road network has no mapped nodes (missing road data — roads are not confirmed closed).',
      nodesById,
    };
  }
  if (segments.length === 0) {
    return {
      valid: false,
      reason:
        'No road segment data is currently available for routing (missing road network data — roads are not confirmed closed).',
      nodesById,
    };
  }
  for (const n of nodes) {
    if (!n.id || !isValidGeoPoint(n) || !Number.isFinite(n.elevationMeters)) {
      return {
        valid: false,
        reason: `Invalid road graph node geometry (${n.id || 'unnamed'}).`,
        nodesById,
      };
    }
    if (nodesById.has(n.id)) {
      return {
        valid: false,
        reason: `Duplicate road graph node ID detected (${n.id}).`,
        nodesById,
      };
    }
    nodesById.set(n.id, n);
  }
  for (const seg of segments) {
    if (!Number.isFinite(seg.distanceKm) || seg.distanceKm <= 0) {
      return {
        valid: false,
        reason: `Invalid road segment distance on "${seg.name || seg.id}".`,
        nodesById,
      };
    }
    if (seg.fromNodeId === seg.toNodeId) {
      return {
        valid: false,
        reason: `Self-looping road segment detected on "${seg.name || seg.id}".`,
        nodesById,
      };
    }
    const a = nodesById.get(seg.fromNodeId);
    const b = nodesById.get(seg.toNodeId);
    if (!a || !b) {
      return {
        valid: false,
        reason: `Road segment "${seg.name || seg.id}" references a missing endpoint node.`,
        nodesById,
      };
    }
    const directKm = haversineDistanceKm(a, b);
    // Reject grossly inconsistent edge geometry (e.g., declared 0.1km for 50km span)
    if (directKm > 0.25 && seg.distanceKm < directKm * 0.7) {
      return {
        valid: false,
        reason: `Road segment "${seg.name || seg.id}" distance (${seg.distanceKm} km) is physically shorter than straight-line endpoint separation (${directKm.toFixed(2)} km).`,
        nodesById,
      };
    }
  }
  return { valid: true, nodesById };
}

export function findNearestRoadNode(
  point: GeoPoint,
  nodes: RoadNode[]
): { node: RoadNode; distanceKm: number } | null {
  if (nodes.length === 0) return null;
  let best = nodes[0];
  let bestDist = Infinity;
  for (const node of nodes) {
    if (!isValidGeoPoint(node)) continue;
    const d = haversineDistanceKm(point, node);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return Number.isFinite(bestDist) ? { node: best, distanceKm: bestDist } : null;
}

export function classifyCenterCapacity(
  center: EvacuationCenter
): 'available' | 'full' | 'unavailable' {
  if (center.operationalStatus === 'full') return 'full';
  if (center.capacity === null || center.currentOccupancy === null) {
    return 'unavailable';
  }
  if (center.capacity <= 0 || center.currentOccupancy >= center.capacity) {
    return 'full';
  }
  return 'available';
}

function evaluateCenterUsability(
  center: EvacuationCenter,
  disasterType: DisasterType,
  nodesById: Map<string, RoadNode>
): {
  usable: boolean;
  exclusionReason?: string;
  capacityStatus: 'available' | 'full' | 'unavailable';
  endConnectorKm: number;
} {
  const capacityStatus = classifyCenterCapacity(center);

  if (!isValidGeoPoint(center)) {
    return {
      usable: false,
      exclusionReason: 'Invalid evacuation center coordinates',
      capacityStatus,
      endConnectorKm: Infinity,
    };
  }

  const targetNode = nodesById.get(center.nearestNodeId);
  if (!targetNode) {
    return {
      usable: false,
      exclusionReason: 'Center is not connected to a valid mapped road node',
      capacityStatus,
      endConnectorKm: Infinity,
    };
  }

  const endConnectorKm = haversineDistanceKm(center, targetNode);
  if (endConnectorKm > MAX_CONNECTOR_DISTANCE_KM) {
    return {
      usable: false,
      exclusionReason: `Center coordinates are ${endConnectorKm.toFixed(1)} km away from mapped road node (outside ${MAX_CONNECTOR_DISTANCE_KM} km connector limit)`,
      capacityStatus,
      endConnectorKm,
    };
  }

  if (center.operationalStatus === 'closed') {
    return {
      usable: false,
      exclusionReason: 'Marked CLOSED in last verified update',
      capacityStatus,
      endConnectorKm,
    };
  }
  if (center.operationalStatus === 'damaged') {
    return {
      usable: false,
      exclusionReason: 'Marked DAMAGED / unsafe for occupancy',
      capacityStatus,
      endConnectorKm,
    };
  }
  if (capacityStatus === 'full') {
    return {
      usable: false,
      exclusionReason:
        center.capacity !== null
          ? `Full — 0 of ${center.capacity} spaces available`
          : 'Marked FULL',
      capacityStatus,
      endConnectorKm,
    };
  }
  if (!center.equippedFor.includes(disasterType)) {
    return {
      usable: false,
      exclusionReason: `Not designated for ${disasterType.replace('_', ' ')} evacuation`,
      capacityStatus,
      endConnectorKm,
    };
  }
  return { usable: true, capacityStatus, endConnectorKm };
}

function computeAccessibilityMatchPercent(
  center: EvacuationCenter,
  needs: AccessibilityNeed[]
): number {
  if (needs.length === 0) return 100;
  let checks = 0;
  let matched = 0;

  if (needs.includes('pwd_mobility') || needs.includes('mobility_assistance')) {
    checks++;
    if (center.accessibility.pwdRamp) matched++;
  }
  if (needs.includes('chronic_illness')) {
    checks++;
    if (center.accessibility.medicalStation) matched++;
  }
  if (needs.includes('pregnant')) {
    checks++;
    if (center.accessibility.prenatalCare) matched++;
  }
  if (needs.includes('elderly')) {
    checks++;
    if (center.accessibility.elderlyPriority) matched++;
  }
  if (needs.includes('pwd_visual') || needs.includes('pwd_hearing')) {
    checks++;
    if (center.accessibility.medicalStation && center.accessibility.backupPower) matched++;
  }

  if (checks === 0) return 100;
  return Math.round((matched / checks) * 100);
}

interface EdgeCostResult {
  cost: number;
  hazardPenalty: number;
  intersectedHazards: HazardZone[];
  cautionNotes: string[];
  hasUnconfirmedOrStaleRoad: boolean;
}

function evaluateSegmentCost(
  segment: RoadSegment,
  fromNode: RoadNode,
  toNode: RoadNode,
  activeHazards: HazardZone[],
  disasterType: DisasterType,
  accessibilityNeeds: AccessibilityNeed[],
  nowMs: number
): EdgeCostResult {
  if (isSegmentBlocked(segment)) {
    return {
      cost: Infinity,
      hazardPenalty: Infinity,
      intersectedHazards: [],
      cautionNotes: [],
      hasUnconfirmedOrStaleRoad: false,
    };
  }

  let multiplier = 1.0;
  let hazardPenalty = 0;
  const intersectedHazards: HazardZone[] = [];
  const cautionNotes: string[] = [];
  const isExpiredRoad = isRecordExpired(segment.provenance, nowMs);
  const isStaleRoad =
    segment.provenance.verificationStatus === 'unverified' ||
    isExpiredRoad ||
    isTimestampStale(segment.provenance.fetchedAt, nowMs);
  const hasUnconfirmedOrStaleRoad = segment.status === 'unconfirmed' || isStaleRoad;
  if (isExpiredRoad) {
    cautionNotes.push('Road condition status has expired — verify visually');
  }

  if (segment.status === 'congested') {
    multiplier += 0.35;
    cautionNotes.push(segment.conditionNote || 'Reported traffic congestion');
  }
  if (segment.floodDepthCm !== null && segment.floodDepthCm > 0) {
    multiplier += (segment.floodDepthCm / 20) * 0.65;
    if (segment.floodDepthCm >= 15) {
      cautionNotes.push(`Reported standing water (~${segment.floodDepthCm} cm)`);
    }
  }

  for (const hz of activeHazards) {
    const check = segmentIntersectsHazard(fromNode, toNode, hz);
    if (check.intersects) {
      intersectedHazards.push(hz);
      const bufferM = Math.max(50, hz.radiusMeters) * 1.05;
      const penetration = 1 - Math.min(1, check.distanceMeters / bufferM);
      const severityWeight =
        hz.severity === 'critical'
          ? 40
          : hz.severity === 'high'
          ? 24
          : hz.severity === 'moderate'
          ? 12
          : 5;
      const matchBoost =
        hz.type === disasterType || hz.type === 'fire' || hz.type === 'storm_surge'
          ? 1.75
          : 1.0;
      hazardPenalty += (1 + penetration * 2) * severityWeight * matchBoost;
      cautionNotes.push(`Passes near ${hz.name} (${Math.round(check.distanceMeters)}m)`);
    }
  }

  const avgElev = (fromNode.elevationMeters + toNode.elevationMeters) / 2;
  if (disasterType === 'flood' || disasterType === 'typhoon' || disasterType === 'storm_surge') {
    if (avgElev < 8) {
      multiplier += 1.25;
      cautionNotes.push('Low-lying terrain (<8m elevation)');
    } else if (avgElev >= 20) {
      multiplier *= 0.88;
    }
    if (segment.isBridge) {
      multiplier += 0.9;
      cautionNotes.push('River bridge crossing');
    }
  } else if (disasterType === 'earthquake') {
    if (segment.isBridge) {
      multiplier += 2.5;
      cautionNotes.push('Bridge structure — heightened seismic risk');
    }
    if (fromNode.terrainType === 'urban_flat' && toNode.terrainType === 'urban_flat') {
      multiplier += 0.45;
    }
  } else if (disasterType === 'landslide') {
    if (
      toNode.terrainType === 'highland' &&
      Math.abs(toNode.elevationMeters - fromNode.elevationMeters) > 15
    ) {
      multiplier += 1.5;
      cautionNotes.push('Steep upland slope');
    }
  }

  const needsPaved =
    accessibilityNeeds.includes('pwd_mobility') ||
    accessibilityNeeds.includes('mobility_assistance') ||
    accessibilityNeeds.includes('elderly') ||
    accessibilityNeeds.includes('pregnant');

  if (needsPaved && !segment.pavedForWheelchair) {
    multiplier += 1.6;
    cautionNotes.push('Unpaved segment — may impede mobility aids');
  }

  return {
    cost: segment.distanceKm * multiplier + hazardPenalty,
    hazardPenalty,
    intersectedHazards,
    cautionNotes,
    hasUnconfirmedOrStaleRoad,
  };
}

interface ShortestPathResult {
  nodeIds: string[];
  segmentIds: string[];
  totalCost: number;
  totalDistanceKm: number;
  totalHazardPenalty: number;
  elevationGainMeters: number;
  steps: RouteStep[];
  intersectedHazardNames: string[];
  hasUnconfirmedOrStaleRoad: boolean;
}

function runDeterministicDijkstra(
  startNodeId: string,
  targetNodeId: string,
  nodesById: Map<string, RoadNode>,
  segments: RoadSegment[],
  activeHazards: HazardZone[],
  disasterType: DisasterType,
  accessibilityNeeds: AccessibilityNeed[],
  nowMs: number
): ShortestPathResult | null {
  if (!nodesById.has(startNodeId) || !nodesById.has(targetNodeId)) {
    return null;
  }

  const adjacency = new Map<string, { nextId: string; segment: RoadSegment }[]>();
  for (const seg of segments) {
    if (isSegmentBlocked(seg)) continue;
    if (!nodesById.has(seg.fromNodeId) || !nodesById.has(seg.toNodeId)) continue;
    if (!adjacency.has(seg.fromNodeId)) adjacency.set(seg.fromNodeId, []);
    if (!adjacency.has(seg.toNodeId)) adjacency.set(seg.toNodeId, []);
    adjacency.get(seg.fromNodeId)!.push({ nextId: seg.toNodeId, segment: seg });
    adjacency.get(seg.toNodeId)!.push({ nextId: seg.fromNodeId, segment: seg });
  }

  const dist = new Map<string, number>();
  const prevNode = new Map<string, string>();
  const prevSeg = new Map<string, RoadSegment>();
  const prevEval = new Map<string, EdgeCostResult>();
  const visited = new Set<string>();

  for (const id of nodesById.keys()) {
    dist.set(id, Infinity);
  }
  dist.set(startNodeId, 0);

  while (visited.size < nodesById.size) {
    let currentId: string | null = null;
    let smallest = Infinity;
    for (const [id, d] of dist.entries()) {
      if (!visited.has(id) && d < smallest) {
        smallest = d;
        currentId = id;
      }
    }
    if (currentId === null || smallest === Infinity) break;
    if (currentId === targetNodeId) break;
    visited.add(currentId);

    const fromNode = nodesById.get(currentId)!;
    const neighbors = adjacency.get(currentId) || [];
    for (const { nextId, segment } of neighbors) {
      if (visited.has(nextId)) continue;
      const toNode = nodesById.get(nextId);
      if (!toNode) continue;

      const evalRes = evaluateSegmentCost(
        segment,
        fromNode,
        toNode,
        activeHazards,
        disasterType,
        accessibilityNeeds,
        nowMs
      );
      if (!Number.isFinite(evalRes.cost)) continue;

      const alt = smallest + evalRes.cost;
      if (alt < (dist.get(nextId) ?? Infinity)) {
        dist.set(nextId, alt);
        prevNode.set(nextId, currentId);
        prevSeg.set(nextId, segment);
        prevEval.set(nextId, evalRes);
      }
    }
  }

  if (!Number.isFinite(dist.get(targetNodeId) ?? Infinity)) {
    return null;
  }

  const nodeIds: string[] = [];
  const segmentIds: string[] = [];
  const steps: RouteStep[] = [];
  const hazardNamesSet = new Set<string>();
  let totalDistanceKm = 0;
  let totalHazardPenalty = 0;
  let elevationGainMeters = 0;
  let hasUnconfirmedOrStaleRoad = false;

  let cur: string | undefined = targetNodeId;
  while (cur) {
    nodeIds.unshift(cur);
    const pNode = prevNode.get(cur);
    const pSeg = prevSeg.get(cur);
    const pEval = prevEval.get(cur);
    if (pNode && pSeg && pEval) {
      const fromN = nodesById.get(pNode)!;
      const toN = nodesById.get(cur)!;
      const elevDelta = toN.elevationMeters - fromN.elevationMeters;
      segmentIds.unshift(pSeg.id);
      totalDistanceKm += pSeg.distanceKm;
      totalHazardPenalty += pEval.hazardPenalty;
      if (elevDelta > 0) elevationGainMeters += elevDelta;
      if (pEval.hasUnconfirmedOrStaleRoad) hasUnconfirmedOrStaleRoad = true;
      for (const hz of pEval.intersectedHazards) {
        hazardNamesSet.add(hz.name);
      }
      steps.unshift({
        segmentId: pSeg.id,
        roadName: pSeg.name,
        fromLabel: fromN.label,
        toLabel: toN.label,
        distanceKm: pSeg.distanceKm,
        elevationChangeM: elevDelta,
        cautionNotes: pEval.cautionNotes,
      });
    }
    cur = pNode;
  }

  return {
    nodeIds,
    segmentIds,
    totalCost: dist.get(targetNodeId) ?? 0,
    totalDistanceKm,
    totalHazardPenalty,
    elevationGainMeters,
    steps,
    intersectedHazardNames: Array.from(hazardNamesSet),
    hasUnconfirmedOrStaleRoad,
  };
}

function classifyRouteRisk(
  path: ShortestPathResult,
  center: EvacuationCenter,
  isOffline: boolean,
  nowMs: number
): {
  riskLevel: 'low' | 'moderate' | 'high' | 'unconfirmed';
  centerStale: boolean;
  centerExpired: boolean;
} {
  const centerExpired = isRecordExpired(center.provenance, nowMs);
  const centerStale =
    center.operationalStatus === 'unconfirmed' ||
    centerExpired ||
    isTimestampStale(center.lastVerifiedAt ?? center.provenance.fetchedAt, nowMs);

  if (path.totalHazardPenalty >= 30 || path.intersectedHazardNames.length >= 2) {
    return { riskLevel: 'high', centerStale, centerExpired };
  }
  if (path.totalHazardPenalty > 0 || path.intersectedHazardNames.length === 1) {
    return { riskLevel: 'moderate', centerStale, centerExpired };
  }
  // Never call expired, stale, unconfirmed roads/centers, or offline routes "low risk"
  if (path.hasUnconfirmedOrStaleRoad || centerStale || isOffline) {
    return { riskLevel: 'unconfirmed', centerStale, centerExpired };
  }
  return { riskLevel: 'low', centerStale, centerExpired };
}

export interface CalculateRouteParams {
  userLocation: GeoPoint | null;
  disasterType: DisasterType;
  accessibilityNeeds: AccessibilityNeed[];
  nodes: RoadNode[];
  segments: RoadSegment[];
  hazards: HazardZone[];
  centers: EvacuationCenter[];
  preferredCenterId?: string | null;
  isOffline?: boolean;
  /** Shared clock in epoch milliseconds for deterministic testing and consistent expiry filtering. */
  nowMs?: number;
}

interface CandidateRoute {
  center: EvacuationCenter;
  path: ShortestPathResult;
  safetyRankCost: number;
  riskLevel: 'low' | 'moderate' | 'high' | 'unconfirmed';
  centerStale: boolean;
  accessMatchPercent: number;
  capacityStatus: 'available' | 'full' | 'unavailable';
  endConnectorKm: number;
}

/**
 * Deterministic Evacuation Graph Router.
 * - Rejects invalid locations, invalid graph geometry, and unmapped start/end connectors (> 1.5 km).
 * - Omits unmapped straight-line connectors from guidance polyline.
 * - Uses ONE shared expiry/staleness clock (`nowMs`).
 * - ZERO hazard-exposure allowance for preferred destinations: safety always overrides preference.
 * - Never classifies stale/unconfirmed roads or stale centers as low risk.
 */
export function calculateDeterministicEvacuationRoute(
  params: CalculateRouteParams
): DeterministicRouteOutcome {
  const {
    userLocation,
    disasterType,
    accessibilityNeeds,
    nodes,
    segments,
    hazards,
    centers,
    preferredCenterId,
    isOffline = false,
    nowMs = Date.now(),
  } = params;

  if (!isValidGeoPoint(userLocation)) {
    return {
      status: 'invalid_location',
      reason:
        'A valid GPS fix or explicitly selected manual reference location is required to compute an evacuation route.',
    };
  }

  const graphCheck = validateRoadGraph(nodes, segments);
  if (!graphCheck.valid) {
    return {
      status: 'invalid_graph',
      reason: graphCheck.reason || 'Mapped road graph geometry is invalid.',
    };
  }
  const { nodesById } = graphCheck;

  const nearest = findNearestRoadNode(userLocation, nodes);
  if (!nearest) {
    return {
      status: 'outside_coverage',
      distanceToCoverageKm: Infinity,
      reason: 'No mapped evacuation road network is loaded on this device.',
    };
  }

  if (nearest.distanceKm > MAX_CONNECTOR_DISTANCE_KM) {
    return {
      status: 'outside_coverage',
      distanceToCoverageKm: Number(nearest.distanceKm.toFixed(2)),
      reason: `Your location is ${nearest.distanceKm.toFixed(2)} km from the nearest mapped road node (limit: ${MAX_CONNECTOR_DISTANCE_KM} km). e-Likas will not draw straight-line directions across unmapped terrain.`,
    };
  }

  const activeHazards = filterActiveHazards(hazards, nowMs);
  const alternatives: AlternativeShelterEvaluation[] = [];
  const candidates: CandidateRoute[] = [];
  let usableCenterCount = 0;

  for (const center of centers) {
    const straightLineKm = isValidGeoPoint(center)
      ? haversineDistanceKm(userLocation, center)
      : Infinity;
    const accessMatchPercent = computeAccessibilityMatchPercent(center, accessibilityNeeds);
    const usability = evaluateCenterUsability(center, disasterType, nodesById);

    if (!usability.usable) {
      alternatives.push({
        center,
        eligible: false,
        exclusionReason: usability.exclusionReason,
        straightLineKm: Number.isFinite(straightLineKm)
          ? Number(straightLineKm.toFixed(2))
          : 0,
        accessibilityMatchPercent: accessMatchPercent,
        capacityStatus: usability.capacityStatus,
      });
      continue;
    }

    usableCenterCount += 1;

    const path = runDeterministicDijkstra(
      nearest.node.id,
      center.nearestNodeId,
      nodesById,
      segments,
      activeHazards,
      disasterType,
      accessibilityNeeds,
      nowMs
    );

    if (!path) {
      alternatives.push({
        center,
        eligible: false,
        exclusionReason: 'No unobstructed road path available to this evacuation center',
        straightLineKm: Number(straightLineKm.toFixed(2)),
        accessibilityMatchPercent: accessMatchPercent,
        capacityStatus: usability.capacityStatus,
      });
      continue;
    }

    const { riskLevel, centerStale } = classifyRouteRisk(path, center, isOffline, nowMs);
    const elevationBonus =
      disasterType === 'flood' || disasterType === 'storm_surge' || disasterType === 'typhoon'
        ? Math.min(1.5, center.elevationMeters / 25)
        : 0;
    const accessBonus =
      accessibilityNeeds.length > 0 ? (accessMatchPercent / 100) * 1.5 : 0;
    const knownHeadroomPenalty =
      usability.capacityStatus === 'available' &&
      center.capacity !== null &&
      center.currentOccupancy !== null
        ? (center.currentOccupancy / center.capacity) * 1.0
        : 0.4;

    const safetyRankCost =
      path.totalHazardPenalty * 100 +
      path.totalCost +
      knownHeadroomPenalty -
      elevationBonus -
      accessBonus;

    candidates.push({
      center,
      path,
      safetyRankCost,
      riskLevel,
      centerStale,
      accessMatchPercent,
      capacityStatus: usability.capacityStatus,
      endConnectorKm: usability.endConnectorKm,
    });

    alternatives.push({
      center,
      eligible: true,
      straightLineKm: Number(straightLineKm.toFixed(2)),
      routeDistanceKm: Number(path.totalDistanceKm.toFixed(2)),
      routeRiskLevel: riskLevel,
      hazardIntersectionsCount: path.intersectedHazardNames.length,
      accessibilityMatchPercent: accessMatchPercent,
      capacityStatus: usability.capacityStatus,
    });
  }

  alternatives.sort((a, b) => {
    if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
    if (a.eligible && b.eligible) {
      const hzDiff = (a.hazardIntersectionsCount ?? 0) - (b.hazardIntersectionsCount ?? 0);
      if (hzDiff !== 0) return hzDiff;
      return (a.routeDistanceKm ?? Infinity) - (b.routeDistanceKm ?? Infinity);
    }
    return a.straightLineKm - b.straightLineKm;
  });

  if (usableCenterCount === 0) {
    return {
      status: 'no_usable_center',
      reason:
        centers.length === 0
          ? 'No evacuation center records are currently available in this data mode.'
          : `No open mapped evacuation centers designated for ${disasterType.replace('_', ' ')} evacuation are currently available.`,
      alternatives,
    };
  }

  if (candidates.length === 0) {
    return {
      status: 'no_passable_route',
      reason:
        'All mapped road routes to eligible evacuation centers are currently blocked or impassable.',
      alternatives,
    };
  }

  // Strictly prioritize lowest hazard penalty first, then lowest safetyRankCost
  candidates.sort((a, b) => {
    if (a.path.totalHazardPenalty !== b.path.totalHazardPenalty) {
      return a.path.totalHazardPenalty - b.path.totalHazardPenalty;
    }
    return a.safetyRankCost - b.safetyRankCost;
  });

  const safest = candidates[0];
  let chosen = safest;
  let preferenceOverrideWarning: string | null = null;

  // ZERO extra hazard-exposure allowance: any increase in hazard risk overrides preference!
  if (preferredCenterId) {
    const preferred = candidates.find((c) => c.center.id === preferredCenterId);
    if (preferred) {
      const increasesHazardRisk =
        preferred.path.totalHazardPenalty > safest.path.totalHazardPenalty ||
        preferred.path.intersectedHazardNames.length >
          safest.path.intersectedHazardNames.length;

      if (!increasesHazardRisk) {
        chosen = preferred;
      } else {
        preferenceOverrideWarning = `Preferred destination "${preferred.center.name}" was overridden because its path increases hazard risk (${preferred.path.intersectedHazardNames.join(', ')}) compared to safer route "${safest.center.name}".`;
      }
    }
  }

  const {
    center,
    path,
    riskLevel,
    centerStale,
    accessMatchPercent,
    capacityStatus,
    endConnectorKm,
  } = chosen;

  // Mapped road-graph polyline ONLY — omit unmapped straight-line connectors!
  const polyline: GeoPoint[] = path.nodeIds
    .map((nid) => nodesById.get(nid))
    .filter((n): n is RoadNode => Boolean(n))
    .map((n) => ({ lat: n.lat, lng: n.lng }));

  const totalDistanceKm = Number(path.totalDistanceKm.toFixed(2));
  const walkSpeedKmh =
    accessibilityNeeds.includes('pwd_mobility') ||
    accessibilityNeeds.includes('mobility_assistance') ||
    accessibilityNeeds.includes('elderly')
      ? 3.0
      : 4.5;
  const estimatedWalkMinutes = Math.max(1, Math.round((totalDistanceKm / walkSpeedKmh) * 60));
  const estimatedVehicleMinutes = Math.max(1, Math.round((totalDistanceKm / 22) * 60));

  const avoidedHazardNames = activeHazards
    .filter((hz) => !path.intersectedHazardNames.includes(hz.name))
    .map((hz) => hz.name);

  const avoidedBlockedRoadNames = segments
    .filter((s) => isSegmentBlocked(s))
    .map((s) => `${s.name} (${s.status.replace('_', ' ')})`);

  const deterministicExplanation: string[] = [
    `Deterministic graph router selected ${center.name} (${center.elevationMeters}m elevation, ${totalDistanceKm} km mapped road distance) for ${disasterType.replace('_', ' ')} conditions.`,
  ];

  if (preferenceOverrideWarning) {
    deterministicExplanation.push(preferenceOverrideWarning);
  }
  if (avoidedHazardNames.length > 0) {
    deterministicExplanation.push(
      `Avoided ${avoidedHazardNames.length} active hazard area(s): ${avoidedHazardNames.slice(0, 2).join(', ')}.`
    );
  }
  if (avoidedBlockedRoadNames.length > 0) {
    deterministicExplanation.push(
      `Bypassed ${avoidedBlockedRoadNames.length} verified blocked road segment(s): ${avoidedBlockedRoadNames.slice(0, 2).join(', ')}.`
    );
  }
  if (accessibilityNeeds.length > 0) {
    deterministicExplanation.push(
      `Accessibility alignment: ${accessMatchPercent}% match for your declared safety needs.`
    );
  }

  const uncertaintyNotes: string[] = [];
  if (isOffline) {
    uncertaintyNotes.push(
      'Computed offline using cached map topology and last retrieved advisories. Live hazard updates and road closures cannot be checked while offline.'
    );
  }
  if (path.hasUnconfirmedOrStaleRoad) {
    uncertaintyNotes.push(
      'One or more road segments along this route have expired, stale, or unconfirmed condition data — exercise visual caution.'
    );
  }
  if (centerStale) {
    uncertaintyNotes.push(
      'Operational status verification for this evacuation center is expired, stale, or unconfirmed.'
    );
  }
  if (capacityStatus === 'unavailable') {
    uncertaintyNotes.push(
      'Capacity information unavailable for this evacuation center — confirm space upon arrival.'
    );
  }
  if (path.intersectedHazardNames.length > 0) {
    uncertaintyNotes.push(
      `Route passes near flagged hazard area(s): ${path.intersectedHazardNames.join(', ')}. No completely hazard-free mapped corridor was available.`
    );
  }
  if (nearest.distanceKm > 0.1) {
    uncertaintyNotes.push(
      `First ${nearest.distanceKm.toFixed(2)} km approach to "${nearest.node.label}" is unmapped local access and omitted from road directions.`
    );
  }

  return {
    status: 'route_found',
    route: {
      engineType: 'deterministic_graph_router',
      targetCenter: center,
      startPoint: userLocation,
      startNode: nearest.node,
      startConnectorDistanceKm: Number(nearest.distanceKm.toFixed(2)),
      endConnectorDistanceKm: Number(endConnectorKm.toFixed(2)),
      nodeIds: path.nodeIds,
      segmentIds: path.segmentIds,
      polyline,
      steps: path.steps,
      totalDistanceKm,
      estimatedWalkMinutes,
      estimatedVehicleMinutes,
      elevationGainMeters: path.elevationGainMeters,
      riskLevel,
      hazardIntersectionsCount: path.intersectedHazardNames.length,
      totalHazardPenalty: Number(path.totalHazardPenalty.toFixed(2)),
      intersectedHazardNames: path.intersectedHazardNames,
      avoidedHazardNames,
      avoidedBlockedRoadNames,
      deterministicExplanation,
      uncertaintyNotes,
      disasterContext: disasterType,
      computedOffline: isOffline,
      computedAt: new Date(nowMs).toISOString(),
      alternatives,
    },
  };
}

/**
 * Monitors an active previous route against updated hazards, road conditions, and shelter statuses.
 * - Uses the SAME `nowMs` clock and `filterActiveHazards()` filter as the route planner.
 * - Flags removed/missing edges as unconfirmed coverage (NOT as verified road closures!)
 *   and attempts to compute a valid alternative route.
 * - Preserves destination when feasible without adding hazard risk; makes any destination change explicit.
 */
export function evaluateRouteAgainstUpdates(
  previousRoute: CalculatedRoute,
  params: Omit<CalculateRouteParams, 'preferredCenterId'>
): RouteChangeAssessment {
  const nowMs = params.nowMs ?? Date.now();
  const nodesById = new Map(params.nodes.map((n) => [n.id, n]));
  const segmentsById = new Map(params.segments.map((s) => [s.id, s]));
  const activeHazards = filterActiveHazards(params.hazards, nowMs);
  const reasons: string[] = [];

  // 1. Check previous destination usability
  const updatedCenter = params.centers.find((c) => c.id === previousRoute.targetCenter.id);
  let previousDestUsable = true;
  if (!updatedCenter) {
    previousDestUsable = false;
    reasons.push(`Previous destination "${previousRoute.targetCenter.name}" is no longer listed.`);
  } else {
    const usability = evaluateCenterUsability(updatedCenter, params.disasterType, nodesById);
    if (!usability.usable) {
      previousDestUsable = false;
      reasons.push(
        `Previous destination "${updatedCenter.name}" is no longer suitable: ${usability.exclusionReason}.`
      );
    }
  }

  // 2. Check each segment of the previous active path for missing coverage, verified blocks, or NEW active hazards
  const prevIntersected = new Set(previousRoute.intersectedHazardNames);
  const stepsById = new Map(previousRoute.steps.map((st) => [st.segmentId, st]));

  for (const segId of previousRoute.segmentIds) {
    const seg = segmentsById.get(segId);
    const prevStep = stepsById.get(segId);
    if (!seg) {
      reasons.push(
        `Mapped coverage for "${prevStep?.roadName || segId}" is missing from the updated dataset (condition uncertain — not confirmed closed).`
      );
      continue;
    }
    if (isSegmentBlocked(seg)) {
      reasons.push(
        `Verified road closure on "${seg.name}" (${seg.status.replace('_', ' ')}).`
      );
      continue;
    }
    const fromN = nodesById.get(seg.fromNodeId);
    const toN = nodesById.get(seg.toNodeId);
    if (!fromN || !toN) {
      reasons.push(
        `Endpoint geometry for "${seg.name}" is missing from the updated road graph (coverage uncertain).`
      );
      continue;
    }

    for (const hz of activeHazards) {
      const hit = segmentIntersectsHazard(fromN, toN, hz);
      if (hit.intersects && !prevIntersected.has(hz.name)) {
        reasons.push(
          `Active hazard "${hz.name}" intersects route segment "${seg.name}" (closest approach: ${Math.round(hit.distanceMeters)}m).`
        );
      }
    }
  }

  if (reasons.length === 0) {
    return {
      status: 'unchanged',
      reasons: [],
      previousDestinationName: previousRoute.targetCenter.name,
      newDestinationName: previousRoute.targetCenter.name,
      destinationChangedExplicitly: false,
      previousRoute,
      newRoute: previousRoute,
      evaluatedAt: new Date(nowMs).toISOString(),
    };
  }

  const recalcOutcome = calculateDeterministicEvacuationRoute({
    ...params,
    nowMs,
    preferredCenterId: previousDestUsable ? previousRoute.targetCenter.id : null,
  });

  if (recalcOutcome.status !== 'route_found') {
    return {
      status: 'no_safe_alternative',
      reasons,
      previousDestinationName: previousRoute.targetCenter.name,
      newDestinationName: null,
      destinationChangedExplicitly: false,
      previousRoute,
      newRoute: null,
      uncertaintyWarning:
        recalcOutcome.reason ||
        'No unobstructed mapped alternative route could be confirmed. Seek immediate safe ground and follow official local emergency advisories.',
      evaluatedAt: new Date(nowMs).toISOString(),
    };
  }

  const newRoute = recalcOutcome.route;
  const sameDest = newRoute.targetCenter.id === previousRoute.targetCenter.id;

  const uncertaintyWarning =
    newRoute.riskLevel === 'high' || newRoute.riskLevel === 'unconfirmed'
      ? newRoute.uncertaintyNotes[0] ||
        `Alternative route carries ${newRoute.riskLevel.toUpperCase()} risk — verify conditions visually.`
      : undefined;

  return {
    status: sameDest ? 'rerouted_same_destination' : 'destination_changed',
    reasons,
    previousDestinationName: previousRoute.targetCenter.name,
    newDestinationName: newRoute.targetCenter.name,
    destinationChangedExplicitly: !sameDest,
    previousRoute,
    newRoute,
    uncertaintyWarning,
    evaluatedAt: new Date(nowMs).toISOString(),
  };
}
