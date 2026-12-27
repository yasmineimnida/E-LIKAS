import type {
  CivilianAlert,
  EvacuationCenter,
  HazardZone,
  ProvenanceMetadata,
  RoadSegment,
} from '../types/models';

/**
 * ISOLATED DEMONSTRATION DATASET
 * Loaded ONLY when the civilian explicitly enables "Isolated Demonstration Mode".
 * Timestamps are generated relative to `nowMs` so demonstration scenarios stay
 * usable as time passes without ever mutating official live record timestamps.
 */

function freshDemoTimestamps(nowMs: number = Date.now()) {
  return {
    issuedAt: new Date(nowMs - 20 * 60 * 1000).toISOString(),
    fetchedAt: new Date(nowMs - 5 * 60 * 1000).toISOString(),
    expiresAt: new Date(nowMs + 24 * 60 * 60 * 1000).toISOString(),
  };
}

function demoProvenance(
  sourceLabel: string,
  ref: string,
  nowMs: number = Date.now()
): ProvenanceMetadata {
  const ts = freshDemoTimestamps(nowMs);
  return {
    dataOrigin: 'demonstration',
    sourceName: `${sourceLabel} (Sample)`,
    sourceUrl: null,
    advisoryRef: ref,
    issuedAt: ts.issuedAt,
    fetchedAt: ts.fetchedAt,
    expiresAt: ts.expiresAt,
    verificationStatus: 'demonstration',
  };
}

export function buildDemoEvacuationCenters(nowMs: number = Date.now()): EvacuationCenter[] {
  const ts = freshDemoTimestamps(nowMs);
  return [
    {
      id: 'ec_agro_sports',
      name: 'Camarines Norte Agro-Sports Center',
      municipality: 'Daet',
      barangay: 'Poblacion (Brgy. I–VIII)',
      address: 'Provincial Capitol Complex, F. Pimentel Ave, Daet, Camarines Norte',
      lat: 14.1128,
      lng: 122.955,
      nearestNodeId: 'n_capitol',
      elevationMeters: 18,
      capacity: 800,
      currentOccupancy: 310,
      operationalStatus: 'open',
      lastVerifiedAt: ts.issuedAt,
      equippedFor: ['flood', 'typhoon', 'storm_surge', 'heat', 'fire'],
      facilities: ['Covered Court', 'Backup Generator', 'First-Aid Area', 'Restrooms', 'Potable Water'],
      accessibility: {
        pwdRamp: true,
        medicalStation: true,
        prenatalCare: true,
        elderlyPriority: true,
        backupPower: true,
        cleanWater: true,
      },
      contactNumber: null,
      notes: 'Indoor sports facility with accessible entrances and backup power.',
      provenance: demoProvenance('Camarines Norte Shelter Registry', 'DEMO-EC-01', nowMs),
    },
    {
      id: 'ec_capitol_grounds',
      name: 'Provincial Capitol Open Assembly Grounds',
      municipality: 'Daet',
      barangay: 'Poblacion (Brgy. I–VIII)',
      address: 'Provincial Capitol Lawn, F. Pimentel Ave, Daet',
      lat: 14.1121,
      lng: 122.9559,
      nearestNodeId: 'n_capitol',
      elevationMeters: 19,
      capacity: null,
      currentOccupancy: null,
      operationalStatus: 'open',
      lastVerifiedAt: ts.issuedAt,
      equippedFor: ['earthquake', 'fire', 'volcanic'],
      facilities: ['Wide Open Assembly Field', 'Emergency Lighting'],
      accessibility: {
        pwdRamp: true,
        medicalStation: true,
        prenatalCare: false,
        elderlyPriority: true,
        backupPower: true,
        cleanWater: true,
      },
      contactNumber: null,
      notes: 'Open civic assembly lawn; live capacity figures are not currently reported.',
      provenance: demoProvenance('Camarines Norte Shelter Registry', 'DEMO-EC-02', nowMs),
    },
    {
      id: 'ec_lagon_hub',
      name: 'Brgy. Lag-on Elevated Evacuation Hub',
      municipality: 'Daet',
      barangay: 'Lag-on',
      address: 'Maharlika Hwy, Brgy. Lag-on, Daet',
      lat: 14.1152,
      lng: 122.9378,
      nearestNodeId: 'n_lagon',
      elevationMeters: 26,
      capacity: 450,
      currentOccupancy: 180,
      operationalStatus: 'open',
      lastVerifiedAt: ts.issuedAt,
      equippedFor: ['flood', 'typhoon', 'storm_surge', 'earthquake', 'heat'],
      facilities: ['Elevated Reinforced Hall', 'Medical Desk', 'PWD Accessible Restroom', 'Generator'],
      accessibility: {
        pwdRamp: true,
        medicalStation: true,
        prenatalCare: true,
        elderlyPriority: true,
        backupPower: true,
        cleanWater: true,
      },
      contactNumber: null,
      notes: 'Elevated inland evacuation hub along Maharlika Highway.',
      provenance: demoProvenance('Camarines Norte Shelter Registry', 'DEMO-EC-03', nowMs),
    },
    {
      id: 'ec_calasgasan_upland',
      name: 'Calasgasan Upland Evacuation Complex',
      municipality: 'Daet',
      barangay: 'Calasgasan',
      address: 'Calasgasan Highland Rd, Daet',
      lat: 14.0985,
      lng: 122.9395,
      nearestNodeId: 'n_calasgasan',
      elevationMeters: 38,
      capacity: null,
      currentOccupancy: null,
      operationalStatus: 'open',
      lastVerifiedAt: ts.issuedAt,
      equippedFor: ['flood', 'typhoon', 'storm_surge', 'earthquake', 'volcanic', 'heat'],
      facilities: ['Highland Hall', 'Maternity Corner', 'PWD Ramp', 'Water Storage'],
      accessibility: {
        pwdRamp: true,
        medicalStation: true,
        prenatalCare: true,
        elderlyPriority: true,
        backupPower: true,
        cleanWater: true,
      },
      contactNumber: null,
      notes: 'High-elevation upland complex; live capacity figures are not currently reported.',
      provenance: demoProvenance('Camarines Norte Shelter Registry', 'DEMO-EC-04', nowMs),
    },
    {
      id: 'ec_daet_central_school',
      name: 'Daet Central Elementary School Shelter',
      municipality: 'Daet',
      barangay: 'Poblacion (Brgy. I–VIII)',
      address: 'Vinzons Ave, Daet Poblacion',
      lat: 14.1155,
      lng: 122.9585,
      nearestNodeId: 'n_daet_plaza',
      elevationMeters: 9,
      capacity: 350,
      currentOccupancy: 350,
      operationalStatus: 'full',
      lastVerifiedAt: ts.issuedAt,
      equippedFor: ['typhoon', 'heat', 'fire'],
      facilities: ['Classrooms', 'Water Tap'],
      accessibility: {
        pwdRamp: false,
        medicalStation: false,
        prenatalCare: false,
        elderlyPriority: false,
        backupPower: false,
        cleanWater: true,
      },
      contactNumber: null,
      notes: 'Central school facility currently at full capacity.',
      provenance: demoProvenance('Camarines Norte Shelter Registry', 'DEMO-EC-05', nowMs),
    },
    {
      id: 'ec_basud_gym',
      name: 'Basud Municipal Gymnasium',
      municipality: 'Basud',
      barangay: 'Poblacion',
      address: 'Maharlika Hwy, Basud, Camarines Norte',
      lat: 14.0715,
      lng: 122.9688,
      nearestNodeId: 'n_basud_center',
      elevationMeters: 44,
      capacity: 650,
      currentOccupancy: 125,
      operationalStatus: 'open',
      lastVerifiedAt: ts.issuedAt,
      equippedFor: ['flood', 'typhoon', 'storm_surge', 'heat', 'volcanic'],
      facilities: ['Municipal Gymnasium', 'Backup Power', 'First-Aid Area'],
      accessibility: {
        pwdRamp: true,
        medicalStation: true,
        prenatalCare: false,
        elderlyPriority: true,
        backupPower: true,
        cleanWater: true,
      },
      contactNumber: null,
      notes: 'Highland municipal shelter south of Daet.',
      provenance: demoProvenance('Camarines Norte Shelter Registry', 'DEMO-EC-06', nowMs),
    },
    {
      id: 'ec_talisay_civic',
      name: 'Talisay Civic Evacuation Center',
      municipality: 'Talisay',
      barangay: 'Poblacion',
      address: 'Municipal Compound, Talisay, Camarines Norte',
      lat: 14.1356,
      lng: 122.9244,
      nearestNodeId: 'n_talisay_center',
      elevationMeters: 22,
      capacity: 400,
      currentOccupancy: 140,
      operationalStatus: 'open',
      lastVerifiedAt: ts.issuedAt,
      equippedFor: ['flood', 'typhoon', 'earthquake', 'heat', 'storm_surge'],
      facilities: ['Civic Center', 'Medical Desk', 'PWD Entrance', 'Water Supply'],
      accessibility: {
        pwdRamp: true,
        medicalStation: true,
        prenatalCare: true,
        elderlyPriority: true,
        backupPower: true,
        cleanWater: true,
      },
      contactNumber: null,
      notes: 'Civic shelter serving Talisay and nearby barangays.',
      provenance: demoProvenance('Camarines Norte Shelter Registry', 'DEMO-EC-07', nowMs),
    },
    {
      id: 'ec_mercedes_court',
      name: 'Mercedes Coastal Covered Court',
      municipality: 'Mercedes',
      barangay: 'Poblacion',
      address: 'Coastal Rd, Mercedes, Camarines Norte',
      lat: 14.1093,
      lng: 123.0109,
      nearestNodeId: 'n_mercedes_port',
      elevationMeters: 4,
      capacity: null,
      currentOccupancy: null,
      operationalStatus: 'closed',
      lastVerifiedAt: ts.issuedAt,
      equippedFor: ['heat', 'fire'],
      facilities: ['Open Covered Court'],
      accessibility: {
        pwdRamp: false,
        medicalStation: false,
        prenatalCare: false,
        elderlyPriority: false,
        backupPower: false,
        cleanWater: false,
      },
      contactNumber: null,
      notes: 'Low-lying coastal facility currently closed.',
      provenance: demoProvenance('Camarines Norte Shelter Registry', 'DEMO-EC-08', nowMs),
    },
  ];
}

export function buildDemoHazardZones(nowMs: number = Date.now()): HazardZone[] {
  return [
    {
      id: 'demo_hz_daet_river',
      name: 'Daet River lowland flood zone',
      type: 'flood',
      severity: 'critical',
      center: { lat: 14.1195, lng: 122.9625 },
      radiusMeters: 680,
      municipality: 'Daet',
      affectedBarangays: ['Gahonon', 'Poblacion (Brgy. I–VIII)', 'Borabod'],
      description:
        'Sample flood zone near Daet River Bridge simulating heavy rainfall overflow.',
      precautionaryActions: [
        'Avoid low-lying riverbank crossings and floodwater.',
        'Move inland toward elevated evacuation centers.',
        'Monitor official PAGASA advisories directly.',
      ],
      isOfficialAdvisory: false,
      provenance: demoProvenance('PAGASA Rainfall', 'DEMO-PAGASA-FL-01', nowMs),
    },
    {
      id: 'demo_hz_bagasbas_surge',
      name: 'Bagasbas coastal storm surge belt',
      type: 'storm_surge',
      severity: 'high',
      center: { lat: 14.1342, lng: 122.9865 },
      radiusMeters: 1050,
      municipality: 'Daet',
      affectedBarangays: ['Bagasbas', 'San Roque'],
      description: 'Sample coastal surge layer along Bagasbas shoreline.',
      precautionaryActions: [
        'Evacuate coastal barangays before high tide.',
        'Prepare emergency go-bag, medicines, and dry documents.',
      ],
      isOfficialAdvisory: false,
      provenance: demoProvenance('PAGASA Storm Surge', 'DEMO-PAGASA-SS-02', nowMs),
    },
    {
      id: 'demo_hz_market_fire',
      name: 'Downtown commercial fire-risk area',
      type: 'fire',
      severity: 'moderate',
      center: { lat: 14.1156, lng: 122.9592 },
      radiusMeters: 240,
      municipality: 'Daet',
      affectedBarangays: ['Poblacion (Brgy. I–VIII)'],
      description: 'Sample high-density commercial fire hazard area.',
      precautionaryActions: [
        'Keep clear of smoke plumes and dense alleyways.',
        'Proceed upwind to open safe grounds.',
      ],
      isOfficialAdvisory: false,
      provenance: demoProvenance('Local Hazard Reference', 'DEMO-FIRE-03', nowMs),
    },
    {
      id: 'demo_hz_heat_pocket',
      name: 'Urban extreme heat index area',
      type: 'heat',
      severity: 'advisory',
      center: { lat: 14.1135, lng: 122.9525 },
      radiusMeters: 420,
      municipality: 'Daet',
      affectedBarangays: ['Poblacion (Brgy. I–VIII)', 'Magang'],
      description: 'Sample extreme heat index hazard layer.',
      precautionaryActions: [
        'Hydrate regularly and limit outdoor exposure between 11 AM and 3 PM.',
        'Check on elderly family members and infants.',
      ],
      isOfficialAdvisory: false,
      provenance: demoProvenance('PAGASA Heat Index', 'DEMO-HEAT-04', nowMs),
    },
  ];
}

export function buildDemoAlerts(nowMs: number = Date.now()): CivilianAlert[] {
  return [
    {
      id: 'demo_alert_1',
      sourceAlertId: 'DEMO-PAGASA-001',
      title: 'Heavy rainfall & flood advisory — Daet River basin',
      message:
        'Simulated heavy rainfall along low-lying Daet River crossings. Sample alert for exploring radius filtering, hazard-avoiding routes, and offline readiness.',
      category: 'flood',
      severity: 'critical',
      disasterType: 'flood',
      affectedArea: 'Brgy. Bagasbas, Gahonon, Borabod & Poblacion (Daet)',
      municipality: 'Daet',
      affectedBarangays: ['Bagasbas', 'Gahonon', 'Borabod', 'Poblacion (Brgy. I–VIII)'],
      center: { lat: 14.1195, lng: 122.9625 },
      radiusKm: 4.5,
      recommendedAction:
        'Follow the inland route toward an elevated shelter and keep your go-bag ready.',
      isOfficialAdvisory: false,
      provenance: demoProvenance('PAGASA Bicol', 'DEMO-PAGASA-001', nowMs),
      read: false,
    },
    {
      id: 'demo_alert_2',
      sourceAlertId: 'DEMO-NDRRMC-002',
      title: 'Coastal storm surge watch — Bagasbas & Mercedes',
      message:
        'Simulated coastal surge watch. Residents near the shoreline should review elevated inland evacuation shelters.',
      category: 'evacuation_advisory',
      severity: 'warning',
      disasterType: 'storm_surge',
      affectedArea: 'Bagasbas Coast (Daet) & Mercedes Shoreline',
      municipality: 'Daet',
      affectedBarangays: ['Bagasbas', 'Poblacion', 'San Roque'],
      center: { lat: 14.1342, lng: 122.9865 },
      radiusKm: 6.0,
      recommendedAction:
        'Avoid coastal roads and review inland shelters such as Lag-on Hub or Calasgasan Upland Complex.',
      isOfficialAdvisory: false,
      provenance: demoProvenance('NDRRMC / PAGASA', 'DEMO-NDRRMC-002', nowMs),
      read: false,
    },
    {
      id: 'demo_alert_3',
      sourceAlertId: 'DEMO-PHIVOLCS-003',
      title: 'Earthquake preparedness bulletin — Bicol segment',
      message:
        'Sample bulletin illustrating how evacuation routes switch to open assembly grounds during seismic events.',
      category: 'earthquake',
      severity: 'info',
      disasterType: 'earthquake',
      affectedArea: 'Camarines Norte',
      municipality: 'Daet',
      affectedBarangays: ['All Barangays'],
      center: { lat: 14.1225, lng: 122.9485 },
      radiusKm: 15.0,
      recommendedAction:
        'Drop, cover, and hold during shaking; move afterward to open assembly areas away from bridges.',
      isOfficialAdvisory: false,
      provenance: demoProvenance('PHIVOLCS', 'DEMO-PHIVOLCS-003', nowMs),
      read: true,
    },
  ];
}

export function buildDemoRoadSegments(
  baseSegments: RoadSegment[],
  nowMs: number = Date.now()
): RoadSegment[] {
  return baseSegments.map((seg) => {
    const demoProv = demoProvenance('Camarines Norte Road Layer', `DEMO-RD-${seg.id}`, nowMs);
    if (seg.id === 'r_bagasbas_blvd') {
      return {
        ...seg,
        status: 'congested',
        floodDepthCm: 10,
        conditionNote: 'Slow coastal traffic (sample)',
        provenance: demoProv,
      };
    }
    return {
      ...seg,
      status: 'passable',
      floodDepthCm: 0,
      conditionNote: 'Passable corridor (sample)',
      provenance: demoProv,
    };
  });
}

export function createDemoInterceptingHazard(
  point: { lat: number; lng: number },
  roadName: string
): HazardZone {
  const now = Date.now();
  return {
    id: `demo_hz_dynamic_${now}`,
    name: `New flood hazard on ${roadName}`,
    type: 'flood',
    severity: 'critical',
    center: point,
    radiusMeters: 420,
    municipality: 'Daet',
    affectedBarangays: ['Active route corridor'],
    description: `Sample flood hazard placed along ${roadName} to preview route monitoring and recalculation.`,
    precautionaryActions: [
      'Avoid the flagged road segment.',
      'Follow the recalculated inland route.',
    ],
    isOfficialAdvisory: false,
    provenance: {
      dataOrigin: 'demonstration',
      sourceName: 'Route recalculation scenario (Sample)',
      sourceUrl: null,
      advisoryRef: `DEMO-REROUTE-${String(now).slice(-4)}`,
      issuedAt: new Date(now).toISOString(),
      fetchedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + 2 * 3600 * 1000).toISOString(),
      verificationStatus: 'demonstration',
    },
  };
}
