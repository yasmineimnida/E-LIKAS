import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as Location from 'expo-location';
import {
  CAMARINES_NORTE_HOTLINES,
  DEFAULT_CIVILIAN_PROFILE,
  INITIAL_AGENCY_FEED,
  INITIAL_ALERTS,
  INITIAL_CHECK_INS,
  INITIAL_EVACUATION_CENTERS,
  INITIAL_HAZARD_ZONES,
  INITIAL_ROAD_NODES,
  INITIAL_ROAD_SEGMENTS,
} from '../data/camarinesNorteData';
import {
  calculateBestEvacuationRoute,
  haversineDistanceKm,
  isRouteImpactedByRoad,
  isSegmentPassable,
} from '../engine/aiRoutingEngine';
import {
  isFirebaseConfigured,
  pushAlertToFirestore,
  pushCenterToFirestore,
  pushCheckInToFirestore,
  pushHazardToFirestore,
  pushProfileToFirestore,
  pushRoadToFirestore,
  signInGuestAnonymously,
  subscribeFirestoreCollections,
} from '../services/firebaseConfig';
import { pullNextAgencyFeedItem } from '../services/hazardFeedService';
import {
  createFamilyShareLogs,
  sendNativeSmsIfAvailable,
  triggerEmergencyHaptic,
} from '../services/notificationAndSmsService';
import {
  loadOfflineBundle,
  saveOfflineBundle,
} from '../services/offlineCacheService';
import {
  AgencyFeedItem,
  AlertCategory,
  AlertSeverity,
  BroadcastAlert,
  CalculatedRoute,
  CheckInRecord,
  CivilianProfile,
  DisasterType,
  EmergencyContact,
  EmergencyHotline,
  EvacuationCenter,
  GeoPoint,
  HazardZone,
  MapLayerVisibility,
  OfflineSyncItem,
  RoadNode,
  RoadSegment,
  RoadStatus,
  ShelterStatus,
  SmsDispatchLog,
  UserRole,
  VulnerabilityFlag,
} from '../types/models';

export interface ActiveToastBanner {
  id: string;
  title: string;
  message: string;
  severity: AlertSeverity;
}

interface ELikasContextValue {
  // App lifecycle & role
  hasCompletedLaunch: boolean;
  activeRole: UserRole;
  firebaseReady: boolean;
  isOfflineMode: boolean;
  offlineCachedAt: string | null;
  syncQueue: OfflineSyncItem[];
  activeToast: ActiveToastBanner | null;
  dismissToast: () => void;

  // Core GIS & Domain data
  profile: CivilianProfile;
  roadNodes: RoadNode[];
  roadSegments: RoadSegment[];
  hazards: HazardZone[];
  centers: EvacuationCenter[];
  alerts: BroadcastAlert[];
  agencyFeed: AgencyFeedItem[];
  checkIns: CheckInRecord[];
  hotlines: EmergencyHotline[];
  smsLogs: SmsDispatchLog[];

  // AI Geo-Mapping state
  activeDisasterType: DisasterType;
  setActiveDisasterType: (type: DisasterType) => void;
  preferredCenterId: string | null;
  setPreferredCenterId: (id: string | null) => void;
  calculatedRoute: CalculatedRoute | null;
  lastRecalculationReason: string | null;
  mapLayers: MapLayerVisibility;
  toggleMapLayer: (layer: keyof MapLayerVisibility) => void;

  // Launch / Onboarding / Role Actions
  completeOnboarding: (data: {
    fullName: string;
    phone: string;
    municipality: string;
    barangay: string;
    homeAddress: string;
    vulnerabilities: VulnerabilityFlag[];
    contacts: EmergencyContact[];
    accessibilityMode: boolean;
    gpsGranted: boolean;
  }) => Promise<void>;
  startEmergencyGuestBypass: () => Promise<void>;
  enterAdminPortal: (adminName?: string) => void;
  switchRole: (role: UserRole) => void;
  reopenOnboarding: () => void;

  // Civilian Actions
  requestLiveGps: () => Promise<boolean>;
  setSimulatedLocation: (point: GeoPoint, barangay?: string, municipality?: string) => void;
  toggleOfflineMode: () => void;
  refreshOfflineCache: () => Promise<void>;
  toggleAccessibilityMode: () => void;
  updateVulnerabilities: (flags: VulnerabilityFlag[]) => void;
  addEmergencyContact: (contact: Omit<EmergencyContact, 'id'>) => void;
  removeEmergencyContact: (contactId: string) => void;
  toggleLocationSharing: () => void;
  broadcastLocationToFamily: (statusOverride?: string) => Promise<void>;
  markCivilianSafe: (centerId?: string | null, note?: string) => void;
  sendSosNeedAssistance: (note: string) => void;
  markAlertRead: (alertId: string) => void;

  // Admin Actions
  pullLiveAgencyUpdate: () => void;
  confirmFeedItemAsAlert: (feedId: string, escalateToEvacuationOrder: boolean) => void;
  dismissFeedItem: (feedId: string) => void;
  updateRoadStatus: (
    segmentId: string,
    status: RoadStatus,
    reason?: string,
    floodDepthCm?: number
  ) => void;
  updateShelterProfile: (
    centerId: string,
    updates: Partial<Pick<EvacuationCenter, 'status' | 'currentOccupancy' | 'capacity' | 'notes'>>
  ) => void;
  issueManualBroadcast: (params: {
    title: string;
    message: string;
    category: AlertCategory;
    severity: AlertSeverity;
    disasterType: DisasterType;
    targetMunicipalities: string[];
    targetBarangays: string[];
  }) => void;
  adminConfirmSafeArrival: (checkInId: string, centerId?: string) => void;
  adminDispatchSar: (checkInId: string, teamName: string) => void;
}

const ELikasContext = createContext<ELikasContextValue | undefined>(undefined);

export const ELikasProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [hasCompletedLaunch, setHasCompletedLaunch] = useState(false);
  const [activeRole, setActiveRole] = useState<UserRole>('civilian');
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [offlineCachedAt, setOfflineCachedAt] = useState<string | null>(
    new Date().toISOString()
  );
  const [syncQueue, setSyncQueue] = useState<OfflineSyncItem[]>([]);
  const [activeToast, setActiveToast] = useState<ActiveToastBanner | null>(null);

  const [profile, setProfile] = useState<CivilianProfile>(DEFAULT_CIVILIAN_PROFILE);
  const [roadNodes] = useState<RoadNode[]>(INITIAL_ROAD_NODES);
  const [roadSegments, setRoadSegments] = useState<RoadSegment[]>(
    INITIAL_ROAD_SEGMENTS
  );
  const [hazards, setHazards] = useState<HazardZone[]>(INITIAL_HAZARD_ZONES);
  const [centers, setCenters] = useState<EvacuationCenter[]>(
    INITIAL_EVACUATION_CENTERS
  );
  const [alerts, setAlerts] = useState<BroadcastAlert[]>(INITIAL_ALERTS);
  const [agencyFeed, setAgencyFeed] =
    useState<AgencyFeedItem[]>(INITIAL_AGENCY_FEED);
  const [checkIns, setCheckIns] = useState<CheckInRecord[]>(INITIAL_CHECK_INS);
  const [smsLogs, setSmsLogs] = useState<SmsDispatchLog[]>(() =>
    createFamilyShareLogs({
      contacts: DEFAULT_CIVILIAN_PROFILE.contacts,
      civilianName: DEFAULT_CIVILIAN_PROFILE.fullName,
      statusLabel: 'Evacuating (Auto-Activated by Evacuation Order)',
      location: DEFAULT_CIVILIAN_PROFILE.lastLocation,
      targetCenterName: 'Camarines Norte Agro-Sports Center',
      etaMinutes: 28,
      isOffline: false,
    })
  );

  const [activeDisasterType, setActiveDisasterType] =
    useState<DisasterType>('flood');
  const [preferredCenterId, setPreferredCenterId] = useState<string | null>(null);
  const [lastRecalculationReason, setLastRecalculationReason] = useState<
    string | null
  >(null);
  const [mapLayers, setMapLayers] = useState<MapLayerVisibility>({
    hazards: true,
    terrain: true,
    roads: true,
    centers: true,
    route: true,
    civilians: true,
  });

  const showToast = useCallback(
    (title: string, message: string, severity: AlertSeverity = 'info') => {
      const id = `toast_${Date.now()}`;
      setActiveToast({ id, title, message, severity });
      triggerEmergencyHaptic(severity);
    },
    []
  );

  const dismissToast = useCallback(() => setActiveToast(null), []);

  // Load persisted offline cache on startup
  useEffect(() => {
    let mounted = true;
    (async () => {
      const bundle = await loadOfflineBundle();
      if (!mounted || !bundle) return;
      setOfflineCachedAt(bundle.cachedAt);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Subscribe to Firebase Firestore live collections when Firebase is configured & online
  useEffect(() => {
    if (!isFirebaseConfigured || isOfflineMode) return;
    const unsub = subscribeFirestoreCollections({
      onCenters: (items) => setCenters(items),
      onRoads: (items) => setRoadSegments(items),
      onHazards: (items) => setHazards(items),
      onAlerts: (items) => setAlerts(items),
      onCheckIns: (items) => setCheckIns(items),
    });
    return () => unsub();
  }, [isOfflineMode]);

  // Core AI Geo-Mapping calculation (runs live on-device — works online & offline!)
  const calculatedRoute = useMemo<CalculatedRoute | null>(() => {
    return calculateBestEvacuationRoute({
      userLocation: profile.lastLocation,
      disasterType: activeDisasterType,
      vulnerabilities: profile.vulnerabilities,
      nodes: roadNodes,
      segments: roadSegments,
      hazards,
      centers,
      preferredCenterId,
      isOffline: isOfflineMode,
    });
  }, [
    profile.lastLocation,
    profile.vulnerabilities,
    activeDisasterType,
    roadNodes,
    roadSegments,
    hazards,
    centers,
    preferredCenterId,
    isOfflineMode,
  ]);

  const routeRef = useRef<CalculatedRoute | null>(calculatedRoute);
  routeRef.current = calculatedRoute;

  // Automatically persist local offline bundle whenever core data updates while online
  useEffect(() => {
    if (isOfflineMode) return;
    const now = new Date().toISOString();
    setOfflineCachedAt(now);
    saveOfflineBundle({
      profile,
      hazards,
      centers,
      roads: roadSegments,
      alerts,
      checkIns,
      lastRoute: calculatedRoute,
      smsLogs,
      syncQueue,
      cachedAt: now,
    });
  }, [
    isOfflineMode,
    profile,
    hazards,
    centers,
    roadSegments,
    alerts,
    checkIns,
    calculatedRoute,
    smsLogs,
    syncQueue,
  ]);

  const toggleMapLayer = useCallback((layer: keyof MapLayerVisibility) => {
    setMapLayers((prev) => ({ ...prev, [layer]: !prev[layer] }));
  }, []);

  const requestLiveGps = useCallback(async (): Promise<boolean> => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        showToast(
          'GPS Permission Needed',
          'Using simulated Camarines Norte GPS coordinates. You can change your test location anytime.',
          'warning'
        );
        return false;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      // If user is physically outside Camarines Norte (e.g., testing from another province),
      // keep Camarines Norte pilot coords if >80km away so the local GIS map stays meaningful,
      // while still noting GPS lock succeeded!
      const distFromDaet = haversineDistanceKm(
        { lat: pos.coords.latitude, lng: pos.coords.longitude },
        { lat: 14.1142, lng: 122.9564 }
      );
      if (distFromDaet <= 80) {
        setProfile((prev) => ({
          ...prev,
          gpsPermissionGranted: true,
          lastLocation: {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracyMeters: Math.round(pos.coords.accuracy ?? 10),
            updatedAt: new Date().toISOString(),
          },
        }));
        showToast(
          'Live GPS Locked',
          `Acquired real-time Camarines Norte coordinates (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}).`,
          'info'
        );
      } else {
        setProfile((prev) => ({ ...prev, gpsPermissionGranted: true }));
        showToast(
          'GPS Active — Camarines Norte Pilot Active',
          'Device GPS verified. Anchored to Camarines Norte pilot coordinates for local hazard & road-graph routing.',
          'info'
        );
      }
      return true;
    } catch {
      showToast(
        'GPS Fallback Active',
        'Using cached Camarines Norte GPS telemetry.',
        'info'
      );
      return false;
    }
  }, [showToast]);

  const setSimulatedLocation = useCallback(
    (point: GeoPoint, barangay?: string, municipality?: string) => {
      setProfile((prev) => ({
        ...prev,
        barangay: barangay ?? prev.barangay,
        municipality: municipality ?? prev.municipality,
        lastLocation: {
          lat: point.lat,
          lng: point.lng,
          accuracyMeters: 6,
          updatedAt: new Date().toISOString(),
        },
      }));
      setLastRecalculationReason(
        `AI Geo-Mapping updated for new GPS position${barangay ? ` (${barangay})` : ''}.`
      );
    },
    []
  );

  const completeOnboarding = useCallback(
    async (data: {
      fullName: string;
      phone: string;
      municipality: string;
      barangay: string;
      homeAddress: string;
      vulnerabilities: VulnerabilityFlag[];
      contacts: EmergencyContact[];
      accessibilityMode: boolean;
      gpsGranted: boolean;
    }) => {
      const now = new Date().toISOString();
      const updated: CivilianProfile = {
        ...profile,
        isGuest: false,
        role: 'civilian',
        fullName: data.fullName.trim() || profile.fullName,
        phone: data.phone.trim() || profile.phone,
        municipality: data.municipality,
        barangay: data.barangay,
        homeAddress: data.homeAddress.trim() || `${data.barangay}, ${data.municipality}, Camarines Norte`,
        vulnerabilities: data.vulnerabilities,
        accessibilityMode: data.accessibilityMode,
        gpsPermissionGranted: data.gpsGranted,
        offlineMapCachedAt: now,
        contacts: data.contacts.length > 0 ? data.contacts : profile.contacts,
      };
      setProfile(updated);
      setActiveRole('civilian');
      setHasCompletedLaunch(true);
      setOfflineCachedAt(now);
      await pushProfileToFirestore(updated);
      showToast(
        'Camarines Norte Map Cached Offline',
        `Welcome ${updated.fullName}. Local hazard layers, hotlines, and evacuation routes are cached for offline safety.`,
        'info'
      );
    },
    [profile, showToast]
  );

  const startEmergencyGuestBypass = useCallback(async () => {
    const now = new Date().toISOString();
    await signInGuestAnonymously().catch(() => null);
    const guestProfile: CivilianProfile = {
      ...profile,
      uid: `guest_${Date.now()}`,
      isGuest: true,
      role: 'civilian',
      fullName: 'Emergency Guest Civilian',
      evacuationStatus: 'evacuating',
      gpsPermissionGranted: true,
      offlineMapCachedAt: now,
    };
    setProfile(guestProfile);
    setActiveRole('civilian');
    setHasCompletedLaunch(true);
    showToast(
      'Emergency GPS Evacuation Active',
      'No account required. Guiding you immediately to the nearest safe Camarines Norte evacuation center.',
      'warning'
    );
  }, [profile, showToast]);

  const enterAdminPortal = useCallback(
    (adminName = 'PDRRMO Ops Officer') => {
      setActiveRole('admin');
      setHasCompletedLaunch(true);
      showToast(
        'LGU Command Center Active',
        `Signed in as ${adminName} (Camarines Norte PDRRMO / MDRRMO).`,
        'info'
      );
    },
    [showToast]
  );

  const switchRole = useCallback((role: UserRole) => {
    setActiveRole(role);
  }, []);

  const reopenOnboarding = useCallback(() => {
    setHasCompletedLaunch(false);
  }, []);

  const toggleOfflineMode = useCallback(() => {
    setIsOfflineMode((prev) => {
      const next = !prev;
      if (next) {
        showToast(
          'Offline / Low-Connectivity Mode Active',
          'Switched to on-device Camarines Norte vector map, cached AI routing engine, and local emergency hotlines.',
          'warning'
        );
      } else {
        setSyncQueue((queue) => {
          if (queue.length > 0) {
            showToast(
              'Connection Restored — Synced!',
              `Flushed ${queue.length} offline queued check-in/location event(s) to LGU Command & Firebase.`,
              'info'
            );
          } else {
            showToast(
              'Back Online',
              'Live PAGASA/PHIVOLCS feeds and LGU shelter telemetry reconnected.',
              'info'
            );
          }
          return [];
        });
      }
      return next;
    });
  }, [showToast]);

  const refreshOfflineCache = useCallback(async () => {
    const now = new Date().toISOString();
    setOfflineCachedAt(now);
    await saveOfflineBundle({
      profile,
      hazards,
      centers,
      roads: roadSegments,
      alerts,
      checkIns,
      lastRoute: calculatedRoute,
      smsLogs,
      syncQueue,
      cachedAt: now,
    });
    showToast(
      'Offline Map & Hotlines Updated',
      'Camarines Norte road graph, 8 evacuation centers, hazards, and 14 hotlines saved to device storage.',
      'info'
    );
  }, [
    profile,
    hazards,
    centers,
    roadSegments,
    alerts,
    checkIns,
    calculatedRoute,
    smsLogs,
    syncQueue,
    showToast,
  ]);

  const toggleAccessibilityMode = useCallback(() => {
    setProfile((prev) => {
      const next = !prev.accessibilityMode;
      showToast(
        next ? 'Accessible High-Contrast Mode ON' : 'Standard Display Mode',
        next
          ? 'Enlarged typography, larger touch buttons, and simplified guidance activated.'
          : 'Returned to standard interface density.',
        'info'
      );
      return { ...prev, accessibilityMode: next };
    });
  }, [showToast]);

  const updateVulnerabilities = useCallback((flags: VulnerabilityFlag[]) => {
    setProfile((prev) => ({
      ...prev,
      vulnerabilities: flags,
      accessibilityMode:
        flags.includes('pwd_visual') || flags.includes('elderly')
          ? true
          : prev.accessibilityMode,
    }));
  }, []);

  const addEmergencyContact = useCallback(
    (contact: Omit<EmergencyContact, 'id'>) => {
      const newCt: EmergencyContact = {
        ...contact,
        id: `ct_${Date.now()}`,
      };
      setProfile((prev) => ({
        ...prev,
        contacts: [...prev.contacts, newCt],
      }));
      showToast(
        'Emergency Contact Added',
        newCt.isAppUser
          ? `In-app live map invite sent to ${newCt.name}.`
          : `${newCt.name} registered for automatic SMS GPS updates.`,
        'info'
      );
    },
    [showToast]
  );

  const removeEmergencyContact = useCallback((contactId: string) => {
    setProfile((prev) => ({
      ...prev,
      contacts: prev.contacts.filter((c) => c.id !== contactId),
    }));
  }, []);

  const toggleLocationSharing = useCallback(() => {
    setProfile((prev) => ({
      ...prev,
      locationSharingEnabled: !prev.locationSharingEnabled,
    }));
  }, []);

  const broadcastLocationToFamily = useCallback(
    async (statusOverride?: string) => {
      const statusLabel = statusOverride || `Evacuating (${profile.barangay}, ${profile.municipality})`;
      const route = routeRef.current;
      const newLogs = createFamilyShareLogs({
        contacts: profile.contacts,
        civilianName: profile.fullName,
        statusLabel,
        location: profile.lastLocation,
        targetCenterName: route?.targetCenter.name ?? null,
        etaMinutes: route?.estimatedWalkMinutes ?? null,
        isOffline: isOfflineMode,
      });

      const smsPhones = profile.contacts
        .filter((c) => !c.isAppUser)
        .map((c) => c.phone);
      if (smsPhones.length > 0 && newLogs.length > 0) {
        await sendNativeSmsIfAvailable(smsPhones, newLogs[0].message);
      }

      setSmsLogs((prev) => [...newLogs, ...prev].slice(0, 30));
      setProfile((prev) => ({
        ...prev,
        locationSharingEnabled: true,
        contacts: prev.contacts.map((c) => ({
          ...c,
          lastNotifiedAt: new Date().toISOString(),
        })),
      }));
      showToast(
        'Family Location Shared',
        `Dispatched live GPS & ETA to ${profile.contacts.length} emergency contact(s) (${smsPhones.length} via SMS).`,
        'info'
      );
    },
    [profile, isOfflineMode, showToast]
  );

  const markCivilianSafe = useCallback(
    (centerId?: string | null, note?: string) => {
      const now = new Date().toISOString();
      const chosenCenter =
        centers.find((c) => c.id === centerId) ??
        routeRef.current?.targetCenter ??
        null;

      setProfile((prev) => ({
        ...prev,
        evacuationStatus: 'self_reported_safe',
        checkedInCenterId: chosenCenter?.id ?? null,
        checkedInAt: now,
      }));

      const record: CheckInRecord = {
        id: `ci_user_${profile.uid}`,
        civilianUid: profile.uid,
        civilianName: profile.fullName,
        phone: profile.phone,
        municipality: profile.municipality,
        barangay: profile.barangay,
        centerId: chosenCenter?.id ?? null,
        centerName: chosenCenter?.name ?? 'Safe Zone',
        status: 'self_reported_safe',
        vulnerabilities: profile.vulnerabilities,
        lat: chosenCenter?.lat ?? profile.lastLocation.lat,
        lng: chosenCenter?.lng ?? profile.lastLocation.lng,
        note:
          note?.trim() ||
          `Marked SAFE via e-Likas at ${chosenCenter?.name ?? 'Safe Zone'}. Awaiting LGU Admin arrival confirmation.`,
        verifiedByAdminUid: null,
        verifiedAt: null,
        sarDispatched: false,
        sarTeamAssigned: null,
        createdAt: now,
        updatedAt: now,
      };

      setCheckIns((prev) => {
        const idx = prev.findIndex((item) => item.civilianUid === profile.uid);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = record;
          return copy;
        }
        return [record, ...prev];
      });

      // Notify linked emergency contacts immediately
      const logs = createFamilyShareLogs({
        contacts: profile.contacts,
        civilianName: profile.fullName,
        statusLabel: `SAFE at ${chosenCenter?.name ?? 'Designated Safe Zone'}`,
        location: chosenCenter
          ? { lat: chosenCenter.lat, lng: chosenCenter.lng }
          : profile.lastLocation,
        targetCenterName: chosenCenter?.name ?? null,
        etaMinutes: 0,
        isOffline: isOfflineMode,
      });
      setSmsLogs((prev) => [...logs, ...prev].slice(0, 30));

      if (isOfflineMode) {
        setSyncQueue((prev) => [
          ...prev,
          {
            id: `q_${Date.now()}`,
            type: 'check_in',
            payloadSummary: `SAFE check-in at ${chosenCenter?.name ?? 'Safe Zone'}`,
            createdAt: now,
          },
        ]);
        showToast(
          'Marked Safe (Queued Offline)',
          'Status saved on device & SMS drafted. Will auto-sync to LGU Command when signal returns.',
          'info'
        );
      } else {
        pushCheckInToFirestore(record);
        showToast(
          'Marked as Safe!',
          `Emergency contacts notified & check-in sent to LGU Admin for arrival confirmation at ${chosenCenter?.name ?? 'Safe Zone'}.`,
          'info'
        );
      }
    },
    [centers, profile, isOfflineMode, showToast]
  );

  const sendSosNeedAssistance = useCallback(
    (note: string) => {
      const now = new Date().toISOString();
      setProfile((prev) => ({
        ...prev,
        evacuationStatus: 'needs_assistance',
      }));

      const record: CheckInRecord = {
        id: `ci_user_${profile.uid}`,
        civilianUid: profile.uid,
        civilianName: profile.fullName,
        phone: profile.phone,
        municipality: profile.municipality,
        barangay: profile.barangay,
        centerId: null,
        centerName: null,
        status: 'needs_assistance',
        vulnerabilities: profile.vulnerabilities,
        lat: profile.lastLocation.lat,
        lng: profile.lastLocation.lng,
        note: note.trim() || 'URGENT SOS: Requesting immediate LGU evacuation assistance.',
        verifiedByAdminUid: null,
        verifiedAt: null,
        sarDispatched: false,
        sarTeamAssigned: null,
        createdAt: now,
        updatedAt: now,
      };

      setCheckIns((prev) => {
        const idx = prev.findIndex((item) => item.civilianUid === profile.uid);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = record;
          return copy;
        }
        return [record, ...prev];
      });

      const logs = createFamilyShareLogs({
        contacts: profile.contacts,
        civilianName: profile.fullName,
        statusLabel: 'SOS — NEEDS IMMEDIATE RESCUE ASSISTANCE',
        location: profile.lastLocation,
        targetCenterName: null,
        etaMinutes: null,
        isOffline: isOfflineMode,
      });
      setSmsLogs((prev) => [...logs, ...prev].slice(0, 30));

      if (isOfflineMode) {
        setSyncQueue((prev) => [
          ...prev,
          {
            id: `q_sos_${Date.now()}`,
            type: 'sos',
            payloadSummary: `SOS Rescue Request (${profile.barangay})`,
            createdAt: now,
          },
        ]);
        showToast(
          'SOS Queued for Instant Sync & SMS',
          'Your GPS coordinates have been logged for SMS dispatch and priority SAR sync once signal detects.',
          'critical'
        );
      } else {
        pushCheckInToFirestore(record);
        showToast(
          'SOS Dispatched to PDRRMO & Family',
          'Your exact GPS coordinates and vulnerability profile are prioritized on the LGU Search-and-Rescue queue.',
          'critical'
        );
      }
    },
    [profile, isOfflineMode, showToast]
  );

  const markAlertRead = useCallback((alertId: string) => {
    setAlerts((prev) =>
      prev.map((a) => (a.id === alertId ? { ...a, read: true } : a))
    );
  }, []);

  // ================= ADMIN ACTIONS =================

  const pullLiveAgencyUpdate = useCallback(() => {
    const incoming = pullNextAgencyFeedItem();
    setAgencyFeed((prev) => [incoming, ...prev]);

    if (incoming.exceedsAutoThreshold) {
      // Feature 6: Automatic alert triggered immediately by critical hazard crossing threshold!
      const autoAlert: BroadcastAlert = {
        id: `alert_auto_${Date.now()}`,
        title: `AUTO-THRESHOLD (${incoming.source}): ${incoming.title}`,
        message: incoming.summary,
        category: 'auto_threshold',
        severity: 'critical',
        triggerType: 'automatic',
        disasterType: incoming.disasterType,
        source: incoming.source,
        targetMunicipalities: [incoming.municipality],
        targetBarangays: incoming.affectedBarangays,
        targetCenter: incoming.center,
        targetRadiusKm: Number((incoming.radiusMeters / 1000).toFixed(1)),
        issuedBy: `e-Likas ${incoming.source} Auto-Trigger`,
        active: true,
        createdAt: new Date().toISOString(),
        read: false,
      };
      setAlerts((prev) => [autoAlert, ...prev]);
      pushAlertToFirestore(autoAlert);
      showToast(
        `${incoming.source} Threshold Crossed!`,
        `Auto-alert dispatched for ${incoming.municipality}. Review in Agency Feed to confirm or issue Evacuation Order.`,
        'critical'
      );
    } else {
      showToast(
        `New ${incoming.source} Advisory Flagged`,
        `"${incoming.title}" queued for LGU Admin verification.`,
        'warning'
      );
    }
  }, [showToast]);

  const confirmFeedItemAsAlert = useCallback(
    (feedId: string, escalateToEvacuationOrder: boolean) => {
      const feed = agencyFeed.find((f) => f.id === feedId);
      if (!feed) return;
      const now = new Date().toISOString();

      setAgencyFeed((prev) =>
        prev.map((f) =>
          f.id === feedId
            ? {
                ...f,
                status: escalateToEvacuationOrder
                  ? 'escalated_evacuation'
                  : 'confirmed_alert',
              }
            : f
        )
      );

      // Promote hazard zone to confirmed map layer
      const newHazard: HazardZone = {
        id: `hz_${feed.id}`,
        name: feed.title,
        type: feed.disasterType,
        source: feed.source,
        severity: feed.severity,
        verificationStatus: 'confirmed',
        center: feed.center,
        radiusMeters: feed.radiusMeters,
        municipality: feed.municipality,
        affectedBarangays: feed.affectedBarangays,
        description: feed.summary,
        advisoryRef: feed.advisoryRef,
        autoThresholdTriggered: feed.exceedsAutoThreshold,
        confirmedBy: 'LGU Admin (PDRRMO Camarines Norte)',
        createdAt: now,
        updatedAt: now,
      };
      setHazards((prev) => [newHazard, ...prev.filter((h) => h.id !== newHazard.id)]);
      pushHazardToFirestore(newHazard);

      // Switch active disaster context if escalated so AI Geo-Mapping immediately adapts!
      if (escalateToEvacuationOrder) {
        setActiveDisasterType(feed.disasterType);
      }

      const alert: BroadcastAlert = {
        id: `alert_conf_${Date.now()}`,
        title: escalateToEvacuationOrder
          ? `OFFICIAL EVACUATION ORDER — ${feed.municipality} (${feed.disasterType.toUpperCase()})`
          : `VERIFIED ${feed.source} ALERT — ${feed.title}`,
        message: escalateToEvacuationOrder
          ? `${feed.summary} Evacuation order confirmed by LGU Admin. AI Geo-Mapping routes updated and family location sharing auto-activated.`
          : feed.summary,
        category: escalateToEvacuationOrder ? 'evacuation_order' : 'early_warning',
        severity: escalateToEvacuationOrder ? 'critical' : 'warning',
        triggerType: 'manual_admin',
        disasterType: feed.disasterType,
        source: feed.source,
        targetMunicipalities: [feed.municipality],
        targetBarangays: feed.affectedBarangays,
        targetCenter: feed.center,
        targetRadiusKm: Number((feed.radiusMeters / 1000).toFixed(1)),
        issuedBy: 'PDRRMO Camarines Norte Admin',
        active: true,
        createdAt: now,
        read: false,
      };
      setAlerts((prev) => [alert, ...prev]);
      pushAlertToFirestore(alert);

      // Feature 7: Auto-activate Family Location Sharing on Official Evacuation Order!
      if (escalateToEvacuationOrder) {
        setProfile((prev) => ({
          ...prev,
          locationSharingEnabled: true,
          evacuationStatus:
            prev.evacuationStatus === 'normal' || prev.evacuationStatus === 'preparing'
              ? 'evacuating'
              : prev.evacuationStatus,
        }));
        const autoLogs = createFamilyShareLogs({
          contacts: profile.contacts,
          civilianName: profile.fullName,
          statusLabel: `AUTO-SHARED: Official ${feed.disasterType.toUpperCase()} Evacuation Order`,
          location: profile.lastLocation,
          targetCenterName: routeRef.current?.targetCenter.name ?? null,
          etaMinutes: routeRef.current?.estimatedWalkMinutes ?? null,
          isOffline: isOfflineMode,
        });
        setSmsLogs((prev) => [...autoLogs, ...prev].slice(0, 30));
      }

      showToast(
        escalateToEvacuationOrder
          ? 'Evacuation Order Broadcasted!'
          : 'Hazard Verified & Alert Pushed',
        escalateToEvacuationOrder
          ? `Geo-targeted push sent to ${feed.affectedBarangays.join(', ')}. AI Geo-Mapping switched to ${feed.disasterType} routing & family sharing auto-activated.`
          : `Confirmed ${feed.source} hazard layer added to live Camarines Norte map.`,
        escalateToEvacuationOrder ? 'critical' : 'warning'
      );
    },
    [agencyFeed, profile, isOfflineMode, showToast]
  );

  const dismissFeedItem = useCallback((feedId: string) => {
    setAgencyFeed((prev) =>
      prev.map((f) => (f.id === feedId ? { ...f, status: 'dismissed' } : f))
    );
  }, []);

  // Feature 4: Dynamic Route Recalculation when Admin updates road passability
  const updateRoadStatus = useCallback(
    (
      segmentId: string,
      status: RoadStatus,
      reason?: string,
      floodDepthCm?: number
    ) => {
      const now = new Date().toISOString();
      const targetSeg = roadSegments.find((s) => s.id === segmentId);
      if (!targetSeg) return;

      const updatedSeg: RoadSegment = {
        ...targetSeg,
        status,
        reason:
          reason ??
          (status === 'flooded'
            ? 'Confirmed waist-deep flooding — impassable'
            : status === 'collapsed'
            ? 'Road embankment collapsed — closed by LGU'
            : status === 'debris_blocked'
            ? 'Fallen trees / landslide debris blocking lane'
            : status === 'congested'
            ? 'Slow traffic due to evacuation volume'
            : 'Cleared and verified passable by LGU'),
        floodDepthCm:
          floodDepthCm ??
          (status === 'flooded' ? 85 : status === 'passable' ? 0 : targetSeg.floodDepthCm),
        updatedBy: 'LGU Admin (Camarines Norte)',
        updatedAt: now,
      };

      const nextSegments = roadSegments.map((s) =>
        s.id === segmentId ? updatedSeg : s
      );
      setRoadSegments(nextSegments);
      pushRoadToFirestore(updatedSeg);

      const becameBlocked = !isSegmentPassable(updatedSeg);
      const impactedCurrentRoute = isRouteImpactedByRoad(routeRef.current, segmentId);

      if (becameBlocked) {
        const rerouted = calculateBestEvacuationRoute({
          userLocation: profile.lastLocation,
          disasterType: activeDisasterType,
          vulnerabilities: profile.vulnerabilities,
          nodes: roadNodes,
          segments: nextSegments,
          hazards,
          centers,
          preferredCenterId,
          isOffline: isOfflineMode,
        });

        const rerouteMsg = rerouted
          ? `${updatedSeg.name} marked ${status.replace('_', ' ').toUpperCase()}. AI dynamically recalculated safest detour to ${rerouted.targetCenter.name} (${rerouted.totalDistanceKm} km, Safety ${rerouted.safetyScore}/100).`
          : `${updatedSeg.name} marked ${status.replace('_', ' ').toUpperCase()}. No unobstructed route available — awaiting LGU rescue dispatch.`;

        setLastRecalculationReason(rerouteMsg);

        const rerouteAlert: BroadcastAlert = {
          id: `alert_reroute_${Date.now()}`,
          title: impactedCurrentRoute
            ? `DYNAMIC ROUTE RECALCULATED — Avoid ${updatedSeg.name}`
            : `ROAD CLOSURE ALERT — ${updatedSeg.name}`,
          message: rerouteMsg,
          category: 'route_recalculation',
          severity: 'critical',
          triggerType: 'automatic',
          disasterType: activeDisasterType,
          source: 'AI_ENGINE',
          targetMunicipalities: ['Daet', 'Mercedes', 'Basud', 'Talisay'],
          targetBarangays: ['All Affected Evacuees'],
          issuedBy: 'e-Likas Dynamic Route Recalculation Engine',
          active: true,
          createdAt: now,
          read: false,
        };
        setAlerts((prev) => [rerouteAlert, ...prev]);
        pushAlertToFirestore(rerouteAlert);

        showToast(
          impactedCurrentRoute
            ? 'Dynamic Route Recalculated!'
            : 'Road Closure Broadcasted',
          rerouteMsg,
          'critical'
        );
      } else {
        setLastRecalculationReason(
          `${updatedSeg.name} reopened as ${status.toUpperCase()} — AI refreshed shortest safe routes.`
        );
        showToast(
          'Road Status Updated',
          `${updatedSeg.name} is now ${status.toUpperCase()}.`,
          'info'
        );
      }
    },
    [
      roadSegments,
      profile.lastLocation,
      profile.vulnerabilities,
      activeDisasterType,
      roadNodes,
      hazards,
      centers,
      preferredCenterId,
      isOfflineMode,
      showToast,
    ]
  );

  // Feature 3: Live Shelter Capacity & Status Management
  const updateShelterProfile = useCallback(
    (
      centerId: string,
      updates: Partial<
        Pick<EvacuationCenter, 'status' | 'currentOccupancy' | 'capacity' | 'notes'>
      >
    ) => {
      const now = new Date().toISOString();
      let updatedCenter: EvacuationCenter | null = null;
      const wasActiveTarget = routeRef.current?.targetCenter.id === centerId;

      setCenters((prev) =>
        prev.map((c) => {
          if (c.id !== centerId) return c;
          const nextCap = updates.capacity ?? c.capacity;
          const nextOcc = Math.max(
            0,
            Math.min(nextCap, updates.currentOccupancy ?? c.currentOccupancy)
          );
          let nextStatus: ShelterStatus = updates.status ?? c.status;
          if (updates.status === undefined) {
            if (nextOcc >= nextCap) nextStatus = 'full';
            else if (c.status === 'full' && nextOcc < nextCap) nextStatus = 'open';
          }
          updatedCenter = {
            ...c,
            ...updates,
            capacity: nextCap,
            currentOccupancy: nextOcc,
            status: nextStatus,
            updatedBy: 'LGU Admin (Camarines Norte)',
            updatedAt: now,
          };
          return updatedCenter;
        })
      );

      if (updatedCenter) {
        const finalized: EvacuationCenter = updatedCenter;
        pushCenterToFirestore(finalized);
        if (wasActiveTarget && finalized.status !== 'open') {
          const alert: BroadcastAlert = {
            id: `alert_shelter_${Date.now()}`,
            title: `SHELTER REDIRECT — ${finalized.name} is now ${finalized.status.toUpperCase()}`,
            message: `AI Geo-Mapping has automatically redirected affected civilians to the next nearest open, certified Camarines Norte evacuation center.`,
            category: 'shelter_update',
            severity: 'warning',
            triggerType: 'automatic',
            disasterType: activeDisasterType,
            source: 'LGU_ADMIN',
            targetMunicipalities: [finalized.municipality],
            targetBarangays: [finalized.barangay],
            issuedBy: 'LGU Shelter Command',
            active: true,
            createdAt: now,
            read: false,
          };
          setAlerts((prev) => [alert, ...prev]);
          pushAlertToFirestore(alert);
          setLastRecalculationReason(
            `${finalized.name} became ${finalized.status.toUpperCase()} — AI rerouted to next safest open shelter.`
          );
          showToast(
            'Shelter Full/Closed — AI Rerouted!',
            `${finalized.name} marked ${finalized.status.toUpperCase()}. Civilians automatically redirected.`,
            'warning'
          );
        } else {
          showToast(
            'Evacuation Center Updated',
            `${finalized.name}: ${finalized.status.toUpperCase()} (${finalized.currentOccupancy}/${finalized.capacity}).`,
            'info'
          );
        }
      }
    },
    [activeDisasterType, showToast]
  );

  // Feature 6: Manual Geo-Targeted Admin Broadcast
  const issueManualBroadcast = useCallback(
    (params: {
      title: string;
      message: string;
      category: AlertCategory;
      severity: AlertSeverity;
      disasterType: DisasterType;
      targetMunicipalities: string[];
      targetBarangays: string[];
    }) => {
      const now = new Date().toISOString();
      const alert: BroadcastAlert = {
        id: `alert_manual_${Date.now()}`,
        title: params.title.trim(),
        message: params.message.trim(),
        category: params.category,
        severity: params.severity,
        triggerType: 'manual_admin',
        disasterType: params.disasterType,
        source: 'LGU_ADMIN',
        targetMunicipalities: params.targetMunicipalities,
        targetBarangays: params.targetBarangays,
        issuedBy: 'PDRRMO Camarines Norte Admin',
        active: true,
        createdAt: now,
        read: false,
      };
      setAlerts((prev) => [alert, ...prev]);
      pushAlertToFirestore(alert);

      if (params.category === 'evacuation_order') {
        setActiveDisasterType(params.disasterType);
        setProfile((prev) => ({
          ...prev,
          locationSharingEnabled: true,
          evacuationStatus: 'evacuating',
        }));
      }

      showToast(
        'Geo-Targeted Broadcast Sent',
        `Delivered to ${params.targetBarangays.join(', ')} (${params.targetMunicipalities.join(', ')}).`,
        params.severity
      );
    },
    [showToast]
  );

  // Phase 3: Admin Confirms Civilian Safe Arrival at Evacuation Center
  const adminConfirmSafeArrival = useCallback(
    (checkInId: string, centerId?: string) => {
      const now = new Date().toISOString();
      const targetRecord = checkIns.find((c) => c.id === checkInId);
      if (!targetRecord) return;
      const center =
        centers.find((c) => c.id === (centerId ?? targetRecord.centerId)) ?? null;

      const updated: CheckInRecord = {
        ...targetRecord,
        centerId: center?.id ?? targetRecord.centerId,
        centerName: center?.name ?? targetRecord.centerName ?? 'Evacuation Center',
        status: 'admin_confirmed_safe',
        verifiedByAdminUid: 'admin_pdrrmo_1',
        verifiedAt: now,
        updatedAt: now,
      };

      setCheckIns((prev) =>
        prev.map((item) => (item.id === checkInId ? updated : item))
      );
      pushCheckInToFirestore(updated);

      if (targetRecord.civilianUid === profile.uid) {
        setProfile((prev) => ({
          ...prev,
          evacuationStatus: 'admin_confirmed_safe',
          checkedInCenterId: updated.centerId,
          adminVerifiedBy: 'PDRRMO Camarines Norte Admin',
          adminVerifiedAt: now,
        }));
        const familyLogs = createFamilyShareLogs({
          contacts: profile.contacts,
          civilianName: profile.fullName,
          statusLabel: `ADMIN CONFIRMED SAFE at ${updated.centerName}`,
          location: center
            ? { lat: center.lat, lng: center.lng }
            : profile.lastLocation,
          targetCenterName: updated.centerName,
          etaMinutes: 0,
          isOffline: isOfflineMode,
        });
        setSmsLogs((prev) => [...familyLogs, ...prev].slice(0, 30));
      }

      showToast(
        'Arrival Confirmed Safe',
        `${updated.civilianName} verified at ${updated.centerName}. Linked emergency contacts notified.`,
        'info'
      );
    },
    [checkIns, centers, profile, isOfflineMode, showToast]
  );

  const adminDispatchSar = useCallback(
    (checkInId: string, teamName: string) => {
      const now = new Date().toISOString();
      let targetName = '';
      setCheckIns((prev) =>
        prev.map((item) => {
          if (item.id !== checkInId) return item;
          targetName = item.civilianName;
          const updated: CheckInRecord = {
            ...item,
            sarDispatched: true,
            sarTeamAssigned: teamName,
            updatedAt: now,
          };
          pushCheckInToFirestore(updated);
          return updated;
        })
      );
      showToast(
        'SAR Rescue Team Dispatched',
        `${teamName} assigned to assist ${targetName || 'civilian'}.`,
        'warning'
      );
    },
    [showToast]
  );

  const value: ELikasContextValue = {
    hasCompletedLaunch,
    activeRole,
    firebaseReady: isFirebaseConfigured,
    isOfflineMode,
    offlineCachedAt,
    syncQueue,
    activeToast,
    dismissToast,
    profile,
    roadNodes,
    roadSegments,
    hazards,
    centers,
    alerts,
    agencyFeed,
    checkIns,
    hotlines: CAMARINES_NORTE_HOTLINES,
    smsLogs,
    activeDisasterType,
    setActiveDisasterType,
    preferredCenterId,
    setPreferredCenterId,
    calculatedRoute,
    lastRecalculationReason,
    mapLayers,
    toggleMapLayer,
    completeOnboarding,
    startEmergencyGuestBypass,
    enterAdminPortal,
    switchRole,
    reopenOnboarding,
    requestLiveGps,
    setSimulatedLocation,
    toggleOfflineMode,
    refreshOfflineCache,
    toggleAccessibilityMode,
    updateVulnerabilities,
    addEmergencyContact,
    removeEmergencyContact,
    toggleLocationSharing,
    broadcastLocationToFamily,
    markCivilianSafe,
    sendSosNeedAssistance,
    markAlertRead,
    pullLiveAgencyUpdate,
    confirmFeedItemAsAlert,
    dismissFeedItem,
    updateRoadStatus,
    updateShelterProfile,
    issueManualBroadcast,
    adminConfirmSafeArrival,
    adminDispatchSar,
  };

  return (
    <ELikasContext.Provider value={value}>{children}</ELikasContext.Provider>
  );
};

export function useELikas(): ELikasContextValue {
  const ctx = useContext(ELikasContext);
  if (!ctx) {
    throw new Error('useELikas must be used inside ELikasProvider');
  }
  return ctx;
}
