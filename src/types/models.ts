export type UserRole = 'civilian' | 'admin';

export type DisasterType =
  | 'flood'
  | 'typhoon'
  | 'earthquake'
  | 'fire'
  | 'heat'
  | 'storm_surge'
  | 'volcanic'
  | 'landslide';

export type VulnerabilityFlag =
  | 'pwd_mobility'
  | 'pwd_visual'
  | 'pwd_hearing'
  | 'pregnant'
  | 'elderly'
  | 'chronic_illness'
  | 'infant_care'
  | 'needs_transport';

export type EvacuationStatus =
  | 'normal'
  | 'preparing'
  | 'evacuating'
  | 'self_reported_safe'
  | 'admin_confirmed_safe'
  | 'needs_assistance';

export type ShelterStatus = 'open' | 'full' | 'closed' | 'damaged';

export type RoadStatus =
  | 'passable'
  | 'congested'
  | 'flooded'
  | 'collapsed'
  | 'debris_blocked';

export type HazardSeverity = 'advisory' | 'moderate' | 'high' | 'critical';

export type HazardVerificationStatus =
  | 'pending_admin'
  | 'confirmed'
  | 'resolved'
  | 'dismissed';

export type HazardSource = 'PAGASA' | 'PHIVOLCS' | 'NDRRMC' | 'LGU_FIELD';

export type AlertCategory =
  | 'early_warning'
  | 'evacuation_order'
  | 'route_recalculation'
  | 'shelter_update'
  | 'all_clear'
  | 'auto_threshold';

export type AlertSeverity = 'info' | 'warning' | 'critical';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface RoadNode {
  id: string;
  label: string;
  municipality: string;
  barangay: string;
  lat: number;
  lng: number;
  elevationMeters: number;
  terrainType: 'coastal' | 'riverbank' | 'urban_flat' | 'inland_elevated' | 'highland';
}

export interface RoadSegment {
  id: string;
  name: string;
  fromNodeId: string;
  toNodeId: string;
  distanceKm: number;
  isBridge: boolean;
  isElevated: boolean;
  pavedForWheelchair: boolean;
  status: RoadStatus;
  floodDepthCm: number;
  reason?: string;
  updatedBy: string;
  updatedAt: string;
}

export interface HazardZone {
  id: string;
  name: string;
  type: DisasterType;
  source: HazardSource;
  severity: HazardSeverity;
  verificationStatus: HazardVerificationStatus;
  center: GeoPoint;
  radiusMeters: number;
  municipality: string;
  affectedBarangays: string[];
  description: string;
  advisoryRef: string;
  autoThresholdTriggered: boolean;
  confirmedBy?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ShelterAccessibility {
  pwdRamp: boolean;
  medicalStation: boolean;
  prenatalCare: boolean;
  elderlyPriority: boolean;
  backupPower: boolean;
  cleanWater: boolean;
}

export interface EvacuationCenter {
  id: string;
  name: string;
  municipality: string;
  barangay: string;
  address: string;
  lat: number;
  lng: number;
  nearestNodeId: string;
  elevationMeters: number;
  capacity: number;
  currentOccupancy: number;
  status: ShelterStatus;
  equippedFor: DisasterType[];
  accessibility: ShelterAccessibility;
  contactNumber: string;
  notes?: string;
  updatedBy: string;
  updatedAt: string;
}

export interface EmergencyContact {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  email?: string;
  isAppUser: boolean;
  inviteStatus: 'pending' | 'accepted' | 'sms_only';
  lastNotifiedAt?: string | null;
}

export interface SmsDispatchLog {
  id: string;
  contactId: string;
  contactName: string;
  phone: string;
  channel: 'in_app_live' | 'sms';
  message: string;
  timestamp: string;
  deliveredOfflineQueued: boolean;
}

export interface EmergencyHotline {
  id: string;
  name: string;
  category: 'drrmo' | 'hospital' | 'fire' | 'police' | 'coast_guard' | 'national' | 'barangay';
  municipality: string;
  barangay?: string;
  numbers: string[];
  radioFreq?: string;
  address?: string;
  available24x7: boolean;
}

export interface CivilianProfile {
  uid: string;
  role: UserRole;
  isGuest: boolean;
  fullName: string;
  phone: string;
  municipality: string;
  barangay: string;
  homeAddress: string;
  vulnerabilities: VulnerabilityFlag[];
  accessibilityMode: boolean;
  locationSharingEnabled: boolean;
  gpsPermissionGranted: boolean;
  offlineMapCachedAt: string | null;
  lastLocation: GeoPoint & { accuracyMeters: number; updatedAt: string };
  evacuationStatus: EvacuationStatus;
  assignedCenterId: string | null;
  checkedInCenterId: string | null;
  checkedInAt: string | null;
  adminVerifiedBy: string | null;
  adminVerifiedAt: string | null;
  contacts: EmergencyContact[];
}

export interface BroadcastAlert {
  id: string;
  title: string;
  message: string;
  category: AlertCategory;
  severity: AlertSeverity;
  triggerType: 'automatic' | 'manual_admin';
  disasterType: DisasterType;
  source: HazardSource | 'LGU_ADMIN' | 'AI_ENGINE';
  targetMunicipalities: string[];
  targetBarangays: string[];
  targetCenter?: GeoPoint | null;
  targetRadiusKm?: number | null;
  issuedBy: string;
  active: boolean;
  createdAt: string;
  read?: boolean;
}

export interface CheckInRecord {
  id: string;
  civilianUid: string;
  civilianName: string;
  phone: string;
  municipality: string;
  barangay: string;
  centerId: string | null;
  centerName: string | null;
  status: EvacuationStatus;
  vulnerabilities: VulnerabilityFlag[];
  lat: number;
  lng: number;
  note: string;
  verifiedByAdminUid: string | null;
  verifiedAt: string | null;
  sarDispatched: boolean;
  sarTeamAssigned: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AgencyFeedItem {
  id: string;
  source: HazardSource;
  advisoryRef: string;
  title: string;
  summary: string;
  disasterType: DisasterType;
  severity: HazardSeverity;
  center: GeoPoint;
  radiusMeters: number;
  municipality: string;
  affectedBarangays: string[];
  exceedsAutoThreshold: boolean;
  metricLabel: string;
  receivedAt: string;
  status: 'pending_review' | 'confirmed_alert' | 'escalated_evacuation' | 'dismissed';
}

export interface RouteStep {
  segmentId: string;
  roadName: string;
  fromLabel: string;
  toLabel: string;
  distanceKm: number;
  elevationChangeM: number;
  cautionNote?: string;
}

export interface AlternativeShelterEvaluation {
  center: EvacuationCenter;
  eligible: boolean;
  exclusionReason?: string;
  straightLineKm: number;
  routeDistanceKm?: number;
  safetyScore?: number;
  accessibilityMatchScore: number;
}

export interface CalculatedRoute {
  targetCenter: EvacuationCenter;
  startPoint: GeoPoint;
  startNode: RoadNode;
  nodeIds: string[];
  segmentIds: string[];
  polyline: GeoPoint[];
  steps: RouteStep[];
  totalDistanceKm: number;
  estimatedWalkMinutes: number;
  estimatedVehicleMinutes: number;
  safetyScore: number; // 0-100
  hazardAvoidancePercent: number;
  avoidedHazards: string[];
  avoidedBlockedRoads: string[];
  aiReasoning: string[];
  disasterContext: DisasterType;
  computedOffline: boolean;
  computedAt: string;
  alternatives: AlternativeShelterEvaluation[];
}

export interface OfflineSyncItem {
  id: string;
  type: 'check_in' | 'sos' | 'location_update' | 'profile_update';
  payloadSummary: string;
  createdAt: string;
}

export interface MapLayerVisibility {
  hazards: boolean;
  terrain: boolean;
  roads: boolean;
  centers: boolean;
  route: boolean;
  civilians: boolean;
}
