import type {
  CivilianAlert,
  EvacuationCenter,
  HazardZone,
  RoadSegment,
} from '../types/models';

export function isSafeTokenTransportUrl(urlString: string): boolean {
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol === 'https:') return true;
    if (parsed.protocol === 'http:') {
      const host = parsed.hostname.toLowerCase();
      return (
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host === '::1' ||
        host === '[::1]' ||
        host === '10.0.2.2'
      );
    }
    return false;
  } catch {
    return false;
  }
}

export interface BackendDisasterSnapshot {
  hazards: HazardZone[];
  alerts: CivilianAlert[];
  centers: EvacuationCenter[];
  roads: RoadSegment[];
  fetchedAt: string;
  liveFeedReachable: boolean;
  agencyFeedStatus: {
    pagasaCap: 'verified_live' | 'disabled' | 'unreachable';
    phivolcs: 'reference_link_only';
    ndrrmc: 'reference_link_only';
  };
}

function isFiniteCoord(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function hasValidProvenance(p: unknown): boolean {
  if (!p || typeof p !== 'object') return false;
  const prov = p as Record<string, unknown>;
  return (
    typeof prov.sourceName === 'string' &&
    typeof prov.issuedAt === 'string' &&
    typeof prov.fetchedAt === 'string' &&
    typeof prov.dataOrigin === 'string'
  );
}

/**
 * Validates provider/backend snapshot records before letting them into client state,
 * filtering out malformed coordinates or missing provenance cleanly and ensuring
 * roads-only snapshots never claim liveFeedReachable=true.
 */
export function validateBackendSnapshot(raw: unknown): BackendDisasterSnapshot {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Malformed disaster snapshot payload received from backend.');
  }
  const obj = raw as Record<string, unknown>;

  const rawHazards = Array.isArray(obj.hazards) ? obj.hazards : [];
  const hazards = rawHazards.filter((item): item is HazardZone => {
    if (!item || typeof item !== 'object') return false;
    const h = item as Record<string, unknown>;
    const c = h.center as Record<string, unknown> | undefined;
    return (
      typeof h.id === 'string' &&
      typeof h.name === 'string' &&
      typeof h.radiusMeters === 'number' &&
      Number.isFinite(h.radiusMeters) &&
      h.radiusMeters > 0 &&
      Boolean(c && isFiniteCoord(c.lat, c.lng)) &&
      hasValidProvenance(h.provenance)
    );
  });

  const rawAlerts = Array.isArray(obj.alerts) ? obj.alerts : [];
  const alerts = rawAlerts.filter((item): item is CivilianAlert => {
    if (!item || typeof item !== 'object') return false;
    const a = item as Record<string, unknown>;
    return (
      typeof a.id === 'string' &&
      typeof a.title === 'string' &&
      typeof a.message === 'string' &&
      hasValidProvenance(a.provenance)
    );
  });

  const rawCenters = Array.isArray(obj.centers) ? obj.centers : [];
  const centers = rawCenters.filter((item): item is EvacuationCenter => {
    if (!item || typeof item !== 'object') return false;
    const c = item as Record<string, unknown>;
    return (
      typeof c.id === 'string' &&
      typeof c.name === 'string' &&
      isFiniteCoord(c.lat, c.lng) &&
      hasValidProvenance(c.provenance)
    );
  });

  const rawRoads = Array.isArray(obj.roads) ? obj.roads : [];
  const roads = rawRoads.filter((item): item is RoadSegment => {
    if (!item || typeof item !== 'object') return false;
    const r = item as Record<string, unknown>;
    return (
      typeof r.id === 'string' &&
      typeof r.fromNodeId === 'string' &&
      typeof r.toNodeId === 'string' &&
      typeof r.distanceKm === 'number' &&
      Number.isFinite(r.distanceKm) &&
      r.distanceKm > 0 &&
      hasValidProvenance(r.provenance)
    );
  });

  const agency = (obj.agencyFeedStatus as BackendDisasterSnapshot['agencyFeedStatus']) || {
    pagasaCap: 'disabled',
    phivolcs: 'reference_link_only',
    ndrrmc: 'reference_link_only',
  };

  return {
    hazards,
    alerts,
    centers,
    roads,
    fetchedAt:
      typeof obj.fetchedAt === 'string' ? obj.fetchedAt : new Date().toISOString(),
    // Never treat a roads-only snapshot as a live hazard feed
    liveFeedReachable: Boolean(
      obj.liveFeedReachable &&
        (agency.pagasaCap === 'verified_live' ||
          hazards.length > 0 ||
          alerts.length > 0)
    ),
    agencyFeedStatus: agency,
  };
}
