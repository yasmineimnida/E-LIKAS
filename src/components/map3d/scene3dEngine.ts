import type {
  CalculatedRoute,
  DisasterType,
  EvacuationCenter,
  GeoPoint,
  HazardSeverity,
  HazardZone,
  MapLayerVisibility,
  RoadNode,
  RoadSegment,
  RoadStatus,
  ShelterOperationalStatus,
} from '../../types/models';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Camera3DState {
  /** Azimuth rotation in degrees (0 = North up). */
  yawDeg: number;
  /** Tilt from horizontal in degrees (22 = low horizon, 72 = steep bird's-eye). */
  pitchDeg: number;
  /** Zoom multiplier (0.65..3.2). */
  zoom: number;
  /** Horizontal pan offset in local ENU meters (East). */
  panX: number;
  /** Vertical pan offset in local ENU meters (North). */
  panY: number;
}

export interface ProjectedPoint2D {
  x: number;
  y: number;
  depth: number;
  scale: number;
  valid: boolean;
}

export interface ClippedInterval {
  tStart: number;
  tEnd: number;
  hazardId: string;
  hazardIds: string[];
  severity: HazardSeverity;
}

export interface TerrainTriangle3D {
  a: Vec3;
  b: Vec3;
  c: Vec3;
  avgZ: number;
  isWater: boolean;
  isBeach: boolean;
  /** Directional sun lighting scalar in [0.45, 1.15]. */
  shade: number;
}

export interface TerrainSkirtQuad3D {
  topA: Vec3;
  topB: Vec3;
  botB: Vec3;
  botA: Vec3;
  shade: number;
}

export interface RoadPolyline3D {
  id: string;
  name: string;
  status: RoadStatus;
  blocked: boolean;
  inHazard: boolean;
  hazardSeverity?: HazardSeverity;
  points: Vec3[];
}

export interface HazardVolume3D {
  id: string;
  name: string;
  type: DisasterType;
  severity: HazardSeverity;
  radiusMeters: number;
  center: Vec3;
  topCenter: Vec3;
  baseRing: Vec3[];
  topRing: Vec3[];
  fillColor: string;
  wallColor: string;
  strokeColor: string;
  symbol: string;
  affectedArea: string;
  description: string;
  precautionaryActions: string[];
  sourceName: string;
  issuedAt: string;
  fetchedAt: string;
  expiresAt: string | null;
  isSampleData: boolean;
  routeImpactSummary: string;
  intersectsActiveRoute: boolean;
  routeOverlapMeters: number;
  impactedRoadCount: number;
}

export interface ShelterPin3D {
  id: string;
  name: string;
  shortLabel: string;
  status: ShelterOperationalStatus;
  isRecommended: boolean;
  elevationMeters: number;
  position: Vec3;
  color: string;
}

export interface PlaceLabel3D {
  id: string;
  label: string;
  elevationMeters: number;
  position: Vec3;
  priority: number;
}

export interface Prepared3DScene {
  originLat: number;
  originLng: number;
  verticalExaggeration: number;
  worldRadiusMeters: number;
  baseFloorZ: number;
  terrainTriangles: TerrainTriangle3D[];
  skirtQuads: TerrainSkirtQuad3D[];
  normalRoads: RoadPolyline3D[];
  hazardRoads: RoadPolyline3D[];
  normalRoute: Vec3[][];
  hazardRoute: Vec3[][];
  hazardVolumes: HazardVolume3D[];
  shelters: ShelterPin3D[];
  userPin: { position: Vec3; label: string } | null;
  placeLabels: PlaceLabel3D[];
  defaultCamera: Camera3DState;
  layers: MapLayerVisibility;
  hasValidTerrain: boolean;
}

export const DEFAULT_VERTICAL_EXAGGERATION = 16;
const METERS_PER_DEG_LAT = 111_320;

export function isFiniteGeoPoint(pt: GeoPoint | null | undefined): pt is GeoPoint {
  return Boolean(
    pt &&
      typeof pt.lat === 'number' &&
      typeof pt.lng === 'number' &&
      Number.isFinite(pt.lat) &&
      Number.isFinite(pt.lng) &&
      pt.lat >= -90 &&
      pt.lat <= 90 &&
      pt.lng >= -180 &&
      pt.lng <= 180
  );
}

/**
 * Converts (lat, lng) into local tangent-plane East/North meters relative to (originLat, originLng).
 */
export function latLngToLocalMeters(
  lat: number,
  lng: number,
  originLat: number,
  originLng: number
): { x: number; y: number } {
  const cosLat = Math.cos((originLat * Math.PI) / 180);
  const metersPerDegLng = METERS_PER_DEG_LAT * Math.max(0.1, cosLat);
  return {
    x: (lng - originLng) * metersPerDegLng,
    y: (lat - originLat) * METERS_PER_DEG_LAT,
  };
}

/**
 * Inverse mapping from local East/North meters back to approximate (lat, lng).
 */
export function localMetersToLatLng(
  x: number,
  y: number,
  originLat: number,
  originLng: number
): GeoPoint {
  const cosLat = Math.cos((originLat * Math.PI) / 180);
  const metersPerDegLng = METERS_PER_DEG_LAT * Math.max(0.1, cosLat);
  return {
    lat: originLat + y / METERS_PER_DEG_LAT,
    lng: originLng + x / metersPerDegLng,
  };
}

/**
 * Real XYZ perspective projection (yaw around Up/Z, pitch tilt around X, perspective divide).
 * Returns `valid: false` if any input or camera parameter is non-finite or behind camera plane.
 */
export function projectWorldPoint3D(
  world: Vec3,
  camera: Camera3DState,
  viewportWidth: number,
  viewportHeight: number,
  worldRadiusMeters: number
): ProjectedPoint2D {
  if (
    !Number.isFinite(world.x) ||
    !Number.isFinite(world.y) ||
    !Number.isFinite(world.z) ||
    !Number.isFinite(camera.yawDeg) ||
    !Number.isFinite(camera.pitchDeg) ||
    !Number.isFinite(camera.zoom) ||
    !Number.isFinite(camera.panX) ||
    !Number.isFinite(camera.panY) ||
    !Number.isFinite(viewportWidth) ||
    !Number.isFinite(viewportHeight) ||
    viewportWidth <= 0 ||
    viewportHeight <= 0 ||
    !Number.isFinite(worldRadiusMeters) ||
    worldRadiusMeters <= 0
  ) {
    return { x: 0, y: 0, depth: 0, scale: 0, valid: false };
  }

  const yaw = (camera.yawDeg * Math.PI) / 180;
  const clampedPitchDeg = Math.max(18, Math.min(78, camera.pitchDeg));
  const pitch = (clampedPitchDeg * Math.PI) / 180;
  const clampedZoom = Math.max(0.5, Math.min(4.0, camera.zoom));

  const dx = world.x - camera.panX;
  const dy = world.y - camera.panY;
  const dz = world.z;

  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const rx = dx * cosY - dy * sinY;
  const ry = dx * sinY + dy * cosY;

  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  // Screen vertical rises with +ry (north-away) tilted by sinP and with +dz (elevation) tilted by cosP
  const camY = ry * sinP + dz * cosP;
  // Positive depth points away from the viewer into the scene
  const camDepth = ry * cosP - dz * sinP;

  const focal = Math.max(1200, worldRadiusMeters * 2.8);
  const denom = focal + camDepth;
  if (!Number.isFinite(denom) || denom <= focal * 0.15) {
    return { x: 0, y: 0, depth: camDepth, scale: 0, valid: false };
  }

  const persp = focal / denom;
  const fitDim = Math.min(viewportWidth * 0.96, viewportHeight * 1.18);
  const basePxPerMeter = (fitDim * 0.49) / worldRadiusMeters;
  const pxScale = basePxPerMeter * clampedZoom * persp;

  return {
    x: viewportWidth * 0.5 + rx * pxScale,
    y: viewportHeight * 0.55 - camY * pxScale,
    depth: camDepth,
    scale: persp,
    valid: true,
  };
}

/**
 * Exact metric 2D line-segment-to-circle intersection.
 * Returns normalized `[tStart, tEnd]` inside `[0, 1]` for the portion of P0->P1
 * lying inside the circle `(cx, cy, radiusMeters)` — including crossing segments
 * whose endpoints are BOTH outside the circle.
 */
export function clipSegmentToCircle2D(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  radiusMeters: number
): { tStart: number; tEnd: number } | null {
  if (
    !Number.isFinite(x0) ||
    !Number.isFinite(y0) ||
    !Number.isFinite(x1) ||
    !Number.isFinite(y1) ||
    !Number.isFinite(cx) ||
    !Number.isFinite(cy) ||
    !Number.isFinite(radiusMeters) ||
    radiusMeters <= 0
  ) {
    return null;
  }

  const dx = x1 - x0;
  const dy = y1 - y0;
  const fx = x0 - cx;
  const fy = y0 - cy;
  const a = dx * dx + dy * dy;

  // Degenerate zero-length segment
  if (a < 1e-9) {
    return fx * fx + fy * fy <= radiusMeters * radiusMeters
      ? { tStart: 0, tEnd: 1 }
      : null;
  }

  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - radiusMeters * radiusMeters;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;

  const sqrtDisc = Math.sqrt(disc);
  const r1 = (-b - sqrtDisc) / (2 * a);
  const r2 = (-b + sqrtDisc) / (2 * a);
  const tStart = Math.max(0, Math.min(r1, r2));
  const tEnd = Math.min(1, Math.max(r1, r2));

  if (tEnd <= tStart + 1e-6) return null;
  return { tStart, tEnd };
}

const SEVERITY_RANK: Record<HazardSeverity, number> = {
  advisory: 1,
  moderate: 2,
  high: 3,
  critical: 4,
};

/**
 * Splits a segment `[0, 1]` into:
 * - `hits`: every individual unmerged hazard circle hit (preserving ALL overlapping IDs!)
 * - `inside`: merged disjoint union spans for crisp visual painting (with highest severity + all `hazardIds`)
 * - `outside`: disjoint spans outside every hazard circle
 */
export function partitionSegmentByHazards(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  circles: { id: string; cx: number; cy: number; radiusMeters: number; severity: HazardSeverity }[]
): {
  hits: ClippedInterval[];
  inside: ClippedInterval[];
  outside: { tStart: number; tEnd: number }[];
} {
  const rawHits: ClippedInterval[] = [];
  for (const h of circles) {
    const hit = clipSegmentToCircle2D(x0, y0, x1, y1, h.cx, h.cy, h.radiusMeters);
    if (hit) {
      rawHits.push({
        tStart: hit.tStart,
        tEnd: hit.tEnd,
        hazardId: h.id,
        hazardIds: [h.id],
        severity: h.severity,
      });
    }
  }

  if (rawHits.length === 0) {
    return { hits: [], inside: [], outside: [{ tStart: 0, tEnd: 1 }] };
  }

  const sortedForMerge = rawHits
    .map((h) => ({ ...h, hazardIds: [...h.hazardIds] }))
    .sort((a, b) => a.tStart - b.tStart);

  const merged: ClippedInterval[] = [];
  for (const cur of sortedForMerge) {
    const prev = merged[merged.length - 1];
    if (!prev || cur.tStart > prev.tEnd + 1e-5) {
      merged.push({ ...cur, hazardIds: [...cur.hazardIds] });
    } else {
      prev.tEnd = Math.max(prev.tEnd, cur.tEnd);
      for (const hid of cur.hazardIds) {
        if (!prev.hazardIds.includes(hid)) prev.hazardIds.push(hid);
      }
      if (SEVERITY_RANK[cur.severity] > SEVERITY_RANK[prev.severity]) {
        prev.severity = cur.severity;
        prev.hazardId = cur.hazardId;
      }
    }
  }

  const outside: { tStart: number; tEnd: number }[] = [];
  let cursor = 0;
  for (const span of merged) {
    if (span.tStart > cursor + 1e-5) {
      outside.push({ tStart: cursor, tEnd: span.tStart });
    }
    cursor = Math.max(cursor, span.tEnd);
  }
  if (cursor < 1 - 1e-5) {
    outside.push({ tStart: cursor, tEnd: 1 });
  }

  return { hits: rawHits, inside: merged, outside };
}

/**
 * Smooth IDW terrain elevation interpolation from real RoadNodes `(x, y, elevationMeters)`
 * plus coastal sea drop-off northeast of the Bagasbas–Mercedes shoreline.
 */
export function sampleTerrainElevationMeters(
  x: number,
  y: number,
  nodeSamples: { x: number; y: number; elevation: number; isCoastal: boolean }[],
  coastLineLocal: { x: number; y: number }[]
): { elevationMeters: number; isWater: boolean; isBeach: boolean } {
  // Check whether point lies seaward (northeast) of the coastal shoreline polyline
  let isWater = false;
  let isBeach = false;

  if (coastLineLocal.length >= 2) {
    // Approximate coastal line runs northwest -> southeast; check signed distance
    // toward open Pacific sea (positive NE of shoreline)
    let minCoastDist = Infinity;
    let seawardVotes = 0;
    let totalSegs = 0;
    for (let i = 0; i < coastLineLocal.length - 1; i++) {
      const a = coastLineLocal[i];
      const b = coastLineLocal[i + 1];
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const lenSq = abx * abx + aby * aby;
      if (lenSq < 1) continue;
      const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (y - a.y) * aby) / lenSq));
      const px = a.x + t * abx;
      const py = a.y + t * aby;
      const dist = Math.hypot(x - px, y - py);
      if (dist < minCoastDist) {
        minCoastDist = dist;
        // Cross product (b - a) x (p - a): coast runs NW -> SE, so positive cross is NE (sea)
        const cross = abx * (y - a.y) - aby * (x - a.x);
        seawardVotes = cross > 0 ? 1 : -1;
        totalSegs = 1;
      }
    }
    if (totalSegs > 0 && seawardVotes > 0 && minCoastDist > 210) {
      isWater = true;
    } else if (totalSegs > 0 && seawardVotes > 0 && minCoastDist <= 210) {
      isBeach = true;
    }
  }

  if (isWater) {
    return { elevationMeters: -1.5, isWater: true, isBeach: false };
  }

  if (nodeSamples.length === 0) {
    return { elevationMeters: 8, isWater: false, isBeach };
  }

  let weightSum = 0;
  let elevSum = 0;
  for (const n of nodeSamples) {
    const distSq = (x - n.x) * (x - n.x) + (y - n.y) * (y - n.y);
    if (distSq < 16) {
      return { elevationMeters: n.elevation, isWater: false, isBeach };
    }
    const w = 1 / (distSq + 260_000);
    weightSum += w;
    elevSum += w * n.elevation;
  }

  const elev = weightSum > 0 ? elevSum / weightSum : 10;
  return {
    elevationMeters: isBeach ? Math.min(elev, 3.5) : Math.max(1, elev),
    isWater: false,
    isBeach,
  };
}

function getHazardStyle(
  type: DisasterType,
  severity: HazardSeverity
): {
  fillColor: string;
  wallColor: string;
  strokeColor: string;
  heightMeters: number;
  symbol: string;
} {
  const symbolMap: Record<DisasterType, string> = {
    flood: '≈',
    storm_surge: '▲',
    typhoon: '◎',
    earthquake: '⚡',
    fire: '△',
    heat: '☀',
    volcanic: '▲',
    landslide: '⛰',
  };
  const symbol = symbolMap[type] || '!';

  if (severity === 'critical') {
    return {
      fillColor: 'rgba(220, 38, 38, 0.34)',
      wallColor: 'rgba(220, 38, 38, 0.24)',
      strokeColor: '#DC2626',
      heightMeters: 310,
      symbol,
    };
  }
  if (severity === 'high') {
    return {
      fillColor: 'rgba(234, 88, 12, 0.30)',
      wallColor: 'rgba(234, 88, 12, 0.21)',
      strokeColor: '#EA580C',
      heightMeters: 255,
      symbol,
    };
  }
  if (severity === 'moderate') {
    return {
      fillColor: 'rgba(217, 119, 6, 0.28)',
      wallColor: 'rgba(217, 119, 6, 0.19)',
      strokeColor: '#D97706',
      heightMeters: 210,
      symbol,
    };
  }
  return {
    fillColor: 'rgba(202, 138, 4, 0.24)',
    wallColor: 'rgba(202, 138, 4, 0.16)',
    strokeColor: '#CA8A04',
    heightMeters: 175,
    symbol,
  };
}

function makeShortShelterLabel(name: string): string {
  const cleaned = name
    .replace(/^Brgy\.\s+/i, '')
    .replace(/^Camarines Norte\s+/i, '')
    .replace(/^Provincial\s+/i, '')
    .trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  const short = words.slice(0, 2).join(' ');
  return short.length > 16 ? `${short.slice(0, 15)}…` : short;
}

function computeTriangleShade(a: Vec3, b: Vec3, c: Vec3): number {
  const ux = b.x - a.x;
  const uy = b.y - a.y;
  const uz = b.z - a.z;
  const vx = c.x - a.x;
  const vy = c.y - a.y;
  const vz = c.z - a.z;

  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  if (nz < 0) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
  }
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len;
  ny /= len;
  nz /= len;

  // Warm upper-left sun light vector normalized
  const lx = -0.46;
  const ly = 0.34;
  const lz = 0.82;
  const dot = Math.max(0, nx * lx + ny * ly + nz * lz);
  return 0.62 + dot * 0.44;
}

const CAMARINES_COAST_GEO: GeoPoint[] = [
  { lat: 14.185, lng: 122.912 },
  { lat: 14.165, lng: 122.948 },
  { lat: 14.139, lng: 122.987 },
  { lat: 14.122, lng: 123.005 },
  { lat: 14.111, lng: 123.016 },
  { lat: 14.095, lng: 123.028 },
];

const CURATED_PLACE_NODE_IDS = new Set([
  'n_bagasbas_coast',
  'n_daet_plaza',
  'n_lagon',
  'n_calasgasan',
  'n_mercedes_port',
  'n_basud_center',
  'n_talisay_center',
]);

export interface Build3DSceneInput {
  userLocation: GeoPoint | null;
  userLocationLabel?: string;
  roadNodes: RoadNode[];
  roadSegments: RoadSegment[];
  hazards: HazardZone[];
  centers: EvacuationCenter[];
  calculatedRoute: CalculatedRoute | null;
  layers: MapLayerVisibility;
}

/**
 * Builds the full local 3D world-space scene (terrain mesh, dimensional slab edges,
 * hazard-clipped roads & route, extruded 3D hazard volumes, pins, and sparse labels).
 * Pure, deterministic, offline-safe, and tolerant of empty/invalid inputs.
 */
export function buildPrepared3DScene(input: Build3DSceneInput): Prepared3DScene {
  const validNodes = input.roadNodes.filter(
    (n) => isFiniteGeoPoint(n) && Number.isFinite(n.elevationMeters)
  );
  const validHazards = input.hazards.filter(
    (h) =>
      isFiniteGeoPoint(h.center) &&
      typeof h.radiusMeters === 'number' &&
      Number.isFinite(h.radiusMeters) &&
      h.radiusMeters > 0
  );
  const validCenters = input.centers.filter(
    (c) => isFiniteGeoPoint(c) && Number.isFinite(c.elevationMeters)
  );
  const validUserLoc = isFiniteGeoPoint(input.userLocation)
    ? input.userLocation
    : null;

  // Determine smart camera/mesh focal points so phone viewports immediately frame
  // active hazards AND the active route without zooming out into empty space!
  const focusPoints: GeoPoint[] = [];
  if (validUserLoc) focusPoints.push(validUserLoc);
  if (input.calculatedRoute) {
    for (const p of input.calculatedRoute.polyline) {
      if (isFiniteGeoPoint(p)) focusPoints.push(p);
    }
    if (isFiniteGeoPoint(input.calculatedRoute.targetCenter)) {
      focusPoints.push(input.calculatedRoute.targetCenter);
    }
  }
  for (const h of validHazards) {
    focusPoints.push(h.center);
  }
  if (focusPoints.length === 0) {
    for (const c of validCenters) focusPoints.push(c);
  }
  if (focusPoints.length === 0) {
    for (const n of validNodes) focusPoints.push(n);
  }

  // Fallback Camarines Norte center if completely empty
  const originLat =
    focusPoints.length > 0
      ? focusPoints.reduce((s, p) => s + p.lat, 0) / focusPoints.length
      : 14.116;
  const originLng =
    focusPoints.length > 0
      ? focusPoints.reduce((s, p) => s + p.lng, 0) / focusPoints.length
      : 122.958;

  const nodesById = new Map<string, RoadNode>();
  const nodeSamples: { x: number; y: number; elevation: number; isCoastal: boolean }[] = [];
  for (const n of validNodes) {
    nodesById.set(n.id, n);
    const local = latLngToLocalMeters(n.lat, n.lng, originLat, originLng);
    nodeSamples.push({
      x: local.x,
      y: local.y,
      elevation: n.elevationMeters,
      isCoastal: n.terrainType === 'coastal',
    });
  }

  const coastLineLocal = CAMARINES_COAST_GEO.map((pt) =>
    latLngToLocalMeters(pt.lat, pt.lng, originLat, originLng)
  );

  // Compute local metric framing radius around focal features (hazards + route + start)
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  const expandBounds = (x: number, y: number, pad = 0) => {
    if (x - pad < minX) minX = x - pad;
    if (x + pad > maxX) maxX = x + pad;
    if (y - pad < minY) minY = y - pad;
    if (y + pad > maxY) maxY = y + pad;
  };

  if (validUserLoc) {
    const p = latLngToLocalMeters(validUserLoc.lat, validUserLoc.lng, originLat, originLng);
    expandBounds(p.x, p.y, 450);
  }
  if (input.calculatedRoute) {
    for (const p of input.calculatedRoute.polyline) {
      if (!isFiniteGeoPoint(p)) continue;
      const loc = latLngToLocalMeters(p.lat, p.lng, originLat, originLng);
      expandBounds(loc.x, loc.y, 350);
    }
  }
  for (const h of validHazards) {
    const loc = latLngToLocalMeters(h.center.lat, h.center.lng, originLat, originLng);
    expandBounds(loc.x, loc.y, Math.min(h.radiusMeters, 1200) + 250);
  }
  if (!Number.isFinite(minX)) {
    for (const n of nodeSamples) expandBounds(n.x, n.y, 400);
  }
  if (!Number.isFinite(minX)) {
    minX = -2500;
    maxX = 2500;
    minY = -2500;
    maxY = 2500;
  }

  const spanX = Math.max(2400, maxX - minX);
  const spanY = Math.max(2400, maxY - minY);
  const focusCenterX = (minX + maxX) / 2;
  const focusCenterY = (minY + maxY) / 2;
  const worldRadiusMeters = Math.max(1650, Math.min(6200, Math.max(spanX, spanY) * 0.56));

  // Build terrain mesh slightly larger than focused view for rich context when panning/rotating
  const meshHalfX = Math.max(worldRadiusMeters * 1.45, 3800);
  const meshHalfY = Math.max(worldRadiusMeters * 1.45, 3400);
  const cols = 20;
  const rows = 16;
  const grid: { vec: Vec3; isWater: boolean; isBeach: boolean }[][] = [];
  const baseFloorZ = -210;

  for (let r = 0; r <= rows; r++) {
    const rowArr: { vec: Vec3; isWater: boolean; isBeach: boolean }[] = [];
    const ty = r / rows;
    const y = focusCenterY - meshHalfY + ty * (meshHalfY * 2);
    for (let c = 0; c <= cols; c++) {
      const tx = c / cols;
      const x = focusCenterX - meshHalfX + tx * (meshHalfX * 2);
      const sample = sampleTerrainElevationMeters(x, y, nodeSamples, coastLineLocal);
      rowArr.push({
        vec: {
          x,
          y,
          z: sample.elevationMeters * DEFAULT_VERTICAL_EXAGGERATION,
        },
        isWater: sample.isWater,
        isBeach: sample.isBeach,
      });
    }
    grid.push(rowArr);
  }

  const terrainTriangles: TerrainTriangle3D[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p00 = grid[r][c];
      const p10 = grid[r][c + 1];
      const p11 = grid[r + 1][c + 1];
      const p01 = grid[r + 1][c];

      const pushTri = (
        v1: { vec: Vec3; isWater: boolean; isBeach: boolean },
        v2: { vec: Vec3; isWater: boolean; isBeach: boolean },
        v3: { vec: Vec3; isWater: boolean; isBeach: boolean }
      ) => {
        const waterCount =
          (v1.isWater ? 1 : 0) + (v2.isWater ? 1 : 0) + (v3.isWater ? 1 : 0);
        const beachCount =
          (v1.isBeach ? 1 : 0) + (v2.isBeach ? 1 : 0) + (v3.isBeach ? 1 : 0);
        terrainTriangles.push({
          a: v1.vec,
          b: v2.vec,
          c: v3.vec,
          avgZ: (v1.vec.z + v2.vec.z + v3.vec.z) / 3,
          isWater: waterCount >= 2,
          isBeach: waterCount < 2 && beachCount >= 2,
          shade: computeTriangleShade(v1.vec, v2.vec, v3.vec),
        });
      };

      pushTri(p00, p10, p11);
      pushTri(p00, p11, p01);
    }
  }

  // Build dimensional outer slab skirt edges around all 4 sides of the terrain mesh
  const skirtQuads: TerrainSkirtQuad3D[] = [];
  const addEdge = (a: Vec3, b: Vec3, shade: number) => {
    skirtQuads.push({
      topA: a,
      topB: b,
      botB: { x: b.x, y: b.y, z: baseFloorZ },
      botA: { x: a.x, y: a.y, z: baseFloorZ },
      shade,
    });
  };
  for (let c = 0; c < cols; c++) {
    addEdge(grid[0][c].vec, grid[0][c + 1].vec, 0.72); // South edge
    addEdge(grid[rows][c + 1].vec, grid[rows][c].vec, 0.58); // North edge
  }
  for (let r = 0; r < rows; r++) {
    addEdge(grid[r + 1][0].vec, grid[r][0].vec, 0.84); // West edge
    addEdge(grid[r][cols].vec, grid[r + 1][cols].vec, 0.64); // East edge
  }

  const liftPointToTerrain = (x: number, y: number, extraZ = 18): Vec3 => {
    const sample = sampleTerrainElevationMeters(x, y, nodeSamples, coastLineLocal);
    return {
      x,
      y,
      z: Math.max(0, sample.elevationMeters) * DEFAULT_VERTICAL_EXAGGERATION + extraZ,
    };
  };

  // Precompute local hazard circles for metric clipping
  const localHazardCircles = validHazards.map((h) => {
    const loc = latLngToLocalMeters(h.center.lat, h.center.lng, originLat, originLng);
    return {
      hazard: h,
      id: h.id,
      cx: loc.x,
      cy: loc.y,
      radiusMeters: h.radiusMeters,
      severity: h.severity,
    };
  });

  // Subdivide and clip roads cleanly against active hazard circles
  const normalRoads: RoadPolyline3D[] = [];
  const hazardRoads: RoadPolyline3D[] = [];
  const hazardImpactedRoadCount = new Map<string, number>();

  const sampleSubdividedSegment = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    tStart: number,
    tEnd: number,
    extraZ: number
  ): Vec3[] => {
    const sx = x0 + (x1 - x0) * tStart;
    const sy = y0 + (y1 - y0) * tStart;
    const ex = x0 + (x1 - x0) * tEnd;
    const ey = y0 + (y1 - y0) * tEnd;
    const segLen = Math.hypot(ex - sx, ey - sy);
    const steps = Math.max(2, Math.min(10, Math.ceil(segLen / 350)));
    const pts: Vec3[] = [];
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      pts.push(liftPointToTerrain(sx + (ex - sx) * f, sy + (ey - sy) * f, extraZ));
    }
    return pts;
  };

  for (const seg of input.roadSegments) {
    const fromN = nodesById.get(seg.fromNodeId);
    const toN = nodesById.get(seg.toNodeId);
    if (!fromN || !toN) continue;
    const a = latLngToLocalMeters(fromN.lat, fromN.lng, originLat, originLng);
    const b = latLngToLocalMeters(toN.lat, toN.lng, originLat, originLng);
    const blocked =
      seg.status === 'flooded' ||
      seg.status === 'collapsed' ||
      seg.status === 'debris_blocked';

    // Always compute unmerged per-hazard hits for accurate impact counts,
    // even when overlaps exist or visual hazard layer is temporarily hidden.
    const partition = partitionSegmentByHazards(a.x, a.y, b.x, b.y, localHazardCircles);
    const countedForSeg = new Set<string>();
    for (const hit of partition.hits) {
      if (!countedForSeg.has(hit.hazardId)) {
        countedForSeg.add(hit.hazardId);
        hazardImpactedRoadCount.set(
          hit.hazardId,
          (hazardImpactedRoadCount.get(hit.hazardId) ?? 0) + 1
        );
      }
    }

    const paintInside = input.layers.hazards ? partition.inside : [];
    const paintOutside = input.layers.hazards
      ? partition.outside
      : [{ tStart: 0, tEnd: 1 }];

    for (const span of paintOutside) {
      normalRoads.push({
        id: `${seg.id}_out_${span.tStart.toFixed(2)}`,
        name: seg.name,
        status: seg.status,
        blocked,
        inHazard: false,
        points: sampleSubdividedSegment(a.x, a.y, b.x, b.y, span.tStart, span.tEnd, 18),
      });
    }

    for (const span of paintInside) {
      hazardRoads.push({
        id: `${seg.id}_hz_${span.tStart.toFixed(2)}`,
        name: seg.name,
        status: seg.status,
        blocked,
        inHazard: true,
        hazardSeverity: span.severity,
        points: sampleSubdividedSegment(a.x, a.y, b.x, b.y, span.tStart, span.tEnd, 24),
      });
    }
  }

  // Subdivide and clip the active evacuation route against hazards
  const normalRoute: Vec3[][] = [];
  const hazardRoute: Vec3[][] = [];
  const routeIntersectsHazardIds = new Set<string>();
  const routeOverlapMetersByHazard = new Map<string, number>();

  if (input.calculatedRoute && input.calculatedRoute.polyline.length >= 2) {
    const poly = input.calculatedRoute.polyline.filter(isFiniteGeoPoint);
    for (let i = 0; i < poly.length - 1; i++) {
      const a = latLngToLocalMeters(poly[i].lat, poly[i].lng, originLat, originLng);
      const b = latLngToLocalMeters(poly[i + 1].lat, poly[i + 1].lng, originLat, originLng);
      const legMeters = Math.hypot(b.x - a.x, b.y - a.y);

      const { hits, inside, outside } = partitionSegmentByHazards(
        a.x,
        a.y,
        b.x,
        b.y,
        localHazardCircles
      );

      // Record EVERY individual overlapping hazard hit & exact overlap distance in meters
      for (const hit of hits) {
        routeIntersectsHazardIds.add(hit.hazardId);
        const spanMeters = Math.max(0, hit.tEnd - hit.tStart) * legMeters;
        routeOverlapMetersByHazard.set(
          hit.hazardId,
          (routeOverlapMetersByHazard.get(hit.hazardId) ?? 0) + spanMeters
        );
      }

      for (const span of outside) {
        normalRoute.push(
          sampleSubdividedSegment(a.x, a.y, b.x, b.y, span.tStart, span.tEnd, 34)
        );
      }
      for (const span of inside) {
        hazardRoute.push(
          sampleSubdividedSegment(a.x, a.y, b.x, b.y, span.tStart, span.tEnd, 38)
        );
      }
    }
  }

  // Build terrain-aligned raised 3D hazard volumes
  const RING_SEGMENTS = 28;
  const hazardVolumes: HazardVolume3D[] = localHazardCircles.map((item) => {
    const { hazard, cx, cy, radiusMeters } = item;
    const st = getHazardStyle(hazard.type, hazard.severity);
    const centerGround = liftPointToTerrain(cx, cy, 8);
    const baseRing: Vec3[] = [];
    const topRing: Vec3[] = [];

    for (let i = 0; i < RING_SEGMENTS; i++) {
      const ang = (i / RING_SEGMENTS) * Math.PI * 2;
      const rx = cx + Math.cos(ang) * radiusMeters;
      const ry = cy + Math.sin(ang) * radiusMeters;
      const ground = liftPointToTerrain(rx, ry, 8);
      baseRing.push(ground);
      topRing.push({ x: rx, y: ry, z: ground.z + st.heightMeters });
    }

    const intersectsActiveRoute = routeIntersectsHazardIds.has(hazard.id);
    const routeOverlapMeters = Math.round(
      routeOverlapMetersByHazard.get(hazard.id) ?? 0
    );
    const impactedRoads = hazardImpactedRoadCount.get(hazard.id) ?? 0;
    let routeImpactSummary = 'No active route calculated yet.';
    if (input.calculatedRoute) {
      if (intersectsActiveRoute) {
        const distLabel =
          routeOverlapMeters >= 1000
            ? `${(routeOverlapMeters / 1000).toFixed(2)} km`
            : `${Math.max(1, routeOverlapMeters)} m`;
        routeImpactSummary = `Crosses about ${distLabel} of your current route — exercise caution or check alternatives.`;
      } else {
        routeImpactSummary =
          impactedRoads > 0
            ? `Avoided by your current route (${impactedRoads} nearby road segment${impactedRoads === 1 ? '' : 's'} overlap this zone).`
            : 'Avoided by your current route.';
      }
    }

    return {
      id: hazard.id,
      name: hazard.name,
      type: hazard.type,
      severity: hazard.severity,
      radiusMeters,
      center: centerGround,
      topCenter: { x: cx, y: cy, z: centerGround.z + st.heightMeters },
      baseRing,
      topRing,
      fillColor: st.fillColor,
      wallColor: st.wallColor,
      strokeColor: st.strokeColor,
      symbol: st.symbol,
      affectedArea: hazard.affectedBarangays.length
        ? `${hazard.affectedBarangays.join(', ')} (${hazard.municipality})`
        : hazard.municipality,
      description: hazard.description,
      precautionaryActions: hazard.precautionaryActions,
      sourceName: hazard.provenance.sourceName,
      issuedAt: hazard.provenance.issuedAt,
      fetchedAt: hazard.provenance.fetchedAt,
      expiresAt: hazard.provenance.expiresAt,
      isSampleData: hazard.provenance.dataOrigin === 'demonstration',
      routeImpactSummary,
      intersectsActiveRoute,
      routeOverlapMeters,
      impactedRoadCount: impactedRoads,
    };
  });

  // Build shelter pins hugging terrain elevation
  const shelters: ShelterPin3D[] = validCenters.map((c) => {
    const loc = latLngToLocalMeters(c.lat, c.lng, originLat, originLng);
    const isRec = input.calculatedRoute?.targetCenter.id === c.id;
    const statusColor =
      isRec
        ? '#0F766E'
        : c.operationalStatus === 'open'
        ? '#0D9488'
        : c.operationalStatus === 'full'
        ? '#B45309'
        : c.operationalStatus === 'closed' || c.operationalStatus === 'damaged'
        ? '#C81E1E'
        : '#586B80';

    return {
      id: c.id,
      name: c.name,
      shortLabel: makeShortShelterLabel(c.name),
      status: c.operationalStatus,
      isRecommended: isRec,
      elevationMeters: c.elevationMeters,
      position: liftPointToTerrain(loc.x, loc.y, 26),
      color: statusColor,
    };
  });

  // Build user start pin
  const userPin = validUserLoc
    ? (() => {
        const loc = latLngToLocalMeters(
          validUserLoc.lat,
          validUserLoc.lng,
          originLat,
          originLng
        );
        return {
          position: liftPointToTerrain(loc.x, loc.y, 28),
          label: input.userLocationLabel || 'Start',
        };
      })()
    : null;

  // Build sparse curated place labels
  const placeLabels: PlaceLabel3D[] = [];
  for (const n of validNodes) {
    if (!CURATED_PLACE_NODE_IDS.has(n.id)) continue;
    const loc = latLngToLocalMeters(n.lat, n.lng, originLat, originLng);
    const shortName =
      n.id === 'n_daet_plaza'
        ? 'Daet'
        : n.id === 'n_mercedes_port'
        ? 'Mercedes'
        : n.id === 'n_basud_center'
        ? 'Basud'
        : n.id === 'n_talisay_center'
        ? 'Talisay'
        : n.barangay;
    placeLabels.push({
      id: n.id,
      label: shortName,
      elevationMeters: n.elevationMeters,
      position: liftPointToTerrain(loc.x, loc.y, 22),
      priority: n.id === 'n_daet_plaza' || n.id === 'n_bagasbas_coast' ? 1 : 2,
    });
  }

  return {
    originLat,
    originLng,
    verticalExaggeration: DEFAULT_VERTICAL_EXAGGERATION,
    worldRadiusMeters,
    baseFloorZ,
    terrainTriangles,
    skirtQuads,
    normalRoads,
    hazardRoads,
    normalRoute,
    hazardRoute,
    hazardVolumes,
    shelters,
    userPin,
    placeLabels,
    defaultCamera: {
      yawDeg: -56,
      pitchDeg: 50,
      zoom: 0.88,
      panX: focusCenterX,
      panY: focusCenterY,
    },
    layers: input.layers,
    hasValidTerrain: validNodes.length > 0,
  };
}
