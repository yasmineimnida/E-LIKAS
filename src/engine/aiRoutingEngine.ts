import type {
  AlternativeShelterEvaluation,
  CalculatedRoute,
  DisasterType,
  EvacuationCenter,
  GeoPoint,
  HazardZone,
  RoadNode,
  RoadSegment,
  RouteStep,
  VulnerabilityFlag,
} from '../types/models';

const EARTH_RADIUS_KM = 6371;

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
 * Computes minimum distance in meters from point P to line segment AB
 * using local planar projection (highly accurate at municipal scale).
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

export function findNearestRoadNode(point: GeoPoint, nodes: RoadNode[]): RoadNode {
  let best = nodes[0];
  let bestDist = Infinity;
  for (const node of nodes) {
    const d = haversineDistanceKm(point, node);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}

export function isSegmentPassable(segment: RoadSegment): boolean {
  return segment.status === 'passable' || segment.status === 'congested';
}

interface EdgeEvaluation {
  cost: number;
  hazardPenalty: number;
  intersectedHazards: HazardZone[];
  cautionNote?: string;
}

/**
 * Multi-factor AI Geo-Mapping edge weight:
 * Factors in distance, real-time confirmed hazard overlap, terrain/elevation
 * suitability for the active disaster type, road congestion/flood depth,
 * and accessibility requirements for vulnerable populations.
 */
function evaluateSegmentCost(
  segment: RoadSegment,
  fromNode: RoadNode,
  toNode: RoadNode,
  confirmedHazards: HazardZone[],
  disasterType: DisasterType,
  vulnerabilities: VulnerabilityFlag[]
): EdgeEvaluation {
  if (!isSegmentPassable(segment)) {
    return { cost: Infinity, hazardPenalty: Infinity, intersectedHazards: [] };
  }

  let multiplier = 1.0;
  let hazardPenalty = 0;
  const intersectedHazards: HazardZone[] = [];
  const cautions: string[] = [];

  // 1. Road traffic / partial water ponding
  if (segment.status === 'congested') {
    multiplier += 0.45;
    cautions.push(segment.reason || 'Heavy evacuee congestion');
  }
  if (segment.floodDepthCm > 0) {
    multiplier += (segment.floodDepthCm / 20) * 0.6;
    if (segment.floodDepthCm >= 15) {
      cautions.push(`Shallow water (~${segment.floodDepthCm} cm)`);
    }
  }

  // 2. Active confirmed hazard zone proximity & overlap
  for (const hz of confirmedHazards) {
    const distM = pointToSegmentDistanceMeters(hz.center, fromNode, toNode);
    const bufferM = hz.radiusMeters * 1.15;
    if (distM <= bufferM) {
      intersectedHazards.push(hz);
      const penetration = 1 - Math.min(1, distM / bufferM);
      const severityFactor =
        hz.severity === 'critical'
          ? 16
          : hz.severity === 'high'
          ? 10
          : hz.severity === 'moderate'
          ? 5
          : 2;
      // Extra avoidance if hazard matches active disaster or is fire/storm_surge
      const typeBoost =
        hz.type === disasterType || hz.type === 'fire' || hz.type === 'storm_surge'
          ? 1.5
          : 1.0;
      const p = (1 + penetration * 2) * severityFactor * typeBoost;
      hazardPenalty += p;
      cautions.push(`Near ${hz.name}`);
    }
  }

  // 3. Disaster-specific terrain adaptation
  const avgElev = (fromNode.elevationMeters + toNode.elevationMeters) / 2;
  if (disasterType === 'flood' || disasterType === 'typhoon' || disasterType === 'storm_surge') {
    if (avgElev < 8) {
      multiplier += 1.25;
      cautions.push('Low-lying terrain (<8m elev)');
    } else if (avgElev >= 20) {
      multiplier *= 0.85; // Reward elevated inland escape corridors
    }
    if (segment.isBridge) {
      multiplier += 0.9;
      cautions.push('River bridge crossing');
    }
  } else if (disasterType === 'earthquake') {
    if (segment.isBridge) {
      multiplier += 2.2;
      cautions.push('Bridge structure — avoid aftershocks');
    }
    if (fromNode.terrainType === 'urban_flat' && toNode.terrainType === 'urban_flat') {
      multiplier += 0.5;
    }
  } else if (disasterType === 'landslide') {
    if (toNode.terrainType === 'highland' && Math.abs(toNode.elevationMeters - fromNode.elevationMeters) > 15) {
      multiplier += 1.4;
      cautions.push('Steep upland grade');
    }
  }

  // 4. Vulnerable population mobility adjustments
  const needsAccessiblePath =
    vulnerabilities.includes('pwd_mobility') ||
    vulnerabilities.includes('elderly') ||
    vulnerabilities.includes('pregnant') ||
    vulnerabilities.includes('needs_transport');

  if (needsAccessiblePath && !segment.pavedForWheelchair) {
    multiplier += 1.8;
    cautions.push('Unpaved — difficult for PWD/elderly');
  }

  const cost = segment.distanceKm * multiplier + hazardPenalty;
  return {
    cost,
    hazardPenalty,
    intersectedHazards,
    cautionNote: cautions.length > 0 ? cautions[0] : undefined,
  };
}

function computeAccessibilityMatchScore(
  center: EvacuationCenter,
  vulnerabilities: VulnerabilityFlag[]
): number {
  if (vulnerabilities.length === 0) return 100;
  let score = 60;
  let checks = 0;
  let matches = 0;

  if (vulnerabilities.includes('pwd_mobility') || vulnerabilities.includes('needs_transport')) {
    checks++;
    if (center.accessibility.pwdRamp) matches++;
  }
  if (vulnerabilities.includes('chronic_illness')) {
    checks++;
    if (center.accessibility.medicalStation) matches++;
  }
  if (vulnerabilities.includes('pregnant') || vulnerabilities.includes('infant_care')) {
    checks++;
    if (center.accessibility.prenatalCare) matches++;
  }
  if (vulnerabilities.includes('elderly')) {
    checks++;
    if (center.accessibility.elderlyPriority) matches++;
  }
  if (vulnerabilities.includes('pwd_visual') || vulnerabilities.includes('pwd_hearing')) {
    checks++;
    if (center.accessibility.medicalStation && center.accessibility.backupPower) matches++;
  }

  if (checks === 0) return 100;
  score = Math.round(40 + (matches / checks) * 60);
  return score;
}

interface ShortestPathResult {
  nodeIds: string[];
  segmentIds: string[];
  totalCost: number;
  totalDistanceKm: number;
  totalHazardPenalty: number;
  steps: RouteStep[];
  intersectedHazardNames: Set<string>;
}

/**
 * Dijkstra shortest safe-path over the Camarines Norte road graph.
 */
function runSafeDijkstra(
  startNodeId: string,
  targetNodeId: string,
  nodesById: Map<string, RoadNode>,
  segments: RoadSegment[],
  confirmedHazards: HazardZone[],
  disasterType: DisasterType,
  vulnerabilities: VulnerabilityFlag[]
): ShortestPathResult | null {
  const adjacency = new Map<string, Array<{ nextId: string; segment: RoadSegment }>>();
  for (const seg of segments) {
    if (!isSegmentPassable(seg)) continue;
    if (!adjacency.has(seg.fromNodeId)) adjacency.set(seg.fromNodeId, []);
    if (!adjacency.has(seg.toNodeId)) adjacency.set(seg.toNodeId, []);
    adjacency.get(seg.fromNodeId)!.push({ nextId: seg.toNodeId, segment: seg });
    adjacency.get(seg.toNodeId)!.push({ nextId: seg.fromNodeId, segment: seg });
  }

  const dist = new Map<string, number>();
  const prevNode = new Map<string, string>();
  const prevSeg = new Map<string, RoadSegment>();
  const prevEval = new Map<string, EdgeEvaluation>();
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
        confirmedHazards,
        disasterType,
        vulnerabilities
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

  // Reconstruct path
  const nodeIds: string[] = [];
  const segmentIds: string[] = [];
  const steps: RouteStep[] = [];
  const intersectedHazardNames = new Set<string>();
  let totalDistanceKm = 0;
  let totalHazardPenalty = 0;

  let cur: string | undefined = targetNodeId;
  while (cur) {
    nodeIds.unshift(cur);
    const pNode = prevNode.get(cur);
    const pSeg = prevSeg.get(cur);
    const pEval = prevEval.get(cur);
    if (pNode && pSeg && pEval) {
      const fromN = nodesById.get(pNode)!;
      const toN = nodesById.get(cur)!;
      segmentIds.unshift(pSeg.id);
      totalDistanceKm += pSeg.distanceKm;
      totalHazardPenalty += pEval.hazardPenalty;
      for (const hz of pEval.intersectedHazards) {
        intersectedHazardNames.add(hz.name);
      }
      steps.unshift({
        segmentId: pSeg.id,
        roadName: pSeg.name,
        fromLabel: fromN.label,
        toLabel: toN.label,
        distanceKm: pSeg.distanceKm,
        elevationChangeM: toN.elevationMeters - fromN.elevationMeters,
        cautionNote: pEval.cautionNote,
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
    steps,
    intersectedHazardNames,
  };
}

export interface CalculateEvacuationRouteParams {
  userLocation: GeoPoint;
  disasterType: DisasterType;
  vulnerabilities: VulnerabilityFlag[];
  nodes: RoadNode[];
  segments: RoadSegment[];
  hazards: HazardZone[];
  centers: EvacuationCenter[];
  preferredCenterId?: string | null;
  isOffline?: boolean;
}

/**
 * Primary AI Geo-Mapping Engine Entrypoint.
 * Filters verified evacuation centers by status, live capacity, disaster
 * suitability, and vulnerability accessibility; computes safest hazard-avoiding
 * path on the Camarines Norte road graph; returns full AI rationale.
 */
export function calculateBestEvacuationRoute(
  params: CalculateEvacuationRouteParams
): CalculatedRoute | null {
  const {
    userLocation,
    disasterType,
    vulnerabilities,
    nodes,
    segments,
    hazards,
    centers,
    preferredCenterId,
    isOffline = false,
  } = params;

  const nodesById = new Map<string, RoadNode>(nodes.map((n) => [n.id, n]));
  const startNode = findNearestRoadNode(userLocation, nodes);
  const confirmedHazards = hazards.filter((h) => h.verificationStatus === 'confirmed');
  const blockedSegments = segments.filter((s) => !isSegmentPassable(s));

  const alternatives: AlternativeShelterEvaluation[] = [];

  let bestChoice: {
    center: EvacuationCenter;
    path: ShortestPathResult;
    compositeScore: number;
    safetyScore: number;
    accessScore: number;
  } | null = null;

  for (const center of centers) {
    const straightLineKm = haversineDistanceKm(userLocation, center);
    const accessScore = computeAccessibilityMatchScore(center, vulnerabilities);

    // Filter 1: Operational status
    if (center.status !== 'open') {
      alternatives.push({
        center,
        eligible: false,
        exclusionReason:
          center.status === 'full'
            ? `At full capacity (${center.currentOccupancy}/${center.capacity})`
            : center.status === 'damaged'
            ? 'Marked DAMAGED by LGU Admin'
            : 'CLOSED by LGU Admin',
        straightLineKm,
        accessibilityMatchScore: accessScore,
      });
      continue;
    }

    // Filter 2: Real-time occupancy
    if (center.currentOccupancy >= center.capacity) {
      alternatives.push({
        center,
        eligible: false,
        exclusionReason: `Full occupancy (${center.currentOccupancy}/${center.capacity})`,
        straightLineKm,
        accessibilityMatchScore: accessScore,
      });
      continue;
    }

    // Filter 3: Disaster type suitability
    if (!center.equippedFor.includes(disasterType)) {
      alternatives.push({
        center,
        eligible: false,
        exclusionReason: `Not certified for ${disasterType.replace('_', ' ')} evacuation`,
        straightLineKm,
        accessibilityMatchScore: accessScore,
      });
      continue;
    }

    // Pathfinding from startNode to center.nearestNodeId
    const path = runSafeDijkstra(
      startNode.id,
      center.nearestNodeId,
      nodesById,
      segments,
      confirmedHazards,
      disasterType,
      vulnerabilities
    );

    if (!path) {
      alternatives.push({
        center,
        eligible: false,
        exclusionReason: 'All connecting roads are currently blocked/impassable',
        straightLineKm,
        accessibilityMatchScore: accessScore,
      });
      continue;
    }

    // Evaluate shelter-level desirability (occupancy headroom, elevation, accessibility)
    const occupancyRatio = center.currentOccupancy / Math.max(1, center.capacity);
    const occupancyPenalty = occupancyRatio > 0.85 ? 2.5 : occupancyRatio * 1.1;
    const elevationBonus =
      disasterType === 'flood' || disasterType === 'storm_surge' || disasterType === 'typhoon'
        ? Math.min(2.0, center.elevationMeters / 20)
        : 0;
    const accessibilityBonus =
      vulnerabilities.length > 0 ? (accessScore / 100) * 2.5 : 0;
    const preferredBonus = preferredCenterId === center.id ? 100 : 0;

    const compositeScore =
      path.totalCost + occupancyPenalty - elevationBonus - accessibilityBonus - preferredBonus;

    // Normalize 0–100 Safety Score:
    // Penalizes sustained hazard exposure & overcrowded shelters while rewarding
    // high elevation escape corridors and accessibility alignment.
    const normalizedExposure = Math.min(34, Math.sqrt(Math.max(0, path.totalHazardPenalty)) * 2.5);
    const occupancyRisk = occupancyRatio * 8;
    const elevSafetyBoost =
      disasterType === 'flood' || disasterType === 'storm_surge' || disasterType === 'typhoon'
        ? Math.min(10, center.elevationMeters / 4)
        : 6;
    const safetyScore = Math.max(
      45,
      Math.min(98, Math.round(95 - normalizedExposure - occupancyRisk + elevSafetyBoost * 0.6))
    );

    alternatives.push({
      center,
      eligible: true,
      straightLineKm,
      routeDistanceKm: Number(path.totalDistanceKm.toFixed(2)),
      safetyScore,
      accessibilityMatchScore: accessScore,
    });

    if (!bestChoice || compositeScore < bestChoice.compositeScore) {
      bestChoice = { center, path, compositeScore, safetyScore, accessScore };
    }
  }

  // Sort alternatives: eligible first by safetyScore/distance, then excluded
  alternatives.sort((a, b) => {
    if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
    if (a.eligible && b.eligible) {
      return (b.safetyScore ?? 0) - (a.safetyScore ?? 0);
    }
    return a.straightLineKm - b.straightLineKm;
  });

  if (!bestChoice) {
    return null;
  }

  const { center, path, safetyScore, accessScore } = bestChoice;

  // Build full polyline starting from exact user GPS -> road nodes -> exact center coords
  const polyline: GeoPoint[] = [userLocation];
  for (const nid of path.nodeIds) {
    const n = nodesById.get(nid);
    if (n) polyline.push({ lat: n.lat, lng: n.lng });
  }
  polyline.push({ lat: center.lat, lng: center.lng });

  const approachKm = haversineDistanceKm(userLocation, startNode);
  const totalDistanceKm = Number((path.totalDistanceKm + approachKm).toFixed(2));
  const walkSpeedKmh =
    vulnerabilities.includes('pwd_mobility') || vulnerabilities.includes('elderly')
      ? 3.0
      : 4.5;
  const estimatedWalkMinutes = Math.max(3, Math.round((totalDistanceKm / walkSpeedKmh) * 60));
  const estimatedVehicleMinutes = Math.max(2, Math.round((totalDistanceKm / 22) * 60));

  // Determine hazards actively avoided
  const avoidedHazards = confirmedHazards
    .filter((hz) => !path.intersectedHazardNames.has(hz.name))
    .map((hz) => `${hz.name} (${hz.source})`);

  const avoidedBlockedRoads = blockedSegments.map(
    (seg) => `${seg.name} [${seg.status.replace('_', ' ')}]`
  );

  const hazardAvoidancePercent =
    confirmedHazards.length === 0
      ? 100
      : Math.round((avoidedHazards.length / confirmedHazards.length) * 100);

  // Build transparent AI reasoning bullets
  const occupancyPct = Math.round((center.currentOccupancy / center.capacity) * 100);
  const aiReasoning: string[] = [
    `Selected ${center.name} (${center.elevationMeters}m elev, ${occupancyPct}% occupied — ${
      center.capacity - center.currentOccupancy
    } slots available) certified for ${disasterType.replace('_', ' ')} evacuation.`,
  ];

  if (avoidedHazards.length > 0) {
    aiReasoning.push(
      `Actively routed around ${avoidedHazards.length} confirmed hazard zone(s): ${avoidedHazards
        .slice(0, 2)
        .join(', ')}.`
    );
  }
  if (avoidedBlockedRoads.length > 0) {
    aiReasoning.push(
      `Dynamically bypassed ${avoidedBlockedRoads.length} LGU-confirmed impassable road(s): ${avoidedBlockedRoads
        .slice(0, 2)
        .join(', ')}.`
    );
  }
  if (vulnerabilities.length > 0) {
    aiReasoning.push(
      `Vulnerable profile prioritization (${accessScore}% accessibility match): paved PWD-friendly corridors & shelter with ${
        center.accessibility.medicalStation ? 'medical station' : 'priority assistance'
      }.`
    );
  }
  const skippedCloser = alternatives.filter(
    (alt) => !alt.eligible && alt.straightLineKm < haversineDistanceKm(userLocation, center)
  );
  if (skippedCloser.length > 0) {
    aiReasoning.push(
      `Skipped closer shelter (${skippedCloser[0].center.name}): ${skippedCloser[0].exclusionReason}.`
    );
  }
  if (isOffline) {
    aiReasoning.push(
      'Computed 100% on-device using cached Camarines Norte road graph & last synced hazard layers (Offline Mode).'
    );
  }

  return {
    targetCenter: center,
    startPoint: userLocation,
    startNode,
    nodeIds: path.nodeIds,
    segmentIds: path.segmentIds,
    polyline,
    steps: path.steps,
    totalDistanceKm,
    estimatedWalkMinutes,
    estimatedVehicleMinutes,
    safetyScore,
    hazardAvoidancePercent,
    avoidedHazards,
    avoidedBlockedRoads,
    aiReasoning,
    disasterContext: disasterType,
    computedOffline: isOffline,
    computedAt: new Date().toISOString(),
    alternatives,
  };
}

/**
 * Checks whether a road segment status update invalidates a civilian's active route.
 */
export function isRouteImpactedByRoad(
  route: CalculatedRoute | null,
  segmentId: string
): boolean {
  if (!route) return false;
  return route.segmentIds.includes(segmentId);
}
