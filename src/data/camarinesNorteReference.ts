import type { EmergencyHotline, GeoPoint, RoadNode, RoadSegment } from '../types/models';

export const CAMARINES_NORTE_CENTER: GeoPoint = {
  lat: 14.1142,
  lng: 122.9564,
};

export const OFFICIAL_AGENCY_REFERENCE_LINKS = {
  pagasaProducts: {
    name: 'PAGASA Official Products & Advisories',
    url: 'https://pagasa.dost.gov.ph/products-and-services',
    note: 'Check official PAGASA advisories when live API feeds are unavailable.',
  },
  pagasaCapFeed: {
    name: 'PAGASA CAP Public Alert Feed (WMO Register #127)',
    url: 'https://publicalert.pagasa.dost.gov.ph/feeds/',
    wmoUrl: 'https://alertingauthority.wmo.int/authorities.php?recId=127',
    note: 'Server-side optional feed; reachability and format require verification.',
  },
  phivolcsEarthquake: {
    name: 'PHIVOLCS Earthquake Bulletins',
    url: 'https://earthquake.phivolcs.dost.gov.ph/',
    note: 'Official PHIVOLCS earthquake bulletins fallback link.',
  },
  osmTilePolicy: {
    name: 'OpenStreetMap Tile Usage Policy',
    url: 'https://operations.osmfoundation.org/policies/tiles/',
    note: 'Online tiles respect OSM policy; offline view uses local vector geometry.',
  },
} as const;

export const CAMARINES_NORTE_MUNICIPALITIES: Record<string, string[]> = {
  Daet: [
    'Bagasbas',
    'Lag-on',
    'Magang',
    'Gahonon',
    'Calasgasan',
    'Alawihao',
    'Pamorangon',
    'Camambugan',
    'Borabod',
    'Poblacion (Brgy. I–VIII)',
  ],
  Mercedes: ['Poblacion', 'San Roque', 'Matoogtoog', 'Apuao'],
  Basud: ['Poblacion', 'Mampili', 'Tuaca', 'Mangcamagong'],
  Talisay: ['Poblacion', 'San Isidro', 'Sta. Elena', 'Cahabaan'],
  Vinzons: ['Poblacion', 'Calangcawan Norte', 'Santo Domingo'],
  Labo: ['Poblacion', 'Talobatib', 'Awitan', 'Dalas'],
};

/**
 * Manual barangay planning centroids (used ONLY when a civilian explicitly chooses
 * a manual planning reference — NEVER substituted silently when GPS is denied,
 * and NEVER eligible for live GPS location sharing).
 */
export const BARANGAY_REFERENCE_POINTS: {
  id: string;
  municipality: string;
  barangay: string;
  label: string;
  lat: number;
  lng: number;
}[] = [
  { id: 'ref_bagasbas', municipality: 'Daet', barangay: 'Bagasbas', label: 'Brgy. Bagasbas, Daet', lat: 14.1352, lng: 122.9825 },
  { id: 'ref_gahonon', municipality: 'Daet', barangay: 'Gahonon', label: 'Brgy. Gahonon, Daet', lat: 14.1245, lng: 122.9665 },
  { id: 'ref_poblacion', municipality: 'Daet', barangay: 'Poblacion (Brgy. I–VIII)', label: 'Daet Poblacion Center', lat: 14.1148, lng: 122.9572 },
  { id: 'ref_lagon', municipality: 'Daet', barangay: 'Lag-on', label: 'Brgy. Lag-on, Daet', lat: 14.1149, lng: 122.938 },
  { id: 'ref_magang', municipality: 'Daet', barangay: 'Magang', label: 'Brgy. Magang, Daet', lat: 14.1007, lng: 122.9549 },
  { id: 'ref_mercedes', municipality: 'Mercedes', barangay: 'Poblacion', label: 'Mercedes Poblacion', lat: 14.1093, lng: 123.0109 },
  { id: 'ref_basud', municipality: 'Basud', barangay: 'Poblacion', label: 'Basud Municipal Center', lat: 14.0715, lng: 122.9688 },
  { id: 'ref_talisay', municipality: 'Talisay', barangay: 'Poblacion', label: 'Talisay Poblacion', lat: 14.1356, lng: 122.9244 },
  { id: 'ref_vinzons', municipality: 'Vinzons', barangay: 'Poblacion', label: 'Vinzons Poblacion', lat: 14.1739, lng: 122.9081 },
];

export const CAMARINES_NORTE_ROAD_NODES: RoadNode[] = [
  { id: 'n_bagasbas_coast', label: 'Bagasbas Beachfront Blvd', municipality: 'Daet', barangay: 'Bagasbas', lat: 14.1358, lng: 122.9836, elevationMeters: 3, terrainType: 'coastal' },
  { id: 'n_bagasbas_airport', label: 'Bagasbas Airport Junction', municipality: 'Daet', barangay: 'Bagasbas', lat: 14.1292, lng: 122.9762, elevationMeters: 6, terrainType: 'coastal' },
  { id: 'n_gahonon', label: 'Brgy. Gahonon Crossing', municipality: 'Daet', barangay: 'Gahonon', lat: 14.1245, lng: 122.9665, elevationMeters: 9, terrainType: 'riverbank' },
  { id: 'n_daet_bridge', label: 'Daet River Bridge (Vinzons Ave)', municipality: 'Daet', barangay: 'Poblacion (Brgy. I–VIII)', lat: 14.1188, lng: 122.9612, elevationMeters: 5, terrainType: 'riverbank' },
  { id: 'n_daet_plaza', label: 'Daet Central Plaza', municipality: 'Daet', barangay: 'Poblacion (Brgy. I–VIII)', lat: 14.1148, lng: 122.9572, elevationMeters: 9, terrainType: 'urban_flat' },
  { id: 'n_capitol', label: 'Provincial Capitol Complex', municipality: 'Daet', barangay: 'Poblacion (Brgy. I–VIII)', lat: 14.1128, lng: 122.955, elevationMeters: 18, terrainType: 'inland_elevated' },
  { id: 'n_pamorangon', label: 'Brgy. Pamorangon Junction', municipality: 'Daet', barangay: 'Pamorangon', lat: 14.1225, lng: 122.9485, elevationMeters: 15, terrainType: 'inland_elevated' },
  { id: 'n_camambugan', label: 'Brgy. Camambugan Diversion', municipality: 'Daet', barangay: 'Camambugan', lat: 14.1178, lng: 122.9465, elevationMeters: 17, terrainType: 'inland_elevated' },
  { id: 'n_lagon', label: 'Brgy. Lag-on Elevated Junction', municipality: 'Daet', barangay: 'Lag-on', lat: 14.1149, lng: 122.938, elevationMeters: 26, terrainType: 'inland_elevated' },
  { id: 'n_alawihao', label: 'Brgy. Alawihao Bypass', municipality: 'Daet', barangay: 'Alawihao', lat: 14.1065, lng: 122.9435, elevationMeters: 24, terrainType: 'inland_elevated' },
  { id: 'n_magang', label: 'Brgy. Magang Corridor', municipality: 'Daet', barangay: 'Magang', lat: 14.1007, lng: 122.9549, elevationMeters: 21, terrainType: 'inland_elevated' },
  { id: 'n_calasgasan', label: 'Brgy. Calasgasan Upland Terrace', municipality: 'Daet', barangay: 'Calasgasan', lat: 14.0985, lng: 122.9395, elevationMeters: 38, terrainType: 'highland' },
  { id: 'n_borabod', label: 'Brgy. Borabod East Corridor', municipality: 'Daet', barangay: 'Borabod', lat: 14.1125, lng: 122.9718, elevationMeters: 8, terrainType: 'riverbank' },
  { id: 'n_mercedes_west', label: 'Daet–Mercedes Highway Midpoint', municipality: 'Mercedes', barangay: 'San Roque', lat: 14.1105, lng: 122.9905, elevationMeters: 10, terrainType: 'coastal' },
  { id: 'n_mercedes_port', label: 'Mercedes Poblacion & Coastal Port', municipality: 'Mercedes', barangay: 'Poblacion', lat: 14.1093, lng: 123.0109, elevationMeters: 4, terrainType: 'coastal' },
  { id: 'n_basud_north', label: 'Maharlika Hwy – Mampili Ridge', municipality: 'Basud', barangay: 'Mampili', lat: 14.0865, lng: 122.9615, elevationMeters: 31, terrainType: 'highland' },
  { id: 'n_basud_center', label: 'Basud Municipal Center', municipality: 'Basud', barangay: 'Poblacion', lat: 14.0715, lng: 122.9688, elevationMeters: 44, terrainType: 'highland' },
  { id: 'n_talisay_south', label: 'Talisay – San Isidro Approach', municipality: 'Talisay', barangay: 'San Isidro', lat: 14.1265, lng: 122.9325, elevationMeters: 19, terrainType: 'inland_elevated' },
  { id: 'n_talisay_center', label: 'Talisay Municipal Plaza', municipality: 'Talisay', barangay: 'Poblacion', lat: 14.1356, lng: 122.9244, elevationMeters: 22, terrainType: 'inland_elevated' },
  { id: 'n_vinzons_center', label: 'Vinzons Town Center', municipality: 'Vinzons', barangay: 'Poblacion', lat: 14.1739, lng: 122.9081, elevationMeters: 11, terrainType: 'coastal' },
];

const BASE_GRAPH_TIMESTAMP = '2026-01-01T00:00:00.000Z';

function baseSegment(
  id: string,
  name: string,
  fromNodeId: string,
  toNodeId: string,
  distanceKm: number,
  opts: { isBridge?: boolean; isElevated?: boolean; pavedForWheelchair?: boolean } = {}
): RoadSegment {
  return {
    id,
    name,
    fromNodeId,
    toNodeId,
    distanceKm,
    isBridge: Boolean(opts.isBridge),
    isElevated: Boolean(opts.isElevated),
    pavedForWheelchair: opts.pavedForWheelchair ?? true,
    status: 'unconfirmed',
    floodDepthCm: null,
    conditionNote: 'Live road condition unconfirmed.',
    provenance: {
      dataOrigin: 'verified_backend',
      sourceName: 'OpenStreetMap Camarines Norte Base Road Topology',
      sourceUrl: 'https://operations.osmfoundation.org/policies/tiles/',
      issuedAt: BASE_GRAPH_TIMESTAMP,
      fetchedAt: BASE_GRAPH_TIMESTAMP,
      expiresAt: null,
      verificationStatus: 'unverified',
    },
  };
}

export const CAMARINES_NORTE_BASE_ROAD_SEGMENTS: RoadSegment[] = [
  baseSegment('r_bagasbas_blvd', 'Bagasbas Beachfront Blvd', 'n_bagasbas_coast', 'n_bagasbas_airport', 1.08),
  baseSegment('r_airport_gahonon', 'Bagasbas – Gahonon Ave', 'n_bagasbas_airport', 'n_gahonon', 1.18),
  baseSegment('r_airport_pamorangon', 'Bagasbas North Bypass (Inland)', 'n_bagasbas_airport', 'n_pamorangon', 3.1, { isElevated: true }),
  baseSegment('r_gahonon_bridge', 'Vinzons Ave – Daet River Bridge', 'n_gahonon', 'n_daet_bridge', 0.86, { isBridge: true }),
  baseSegment('r_gahonon_pamorangon', 'Gahonon – Pamorangon Inland Link', 'n_gahonon', 'n_pamorangon', 1.96, { isElevated: true }),
  baseSegment('r_bridge_plaza', 'Vinzons Ave Downtown', 'n_daet_bridge', 'n_daet_plaza', 0.62),
  baseSegment('r_plaza_capitol', 'F. Pimentel Ave (Capitol Approach)', 'n_daet_plaza', 'n_capitol', 0.34, { isElevated: true }),
  baseSegment('r_plaza_borabod', 'J. Lukban St – Borabod East', 'n_daet_plaza', 'n_borabod', 1.6, { isBridge: true }),
  baseSegment('r_borabod_gahonon', 'Borabod – Gahonon Connector', 'n_borabod', 'n_gahonon', 1.45, { pavedForWheelchair: false }),
  baseSegment('r_borabod_mercedes_west', 'Daet – Mercedes Road (West)', 'n_borabod', 'n_mercedes_west', 2.04),
  baseSegment('r_mercedes_coastal', 'Mercedes Coastal Access Road', 'n_mercedes_west', 'n_mercedes_port', 2.21, { isBridge: true }),
  baseSegment('r_mercedes_magang', 'San Roque – Magang Southern Cutoff', 'n_mercedes_west', 'n_magang', 3.98, { isElevated: true }),
  baseSegment('r_capitol_camambugan', 'Moreno St – Camambugan Link', 'n_capitol', 'n_camambugan', 1.07, { isElevated: true }),
  baseSegment('r_capitol_magang', 'Maharlika Hwy (Capitol – Magang)', 'n_capitol', 'n_magang', 1.35, { isElevated: true }),
  baseSegment('r_capitol_alawihao', 'Capitol – Alawihao Relief Road', 'n_capitol', 'n_alawihao', 1.42, { isElevated: true }),
  baseSegment('r_pamorangon_camambugan', 'Pamorangon – Camambugan Road', 'n_pamorangon', 'n_camambugan', 0.58, { isElevated: true }),
  baseSegment('r_camambugan_lagon', 'Maharlika Hwy (Camambugan – Lag-on)', 'n_camambugan', 'n_lagon', 0.98, { isElevated: true }),
  baseSegment('r_lagon_alawihao', 'Lag-on – Alawihao Elevated Bypass', 'n_lagon', 'n_alawihao', 1.1, { isElevated: true }),
  baseSegment('r_alawihao_calasgasan', 'Calasgasan Upland Evacuation Road', 'n_alawihao', 'n_calasgasan', 1.0, { isElevated: true }),
  baseSegment('r_magang_alawihao', 'Magang – Alawihao Crossroad', 'n_magang', 'n_alawihao', 1.39, { isElevated: true }),
  baseSegment('r_magang_calasgasan', 'Magang – Calasgasan Ridge Road', 'n_magang', 'n_calasgasan', 1.68, { isElevated: true }),
  baseSegment('r_magang_basud_north', 'Maharlika Hwy (Magang – Mampili)', 'n_magang', 'n_basud_north', 1.73, { isElevated: true }),
  baseSegment('r_basud_north_center', 'Maharlika Hwy – Basud Poblacion', 'n_basud_north', 'n_basud_center', 1.85, { isElevated: true }),
  baseSegment('r_lagon_talisay_south', 'Lag-on – San Isidro Road', 'n_lagon', 'n_talisay_south', 1.42, { isElevated: true }),
  baseSegment('r_pamorangon_talisay_south', 'Pamorangon – Talisay Diversion', 'n_pamorangon', 'n_talisay_south', 1.78, { isElevated: true }),
  baseSegment('r_talisay_main', 'Talisay Municipal Highway', 'n_talisay_south', 'n_talisay_center', 1.34, { isElevated: true }),
  baseSegment('r_talisay_vinzons', 'Talisay – Vinzons National Road', 'n_talisay_center', 'n_vinzons_center', 4.61, { isBridge: true }),
];

/**
 * STRICTLY VERIFIED PUBLIC DIRECTORY ENTRIES ONLY.
 * Every entry carries a direct verifiable source URL, review date, and explicit limits.
 * No unsupported triage claims, 24-hour guarantees, radio frequencies, or unverified numbers.
 * A published listing is not proof of current availability.
 */
export const VERIFIED_CAMARINES_NORTE_HOTLINES: EmergencyHotline[] = [
  {
    id: 'hl_national_911',
    name: 'National Emergency Line (Unified 911)',
    category: 'national',
    municipality: 'Philippines Nationwide',
    numbers: ['911'],
    sourceLabel: 'DILG Unified 911 Announcement',
    sourceUrl:
      'https://www.dilg.gov.ph/article/one-number-for-all-emergencies-unified-911-to-launch-nationwide-16890',
    reviewedDate: '2026-03-01',
    limits:
      'National coverage for medical, police, fire, and disaster emergencies. A published number is not proof of immediate availability.',
  },
  {
    id: 'hl_ndrrmc',
    name: 'NDRRMC Disaster Information Line',
    category: 'drrmo',
    municipality: 'Philippines Nationwide',
    numbers: ['(02) 8911-1406'],
    sourceLabel: 'eGov Philippines eHotlines Directory',
    sourceUrl: 'https://ehotlines.e.gov.ph/',
    reviewedDate: '2026-03-01',
    limits:
      'National disaster information directory listing. Verify local municipal and barangay hotlines directly.',
  },
  {
    id: 'hl_bfp_daet',
    name: 'Daet Fire Station (BFP Region V)',
    category: 'fire',
    municipality: 'Daet',
    numbers: ['0920-574-7702'],
    address: 'Daet, Camarines Norte',
    sourceLabel: 'BFP Region V Public Document (2025, p. 26)',
    sourceUrl:
      'https://region5.bfp.gov.ph/wp-content/uploads/2025/01/6th-Edition-PBDs_DOG-FOOD-2025.pdf#page=26',
    reviewedDate: '2025-01-31',
    limits:
      'Published in January 2025. Check BFP Region V for updates before relying on this listing; published listing is not proof of availability.',
  },
  {
    id: 'hl_cnph',
    name: 'Camarines Norte Provincial Hospital',
    category: 'hospital',
    municipality: 'Daet',
    numbers: ['09480212783'],
    address: 'Bagasbas Road, Daet, Camarines Norte',
    sourceLabel: 'PhilHealth Accredited Hospitals Directory (p. 42)',
    sourceUrl:
      'https://www.philhealth.gov.ph/partners/providers/facilities/accredited/HOSP_022826.pdf#page=42',
    reviewedDate: '2026-02-28',
    limits:
      'General hospital telephone listed in PhilHealth directory dated February 28, 2026. Does not confirm emergency room or 24-hour staffing.',
  },
  {
    id: 'hl_daet_doctors',
    name: 'Daet Doctors Hospital',
    category: 'hospital',
    municipality: 'Daet',
    numbers: ['(054) 875-5592'],
    address: 'Governor Panotes Avenue, Daet, Camarines Norte',
    sourceLabel: 'PhilHealth Accredited Hospitals Directory (p. 42)',
    sourceUrl:
      'https://www.philhealth.gov.ph/partners/providers/facilities/accredited/HOSP_022826.pdf#page=42',
    reviewedDate: '2026-02-28',
    limits:
      'General hospital telephone listed in PhilHealth directory dated February 28, 2026. A published number is not proof of availability.',
  },
];
