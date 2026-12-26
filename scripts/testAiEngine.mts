import assert from 'node:assert/strict';
import {
  INITIAL_EVACUATION_CENTERS,
  INITIAL_HAZARD_ZONES,
  INITIAL_ROAD_NODES,
  INITIAL_ROAD_SEGMENTS,
} from '../src/data/camarinesNorteData.ts';
import {
  calculateBestEvacuationRoute,
  isRouteImpactedByRoad,
} from '../src/engine/aiRoutingEngine.ts';

// 1. Coastal Bagasbas resident during Flood: must skip FULL Daet Central School & CLOSED Mercedes Court
const floodRoute = calculateBestEvacuationRoute({
  userLocation: { lat: 14.1352, lng: 122.9825 }, // Bagasbas Beach
  disasterType: 'flood',
  vulnerabilities: ['elderly', 'pwd_mobility'],
  nodes: INITIAL_ROAD_NODES,
  segments: INITIAL_ROAD_SEGMENTS,
  hazards: INITIAL_HAZARD_ZONES,
  centers: INITIAL_EVACUATION_CENTERS,
});
assert.ok(floodRoute, 'Expected valid flood evacuation route from Bagasbas');
assert.notEqual(floodRoute.targetCenter.id, 'ec_daet_central_school', 'Must skip FULL shelter');
assert.notEqual(floodRoute.targetCenter.id, 'ec_mercedes_court', 'Must skip CLOSED coastal shelter');
assert.equal(floodRoute.targetCenter.status, 'open');
assert.ok(floodRoute.targetCenter.equippedFor.includes('flood'));
assert.ok(floodRoute.targetCenter.accessibility.pwdRamp, 'Should prioritize PWD ramp for pwd_mobility');
console.log(
  `[PASS 1] Bagasbas Flood Route -> ${floodRoute.targetCenter.name} (${floodRoute.totalDistanceKm} km, Safety ${floodRoute.safetyScore}/100, Segments: ${floodRoute.segmentIds.join(' -> ')})`
);

// 2. Earthquake scenario from Daet Poblacion: must select Earthquake-certified open safe ground (NOT Agro-Sports which is not earthquake-certified)
const quakeRoute = calculateBestEvacuationRoute({
  userLocation: { lat: 14.115, lng: 122.9575 },
  disasterType: 'earthquake',
  vulnerabilities: [],
  nodes: INITIAL_ROAD_NODES,
  segments: INITIAL_ROAD_SEGMENTS,
  hazards: INITIAL_HAZARD_ZONES,
  centers: INITIAL_EVACUATION_CENTERS,
});
assert.ok(quakeRoute, 'Expected valid earthquake route');
assert.ok(quakeRoute.targetCenter.equippedFor.includes('earthquake'), 'Must select earthquake-certified safe ground');
assert.notEqual(quakeRoute.targetCenter.id, 'ec_agro_sports', 'Agro-Sports is enclosed and excluded for earthquake');
console.log(
  `[PASS 2] Poblacion Earthquake Route -> ${quakeRoute.targetCenter.name} (${quakeRoute.totalDistanceKm} km, Safety ${quakeRoute.safetyScore}/100)`
);

// 3. Dynamic Route Recalculation: block the FIRST segment of a Gahonon civilian's active route and verify detour!
const gahononBefore = calculateBestEvacuationRoute({
  userLocation: { lat: 14.1245, lng: 122.9665 }, // Brgy. Gahonon
  disasterType: 'flood',
  vulnerabilities: [],
  nodes: INITIAL_ROAD_NODES,
  segments: INITIAL_ROAD_SEGMENTS,
  hazards: INITIAL_HAZARD_ZONES,
  centers: INITIAL_EVACUATION_CENTERS,
});
assert.ok(gahononBefore && gahononBefore.segmentIds.length > 0);
const roadToBlock = gahononBefore.segmentIds[0];
assert.equal(isRouteImpactedByRoad(gahononBefore, roadToBlock), true);

const updatedRoads = INITIAL_ROAD_SEGMENTS.map((s) =>
  s.id === roadToBlock ? { ...s, status: 'flooded' as const, floodDepthCm: 90 } : s
);

const gahononAfter = calculateBestEvacuationRoute({
  userLocation: { lat: 14.1245, lng: 122.9665 },
  disasterType: 'flood',
  vulnerabilities: [],
  nodes: INITIAL_ROAD_NODES,
  segments: updatedRoads,
  hazards: INITIAL_HAZARD_ZONES,
  centers: INITIAL_EVACUATION_CENTERS,
});
assert.ok(gahononAfter, 'Expected valid recalculated detour after road closure');
assert.equal(
  gahononAfter.segmentIds.includes(roadToBlock),
  false,
  'Recalculated route MUST NOT traverse the flooded road segment'
);
console.log(
  `[PASS 3] Dynamic Recalculation: Blocked ${roadToBlock} -> Rerouted via [${gahononAfter.segmentIds.join(' -> ')}] to ${gahononAfter.targetCenter.name}`
);

// 4. Offline Mode computation verification
const offlineRoute = calculateBestEvacuationRoute({
  userLocation: { lat: 14.1093, lng: 123.0109 }, // Mercedes Coastal Port (local shelter CLOSED)
  disasterType: 'storm_surge',
  vulnerabilities: ['pregnant'],
  nodes: INITIAL_ROAD_NODES,
  segments: INITIAL_ROAD_SEGMENTS,
  hazards: INITIAL_HAZARD_ZONES,
  centers: INITIAL_EVACUATION_CENTERS,
  isOffline: true,
});
assert.ok(offlineRoute && offlineRoute.computedOffline);
assert.notEqual(offlineRoute.targetCenter.id, 'ec_mercedes_court');
console.log(
  `[PASS 4] Mercedes Storm Surge (Offline Mode) -> ${offlineRoute.targetCenter.name} (${offlineRoute.totalDistanceKm} km)`
);

console.log('\nALL AI GEO-MAPPING & DYNAMIC RECALCULATION TESTS PASSED!');
