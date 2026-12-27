export type DataSourceMode = 'live' | 'demo';

export type DataOrigin = 'official_api' | 'verified_backend' | 'demonstration';

export type VerificationStatus = 'verified' | 'unverified' | 'demonstration';

export interface ProvenanceMetadata {
  dataOrigin: DataOrigin;
  sourceName: string;
  sourceUrl?: string | null;
  advisoryRef?: string | null;
  issuedAt: string;
  fetchedAt: string;
  expiresAt: string | null;
  verificationStatus: VerificationStatus;
}

export type DisasterType =
  | 'flood'
  | 'typhoon'
  | 'storm_surge'
  | 'earthquake'
  | 'fire'
  | 'heat'
  | 'volcanic'
  | 'landslide';

export type HazardSeverity = 'advisory' | 'moderate' | 'high' | 'critical';

export type AlertCategory =
  | 'typhoon'
  | 'flood'
  | 'earthquake'
  | 'volcanic'
  | 'extreme_heat'
  | 'evacuation_advisory'
  | 'evacuation_order'
  | 'route_safety_warning'
  | 'all_clear';

export type AlertSeverity = 'info' | 'warning' | 'critical';

export type ShelterOperationalStatus =
  | 'open'
  | 'full'
  | 'closed'
  | 'damaged'
  | 'unconfirmed';

export type RoadStatus =
  | 'passable'
  | 'congested'
  | 'flooded'
  | 'collapsed'
  | 'debris_blocked'
  | 'unconfirmed';

export type AccessibilityNeed =
  | 'pwd_mobility'
  | 'pwd_visual'
  | 'pwd_hearing'
  | 'elderly'
  | 'pregnant'
  | 'chronic_illness'
  | 'mobility_assistance'
  | 'other';

export interface AccessibilityPreferences {
  largeText: boolean;
  highContrast: boolean;
  simplifiedNavigation: boolean;
  largeTouchTargets: boolean;
}

export type GpsPermissionState = 'unknown' | 'granted' | 'denied' | 'unavailable';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface LocationFix extends GeoPoint {
  accuracyMeters: number | null;
  source: 'gps' | 'manual_reference' | 'demo_preset';
  label?: string;
  updatedAt: string;
}

export interface AuthSession {
  mode: 'guest' | 'authenticated';
  uid: string;
  email: string | null;
  emailVerified: boolean;
  restoredAt: string;
}

export interface CivilianProfile {
  uid: string;
  isGuest: boolean;
  fullName: string;
  phone: string;
  email: string;
  homeAddress: string;
  municipality: string;
  barangay: string;
  accessibilityNeeds: AccessibilityNeed[];
  otherAccessibilityNote: string;
  accessibilityPrefs: AccessibilityPreferences;
  updatedAt: string;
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
  floodDepthCm: number | null;
  conditionNote?: string;
  provenance: ProvenanceMetadata;
}

export interface HazardZone {
  id: string;
  name: string;
  type: DisasterType;
  severity: HazardSeverity;
  center: GeoPoint;
  radiusMeters: number;
  municipality: string;
  affectedBarangays: string[];
  description: string;
  precautionaryActions: string[];
  isOfficialAdvisory: boolean;
  provenance: ProvenanceMetadata;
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
  /** Null when reliable real-time capacity data is unavailable. Never fabricated. */
  capacity: number | null;
  /** Null when reliable real-time occupancy data is unavailable. Never fabricated. */
  currentOccupancy: number | null;
  operationalStatus: ShelterOperationalStatus;
  lastVerifiedAt: string | null;
  equippedFor: DisasterType[];
  facilities: string[];
  accessibility: ShelterAccessibility;
  contactNumber: string | null;
  notes?: string;
  provenance: ProvenanceMetadata;
}

export interface CivilianAlert {
  id: string;
  /** Stable external or feed-provided identifier used for notification deduplication. */
  sourceAlertId?: string;
  title: string;
  message: string;
  category: AlertCategory;
  severity: AlertSeverity;
  disasterType: DisasterType;
  affectedArea: string;
  municipality: string;
  affectedBarangays: string[];
  center?: GeoPoint | null;
  radiusKm?: number | null;
  recommendedAction: string;
  isOfficialAdvisory: boolean;
  provenance: ProvenanceMetadata;
  read: boolean;
}

export type ContactInviteStatus =
  | 'not_invited'
  | 'pending'
  | 'accepted'
  | 'declined'
  | 'revoked';

export interface EmergencyContact {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  email: string | null;
  isAppUser: boolean;
  inviteStatus: ContactInviteStatus;
  /** Set ONLY by the backend after recipient independently authenticates and accepts. */
  linkedUserUid: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IncomingContactInvitation {
  contactId: string;
  ownerUid: string;
  ownerName: string;
  ownerEmail: string | null;
  relationship: string;
  inviteStatus: 'pending' | 'accepted' | 'declined' | 'revoked';
  createdAt: string;
}

export interface SharedLocationView {
  shareId: string;
  ownerUid: string;
  ownerName: string;
  active: boolean;
  expiresAt: string;
  lastSharedPoint: GeoPoint | null;
  lastSharedAt: string | null;
  destinationName: string | null;
}

export interface LocationShareSession {
  id: string;
  ownerUid: string;
  active: boolean;
  selectedRecipientIds: string[];
  consentConfirmedAt: string;
  expiresAt: string;
  revokedAt: string | null;
  revocationPendingSync: boolean;
  lastSharedPoint: GeoPoint | null;
  lastSharedAt: string | null;
  destinationName: string | null;
}

export type ShareAttemptOutcome =
  | 'composer_opened'
  | 'cancelled'
  | 'unavailable_on_platform'
  | 'pending_sync'
  | 'confirmed_backend'
  | 'failed';

export interface ContactNotificationLog {
  id: string;
  contactId: string;
  contactName: string;
  phone: string;
  channel: 'in_app_share' | 'sms_compose';
  outcome: ShareAttemptOutcome;
  summary: string;
  createdAt: string;
}

export interface EmergencyHotline {
  id: string;
  name: string;
  category: 'national' | 'drrmo' | 'hospital' | 'fire' | 'police' | 'barangay' | 'ambulance';
  municipality: string;
  barangay?: string;
  numbers: string[];
  address?: string;
  sourceLabel: string;
  sourceUrl: string;
  reviewedDate: string;
  limits: string;
}

export type SafetyStatus = 'safe' | 'evacuating' | 'sheltering' | 'need_help';

export interface PersonalCheckIn {
  id: string;
  ownerUid: string;
  status: SafetyStatus;
  centerId: string | null;
  centerName: string | null;
  /** Separate explicit consent for attaching GPS coordinates to check-in. */
  includeLocationConsent: boolean;
  location: GeoPoint | null;
  note: string;
  notifiedContactIds: string[];
  syncStatus: 'synced' | 'pending_sync' | 'local_only';
  createdAt: string;
  updatedAt: string;
}

export interface NotificationPreferences {
  /** Critical safety alerts cannot be disabled per product policy. */
  criticalSafetyAlertsLocked: true;
  typhoonAlerts: boolean;
  floodWarnings: boolean;
  earthquakeAlerts: boolean;
  volcanicAdvisories: boolean;
  extremeHeatWarnings: boolean;
  evacuationAdvisories: boolean;
  routeSafetyWarnings: boolean;
  allClearAnnouncements: boolean;
  monitoringRadiusKm: number;
}

export interface RouteStep {
  segmentId: string;
  roadName: string;
  fromLabel: string;
  toLabel: string;
  distanceKm: number;
  elevationChangeM: number;
  cautionNotes: string[];
}

export interface AlternativeShelterEvaluation {
  center: EvacuationCenter;
  eligible: boolean;
  exclusionReason?: string;
  straightLineKm: number;
  routeDistanceKm?: number;
  routeRiskLevel?: 'low' | 'moderate' | 'high' | 'unconfirmed';
  hazardIntersectionsCount?: number;
  accessibilityMatchPercent: number;
  capacityStatus: 'available' | 'full' | 'unavailable';
}

export interface CalculatedRoute {
  engineType: 'deterministic_graph_router';
  targetCenter: EvacuationCenter;
  startPoint: GeoPoint;
  startNode: RoadNode;
  startConnectorDistanceKm: number;
  endConnectorDistanceKm: number;
  nodeIds: string[];
  segmentIds: string[];
  /** Mapped road-graph polyline ONLY (never draws straight lines across unmapped gaps). */
  polyline: GeoPoint[];
  steps: RouteStep[];
  totalDistanceKm: number;
  estimatedWalkMinutes: number;
  estimatedVehicleMinutes: number;
  elevationGainMeters: number;
  riskLevel: 'low' | 'moderate' | 'high' | 'unconfirmed';
  hazardIntersectionsCount: number;
  totalHazardPenalty: number;
  intersectedHazardNames: string[];
  avoidedHazardNames: string[];
  avoidedBlockedRoadNames: string[];
  deterministicExplanation: string[];
  uncertaintyNotes: string[];
  disasterContext: DisasterType;
  computedOffline: boolean;
  computedAt: string;
  alternatives: AlternativeShelterEvaluation[];
}

export type DeterministicRouteOutcome =
  | { status: 'route_found'; route: CalculatedRoute }
  | { status: 'invalid_location'; reason: string }
  | { status: 'invalid_graph'; reason: string }
  | { status: 'outside_coverage'; reason: string; distanceToCoverageKm: number }
  | { status: 'no_usable_center'; reason: string; alternatives: AlternativeShelterEvaluation[] }
  | { status: 'no_passable_route'; reason: string; alternatives: AlternativeShelterEvaluation[] };

export interface RouteChangeAssessment {
  status:
    | 'unchanged'
    | 'rerouted_same_destination'
    | 'destination_changed'
    | 'no_safe_alternative';
  reasons: string[];
  previousDestinationName: string;
  newDestinationName: string | null;
  destinationChangedExplicitly: boolean;
  previousRoute: CalculatedRoute;
  newRoute: CalculatedRoute | null;
  uncertaintyWarning?: string;
  evaluatedAt: string;
}

export interface AiHazardInterpretation {
  mode: 'ai_backend' | 'deterministic_fallback';
  providerLabel: string;
  summary: string;
  precautions: string[];
  disclaimer: string;
  generatedAt: string;
}

export type OfflineWriteOperationType =
  | 'profile_update'
  | 'check_in_create'
  | 'check_in_update'
  | 'contact_upsert'
  | 'contact_delete'
  | 'share_session_revoke'
  | 'notification_prefs_update'
  | 'push_token_register';

export interface OfflineWriteOperation {
  id: string;
  idempotencyKey: string;
  ownerUid: string;
  type: OfflineWriteOperationType;
  payload: Record<string, unknown>;
  payloadSummary: string;
  retryCount: number;
  status: 'pending' | 'failed';
  lastError?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MapLayerVisibility {
  hazards: boolean;
  terrain: boolean;
  roads: boolean;
  centers: boolean;
  route: boolean;
}
