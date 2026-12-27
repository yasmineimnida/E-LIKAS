import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Platform } from 'react-native';
import Constants from 'expo-constants';
import NetInfo from '@react-native-community/netinfo';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import {
  CAMARINES_NORTE_BASE_ROAD_SEGMENTS,
  CAMARINES_NORTE_ROAD_NODES,
  VERIFIED_CAMARINES_NORTE_HOTLINES,
} from '../data/camarinesNorteReference';
import {
  buildDemoAlerts,
  buildDemoEvacuationCenters,
  buildDemoHazardZones,
  buildDemoRoadSegments,
  createDemoInterceptingHazard,
} from '../data/demoDataset';
import {
  calculateDeterministicEvacuationRoute,
  evaluateRouteAgainstUpdates,
  filterActiveAlerts,
  filterActiveHazards,
  haversineDistanceKm,
} from '../engine/aiRoutingEngine';
import {
  createCheckInApi,
  deleteOwnerContactApi,
  fetchBackendDisasterSnapshot,
  fetchOwnerAccountBundle,
  fetchSharedWithMeApi,
  isBackendApiConfigured,
  pushLiveLocationPointApi,
  registerPushTokenApi,
  replayCivilianOperationToBackend,
  requestOptionalAiInterpretation,
  respondToIncomingInvitationApi,
  revokeLocationShareApi,
  saveNotificationPrefsApi,
  saveOwnerProfileApi,
  startLocationShareApi,
  unregisterPushTokenApi,
  updateCheckInApi,
  upsertOwnerContactApi,
} from '../services/backendApiService';
import {
  isFirebaseConfigured,
  registerCivilianAccount,
  reloadCivilianAuthUser,
  sendCivilianEmailVerification,
  signInCivilianAccount,
  signOutCivilianAccount,
  subscribeFirebaseAuth,
} from '../services/firebaseConfig';
import {
  buildConsentShareSmsText,
  composeSmsToContacts,
  requestNotificationPermissionStatus,
  scheduleLocalSafetyNotification,
  triggerSafetyHaptic,
} from '../services/notificationAndSmsService';
import {
  clearScopedUserStorage,
  enqueueDeduplicatedOperation,
  getScopeId,
  loadPublicDisasterCache,
  loadSensitiveUserState,
  purgeLegacyUnscopedBundles,
  savePublicDisasterCache,
  saveSensitiveUserState,
  WEB_SENSITIVE_STORAGE_NOTICE,
} from '../services/offlineCacheService';
import type {
  AccessibilityNeed,
  AccessibilityPreferences,
  AiHazardInterpretation,
  AlertSeverity,
  AuthSession,
  CalculatedRoute,
  CivilianAlert,
  CivilianProfile,
  ContactNotificationLog,
  DataSourceMode,
  DeterministicRouteOutcome,
  DisasterType,
  EmergencyContact,
  EmergencyHotline,
  EvacuationCenter,
  GeoPoint,
  GpsPermissionState,
  HazardZone,
  IncomingContactInvitation,
  LocationFix,
  LocationShareSession,
  MapLayerVisibility,
  NotificationPreferences,
  OfflineWriteOperation,
  PersonalCheckIn,
  RoadNode,
  RoadSegment,
  RouteChangeAssessment,
  SafetyStatus,
  SharedLocationView,
} from '../types/models';
import type { ActiveToastBanner } from '../components/CommonUI';

const DEFAULT_ACCESSIBILITY_PREFS: AccessibilityPreferences = {
  largeText: false,
  highContrast: false,
  simplifiedNavigation: false,
  largeTouchTargets: false,
};

const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  criticalSafetyAlertsLocked: true,
  typhoonAlerts: true,
  floodWarnings: true,
  earthquakeAlerts: true,
  volcanicAdvisories: true,
  extremeHeatWarnings: true,
  evacuationAdvisories: true,
  routeSafetyWarnings: true,
  allClearAnnouncements: true,
  monitoringRadiusKm: 10,
};

function createEmptyProfile(uid: string, isGuest: boolean, email = ''): CivilianProfile {
  return {
    uid,
    isGuest,
    fullName: isGuest ? 'Guest Civilian' : '',
    phone: '',
    email,
    homeAddress: '',
    // Never assume Guest lives in Poblacion without selecting a location
    municipality: isGuest ? '' : 'Daet',
    barangay: isGuest ? '' : 'Poblacion (Brgy. I–VIII)',
    accessibilityNeeds: [],
    otherAccessibilityNote: '',
    accessibilityPrefs: { ...DEFAULT_ACCESSIBILITY_PREFS },
    updatedAt: new Date().toISOString(),
  };
}

function resolveExpoProjectId(): string | null {
  const extra = Constants.expoConfig?.extra as
    | { eas?: { projectId?: string } }
    | undefined;
  return (
    extra?.eas?.projectId ||
    process.env.EXPO_PUBLIC_EAS_PROJECT_ID ||
    null
  );
}

function alertMatchesPreferences(
  alert: CivilianAlert,
  prefs: NotificationPreferences,
  location: LocationFix | null,
  municipality: string
): boolean {
  const isCritical =
    alert.severity === 'critical' || alert.category === 'evacuation_order';

  if (!isCritical) {
    if (alert.category === 'typhoon' && !prefs.typhoonAlerts) return false;
    if (alert.category === 'flood' && !prefs.floodWarnings) return false;
    if (alert.category === 'earthquake' && !prefs.earthquakeAlerts) return false;
    if (alert.category === 'volcanic' && !prefs.volcanicAdvisories) return false;
    if (alert.category === 'extreme_heat' && !prefs.extremeHeatWarnings) return false;
    if (alert.category === 'evacuation_advisory' && !prefs.evacuationAdvisories) return false;
    if (alert.category === 'route_safety_warning' && !prefs.routeSafetyWarnings) return false;
    if (alert.category === 'all_clear' && !prefs.allClearAnnouncements) return false;
  }

  if (location && alert.center) {
    const dist = haversineDistanceKm(location, alert.center);
    return dist <= prefs.monitoringRadiusKm + (alert.radiusKm ?? 0);
  }
  if (!municipality) return isCritical;
  return (
    alert.municipality.toLowerCase() === municipality.toLowerCase() ||
    alert.affectedBarangays.includes('All Barangays')
  );
}

interface ELikasContextValue {
  isHydrated: boolean;
  hydratedUid: string | null;
  hasCompletedOnboarding: boolean;
  authSession: AuthSession;
  firebaseConfigured: boolean;
  backendConfigured: boolean;
  storageSecurityNotice: string;
  storageError: string | null;

  dataSourceMode: DataSourceMode;
  deviceOnline: boolean;
  manualOfflineMode: boolean;
  isEffectivelyOffline: boolean;
  liveFeedReachable: boolean;
  lastLiveDataFetchedAt: string | null;
  lastLiveDataError: string | null;
  cacheSavedAt: string | null;
  offlineWriteQueue: OfflineWriteOperation[];
  isLoadingLiveData: boolean;

  notificationPermission: 'unknown' | 'granted' | 'denied' | 'unavailable';
  pushTokenRegistered: boolean;
  activeToast: ActiveToastBanner | null;
  dismissToast: () => void;

  gpsPermission: GpsPermissionState;
  currentLocation: LocationFix | null;
  isLiveGpsWatchActive: boolean;

  profile: CivilianProfile;
  contacts: EmergencyContact[];
  incomingInvitations: IncomingContactInvitation[];
  shareSession: LocationShareSession | null;
  sharedWithMe: SharedLocationView[];
  contactLogs: ContactNotificationLog[];
  checkIns: PersonalCheckIn[];
  notificationPrefs: NotificationPreferences;
  hotlines: EmergencyHotline[];

  roadNodes: RoadNode[];
  roadSegments: RoadSegment[];
  hazards: HazardZone[];
  centers: EvacuationCenter[];
  alerts: CivilianAlert[];
  activeDisasterType: DisasterType;
  preferredCenterId: string | null;
  routeOutcome: DeterministicRouteOutcome;
  activeRoute: CalculatedRoute | null;
  routeChangeAssessment: RouteChangeAssessment | null;
  aiInterpretation: AiHazardInterpretation | null;
  isLoadingAi: boolean;
  mapLayers: MapLayerVisibility;

  continueAsGuest: (startInDemoMode?: boolean) => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerCivilian: (params: {
    email: string;
    password: string;
    fullName: string;
    phone: string;
    homeAddress: string;
    municipality: string;
    barangay: string;
    accessibilityNeeds: AccessibilityNeed[];
    otherAccessibilityNote: string;
  }) => Promise<void>;
  sendVerificationEmail: () => Promise<void>;
  refreshEmailVerification: () => Promise<void>;
  signOutUser: () => Promise<void>;
  markOnboardingDone: () => void;

  setDataSourceMode: (mode: DataSourceMode) => void;
  refreshLiveDisasterData: () => Promise<void>;
  toggleManualOfflineMode: () => void;
  downloadOfflineCacheNow: () => Promise<void>;
  flushOfflineWriteQueue: () => Promise<void>;
  clearCurrentUserCache: () => Promise<void>;

  requestDeviceGps: () => Promise<GpsPermissionState>;
  setManualReferenceLocation: (point: GeoPoint, label: string) => void;
  clearLocationFix: () => void;
  setActiveDisasterType: (type: DisasterType) => void;
  setPreferredCenterId: (centerId: string | null) => void;
  toggleMapLayer: (layer: keyof MapLayerVisibility) => void;
  refreshAiInterpretation: () => Promise<void>;
  acknowledgeRouteChange: () => void;
  simulateDemoRouteHazard: () => void;

  updateCivilianProfile: (
    updates: Partial<
      Pick<
        CivilianProfile,
        | 'fullName'
        | 'phone'
        | 'homeAddress'
        | 'municipality'
        | 'barangay'
        | 'accessibilityNeeds'
        | 'otherAccessibilityNote'
        | 'accessibilityPrefs'
      >
    >
  ) => Promise<void>;
  updateNotificationPrefs: (
    updates: Partial<Omit<NotificationPreferences, 'criticalSafetyAlertsLocked'>>
  ) => Promise<void>;
  requestNotificationPermissions: () => Promise<void>;
  markAlertRead: (alertId: string) => void;

  addEmergencyContact: (params: {
    name: string;
    relationship: string;
    phone: string;
    email?: string;
    isAppUser: boolean;
  }) => Promise<void>;
  removeEmergencyContact: (contactId: string) => Promise<void>;
  respondToIncomingInvitation: (
    contactId: string,
    decision: 'accepted' | 'declined'
  ) => Promise<void>;
  refreshSharedWithMe: () => Promise<void>;
  startConsentLocationShare: (params: {
    selectedRecipientIds: string[];
    durationHours: number;
    consentConfirmed: boolean;
  }) => Promise<void>;
  stopAndRevokeLocationShare: () => Promise<void>;
  composeSmsLocationUpdate: (params: {
    recipientIds: string[];
    statusLabel: string;
    includeCoordinates: boolean;
    note?: string;
  }) => Promise<void>;

  submitPersonalCheckIn: (params: {
    status: SafetyStatus;
    centerId: string | null;
    includeLocationConsent: boolean;
    note: string;
    notifyContactIds: string[];
    composeSmsForContacts: boolean;
  }) => Promise<PersonalCheckIn>;
  updatePersonalCheckIn: (
    checkInId: string,
    updates: {
      status?: SafetyStatus;
      note?: string;
      includeLocationConsent?: boolean;
    }
  ) => Promise<void>;
}

const ELikasContext = createContext<ELikasContextValue | undefined>(undefined);

export const ELikasProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [hydratedUid, setHydratedUid] = useState<string | null>(null);
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);
  const [authSession, setAuthSession] = useState<AuthSession>({
    mode: 'guest',
    uid: 'guest',
    email: null,
    emailVerified: false,
    restoredAt: new Date().toISOString(),
  });
  const [storageError, setStorageError] = useState<string | null>(null);

  const [dataSourceMode, setDataSourceModeState] = useState<DataSourceMode>('live');
  const [deviceOnline, setDeviceOnline] = useState<boolean>(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      return window.navigator.onLine;
    }
    return true;
  });
  const [manualOfflineMode, setManualOfflineMode] = useState(false);
  const isEffectivelyOffline = !deviceOnline || manualOfflineMode;

  const [liveFeedReachable, setLiveFeedReachable] = useState(false);
  const [lastLiveDataFetchedAt, setLastLiveDataFetchedAt] = useState<string | null>(null);
  const [lastLiveDataError, setLastLiveDataError] = useState<string | null>(null);
  const [cacheSavedAt, setCacheSavedAt] = useState<string | null>(null);
  const [isLoadingLiveData, setIsLoadingLiveData] = useState(false);

  const [notificationPermission, setNotificationPermission] = useState<
    'unknown' | 'granted' | 'denied' | 'unavailable'
  >('unknown');
  const [pushTokenRegistered, setPushTokenRegistered] = useState(false);
  const registeredPushTokenRef = useRef<string | null>(null);
  const [activeToast, setActiveToast] = useState<ActiveToastBanner | null>(null);

  const [gpsPermission, setGpsPermission] = useState<GpsPermissionState>('unknown');
  const [currentLocation, setCurrentLocation] = useState<LocationFix | null>(null);
  const [isLiveGpsWatchActive, setIsLiveGpsWatchActive] = useState(false);

  const [profile, setProfile] = useState<CivilianProfile>(() =>
    createEmptyProfile('guest', true)
  );
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [incomingInvitations, setIncomingInvitations] = useState<
    IncomingContactInvitation[]
  >([]);
  const [shareSession, setShareSession] = useState<LocationShareSession | null>(null);
  const [sharedWithMe, setSharedWithMe] = useState<SharedLocationView[]>([]);
  const [contactLogs, setContactLogs] = useState<ContactNotificationLog[]>([]);
  const [checkIns, setCheckIns] = useState<PersonalCheckIn[]>([]);
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPreferences>(
    DEFAULT_NOTIFICATION_PREFS
  );
  const [offlineWriteQueue, setOfflineWriteQueue] = useState<OfflineWriteOperation[]>([]);
  const [notifiedAlertIds, setNotifiedAlertIds] = useState<string[]>([]);

  const [roadNodes] = useState<RoadNode[]>(CAMARINES_NORTE_ROAD_NODES);
  const [liveRoads, setLiveRoads] = useState<RoadSegment[]>(
    CAMARINES_NORTE_BASE_ROAD_SEGMENTS
  );
  const [liveHazards, setLiveHazards] = useState<HazardZone[]>([]);
  const [liveCenters, setLiveCenters] = useState<EvacuationCenter[]>([]);
  const [liveAlerts, setLiveAlerts] = useState<CivilianAlert[]>([]);

  // Evergreen demonstration fixtures (re-minted relative to current clock without modifying official live timestamps)
  const [demoRoads, setDemoRoads] = useState<RoadSegment[]>(() =>
    buildDemoRoadSegments(CAMARINES_NORTE_BASE_ROAD_SEGMENTS)
  );
  const [demoHazards, setDemoHazards] = useState<HazardZone[]>(() =>
    buildDemoHazardZones()
  );
  const [demoCenters, setDemoCenters] = useState<EvacuationCenter[]>(() =>
    buildDemoEvacuationCenters()
  );
  const [demoAlerts, setDemoAlerts] = useState<CivilianAlert[]>(() =>
    buildDemoAlerts()
  );

  const [activeDisasterType, setActiveDisasterType] = useState<DisasterType>('flood');
  const [preferredCenterId, setPreferredCenterId] = useState<string | null>(null);
  const [routeChangeAssessment, setRouteChangeAssessment] =
    useState<RouteChangeAssessment | null>(null);
  const [aiInterpretation, setAiInterpretation] =
    useState<AiHazardInterpretation | null>(null);
  const [isLoadingAi, setIsLoadingAi] = useState(false);
  const [mapLayers, setMapLayers] = useState<MapLayerVisibility>({
    hazards: true,
    terrain: true,
    roads: true,
    centers: true,
    route: true,
  });

  const [clockMs, setClockMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      setClockMs(now);
    }, 30_000);
    return () => clearInterval(id);
  }, []);

  // Keep demonstration records evergreen if app stays open for hours without touching live data
  useEffect(() => {
    if (dataSourceMode !== 'demo') return;
    const id = setInterval(() => {
      const now = Date.now();
      setDemoCenters(buildDemoEvacuationCenters(now));
      setDemoRoads((prev) =>
        prev.map((seg) => ({
          ...seg,
          provenance: {
            ...seg.provenance,
            fetchedAt: new Date(now - 60_000).toISOString(),
            expiresAt: new Date(now + 24 * 3600 * 1000).toISOString(),
          },
        }))
      );
    }, 60 * 60 * 1000);
    return () => clearInterval(id);
  }, [dataSourceMode]);

  const previousRouteRef = useRef<CalculatedRoute | null>(null);
  const gpsWatchSubRef = useRef<Location.LocationSubscription | null>(null);
  const activeUidRef = useRef<string>(authSession.uid);
  const deviceOnlineRef = useRef<boolean>(deviceOnline);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    activeUidRef.current = authSession.uid;
  }, [authSession.uid]);

  useEffect(() => {
    deviceOnlineRef.current = deviceOnline;
  }, [deviceOnline]);

  const isHydrated = hydratedUid === authSession.uid;
  const scopeId = getScopeId(authSession.uid, authSession.mode === 'guest');

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setActiveToast(null);
  }, []);

  const showToast = useCallback(
    (title: string, message: string, severity: AlertSeverity = 'info') => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      setActiveToast({ id: `t_${Date.now()}`, title, message, severity });
      triggerSafetyHaptic(severity);
      if (severity !== 'critical') {
        toastTimerRef.current = setTimeout(() => {
          setActiveToast(null);
          toastTimerRef.current = null;
        }, 4500);
      }
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const stopGpsWatch = useCallback(() => {
    if (gpsWatchSubRef.current) {
      gpsWatchSubRef.current.remove();
      gpsWatchSubRef.current = null;
    }
    setIsLiveGpsWatchActive(false);
  }, []);

  const resetTransientAccountState = useCallback(() => {
    stopGpsWatch();
    previousRouteRef.current = null;
    registeredPushTokenRef.current = null;
    setCurrentLocation(null);
    setPreferredCenterId(null);
    setRouteChangeAssessment(null);
    setAiInterpretation(null);
    setShareSession(null);
    setSharedWithMe([]);
    setIncomingInvitations([]);
    setContacts([]);
    setCheckIns([]);
    setContactLogs([]);
    setOfflineWriteQueue([]);
    setPushTokenRegistered(false);
  }, [stopGpsWatch]);

  // 1. Real connectivity monitoring
  const prevOnlineRef = useRef<boolean>(deviceOnline);
  useEffect(() => {
    const unsubscribeNet = NetInfo.addEventListener((state) => {
      const connected = Boolean(state.isConnected && state.isInternetReachable !== false);
      setDeviceOnline(connected);
    });

    let cleanupWeb: (() => void) | undefined;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const onOnline = () => setDeviceOnline(true);
      const onOffline = () => setDeviceOnline(false);
      window.addEventListener('online', onOnline);
      window.addEventListener('offline', onOffline);
      cleanupWeb = () => {
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
      };
    }

    return () => {
      unsubscribeNet();
      cleanupWeb?.();
    };
  }, []);

  // 2. Restore Firebase Auth session
  useEffect(() => {
    const unsub = subscribeFirebaseAuth((user) => {
      const nextUid = user ? user.uid : 'guest';
      if (nextUid !== activeUidRef.current) {
        resetTransientAccountState();
      }
      if (user) {
        setAuthSession({
          mode: 'authenticated',
          uid: user.uid,
          email: user.email ?? null,
          emailVerified: Boolean(user.emailVerified),
          restoredAt: new Date().toISOString(),
        });
      } else {
        setAuthSession({
          mode: 'guest',
          uid: 'guest',
          email: null,
          emailVerified: false,
          restoredAt: new Date().toISOString(),
        });
      }
    });
    return () => unsub();
  }, [resetTransientAccountState]);

  // 3. Hydrate scoped storage strictly guarded by active UID
  useEffect(() => {
    const targetUid = authSession.uid;
    const targetMode = authSession.mode;
    const targetEmail = authSession.email;
    const targetScope = getScopeId(targetUid, targetMode === 'guest');
    let cancelled = false;

    (async () => {
      await purgeLegacyUnscopedBundles();
      if (cancelled || activeUidRef.current !== targetUid) return;

      const publicCache = await loadPublicDisasterCache(targetScope);
      let sensitiveState = null;
      let readErr: string | null = null;
      try {
        sensitiveState = await loadSensitiveUserState(targetScope, targetUid);
      } catch (err) {
        readErr =
          err instanceof Error
            ? `Secure storage read failed (${err.message}). Sensitive data kept in memory only.`
            : 'Secure storage unavailable. Sensitive data kept in memory only.';
      }

      if (cancelled || activeUidRef.current !== targetUid) return;
      setStorageError(readErr);

      if (publicCache) {
        setDataSourceModeState(publicCache.dataSourceMode);
        setHasCompletedOnboarding(publicCache.hasCompletedOnboarding);
        if (publicCache.dataSourceMode === 'live') {
          setLiveHazards(publicCache.hazards);
          setLiveCenters(publicCache.centers);
          setLiveRoads(publicCache.roads);
          setLiveAlerts(publicCache.alerts);
        } else {
          // Re-mint fresh evergreen demo timestamps on restart without touching official live timestamps
          const now = Date.now();
          setDemoHazards(buildDemoHazardZones(now));
          setDemoCenters(buildDemoEvacuationCenters(now));
          setDemoRoads(buildDemoRoadSegments(CAMARINES_NORTE_BASE_ROAD_SEGMENTS, now));
          setDemoAlerts(buildDemoAlerts(now));
        }
        setNotifiedAlertIds(publicCache.notifiedAlertIds || []);
        setLastLiveDataFetchedAt(publicCache.lastLiveDataFetchedAt);
        setCacheSavedAt(publicCache.cachedAt);
      } else {
        setHasCompletedOnboarding(targetMode === 'authenticated');
        setCacheSavedAt(null);
      }

      if (sensitiveState) {
        setProfile(sensitiveState.profile);
        setContacts(sensitiveState.contacts);
        setShareSession(sensitiveState.shareSession);
        setCheckIns(sensitiveState.checkIns);
        setContactLogs(sensitiveState.contactLogs);
        setNotificationPrefs({
          ...DEFAULT_NOTIFICATION_PREFS,
          ...sensitiveState.notificationPrefs,
          criticalSafetyAlertsLocked: true,
        });
        setCurrentLocation(sensitiveState.lastLocation);
        setOfflineWriteQueue(sensitiveState.offlineWriteQueue);
        if (sensitiveState.lastRoute) {
          previousRouteRef.current = sensitiveState.lastRoute;
        }
      } else {
        setProfile(createEmptyProfile(targetUid, targetMode === 'guest', targetEmail ?? ''));
        setContacts([]);
        setShareSession(null);
        setCheckIns([]);
        setContactLogs([]);
        setNotificationPrefs(DEFAULT_NOTIFICATION_PREFS);
        setCurrentLocation(null);
        setOfflineWriteQueue([]);
      }

      if (
        targetMode === 'authenticated' &&
        isBackendApiConfigured &&
        deviceOnlineRef.current
      ) {
        try {
          const cloud = await fetchOwnerAccountBundle();
          if (cancelled || activeUidRef.current !== targetUid) return;
          if (cloud.profile) {
            setProfile((prev) => ({
              ...prev,
              ...cloud.profile,
              uid: targetUid,
              isGuest: false,
            }));
            setHasCompletedOnboarding(true);
          }
          setContacts(cloud.contacts);
          setIncomingInvitations(cloud.incomingInvitations);
          setShareSession(cloud.activeShareSession);
          setSharedWithMe(cloud.sharedWithMe);
          setCheckIns(cloud.checkIns);
          if (cloud.notificationPrefs) {
            setNotificationPrefs({
              ...DEFAULT_NOTIFICATION_PREFS,
              ...cloud.notificationPrefs,
              criticalSafetyAlertsLocked: true,
            });
          }
        } catch {
          // Remain cleanly on locally hydrated state when backend unreachable
        }
      }

      if (!cancelled && activeUidRef.current === targetUid) {
        setHydratedUid(targetUid);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authSession.uid, authSession.mode, authSession.email]);

  const roadSegments = dataSourceMode === 'demo' ? demoRoads : liveRoads;
  const rawHazards = dataSourceMode === 'demo' ? demoHazards : liveHazards;
  const centers = dataSourceMode === 'demo' ? demoCenters : liveCenters;
  const rawAlerts = dataSourceMode === 'demo' ? demoAlerts : liveAlerts;

  const hazards = useMemo(
    () => filterActiveHazards(rawHazards, clockMs),
    [rawHazards, clockMs]
  );
  const alerts = useMemo(
    () => filterActiveAlerts(rawAlerts, clockMs),
    [rawAlerts, clockMs]
  );

  const routeOutcome = useMemo<DeterministicRouteOutcome>(() => {
    return calculateDeterministicEvacuationRoute({
      userLocation: currentLocation,
      disasterType: activeDisasterType,
      accessibilityNeeds: profile.accessibilityNeeds,
      nodes: roadNodes,
      segments: roadSegments,
      hazards,
      centers,
      preferredCenterId,
      isOffline: isEffectivelyOffline,
      nowMs: clockMs,
    });
  }, [
    currentLocation,
    activeDisasterType,
    profile.accessibilityNeeds,
    roadNodes,
    roadSegments,
    hazards,
    centers,
    preferredCenterId,
    isEffectivelyOffline,
    clockMs,
  ]);

  const activeRoute = routeOutcome.status === 'route_found' ? routeOutcome.route : null;

  // Monitor previous active path against updated hazards & roads using the SAME clockMs
  useEffect(() => {
    const prev = previousRouteRef.current;
    let timer: ReturnType<typeof setTimeout> | null = null;
    if (prev && currentLocation) {
      const assessment = evaluateRouteAgainstUpdates(prev, {
        userLocation: currentLocation,
        disasterType: activeDisasterType,
        accessibilityNeeds: profile.accessibilityNeeds,
        nodes: roadNodes,
        segments: roadSegments,
        hazards,
        centers,
        isOffline: isEffectivelyOffline,
        nowMs: clockMs,
      });
      if (assessment.status !== 'unchanged') {
        timer = setTimeout(() => {
          setRouteChangeAssessment(assessment);
          showToast(
            assessment.status === 'no_safe_alternative'
              ? 'Route Unsafe'
              : assessment.destinationChangedExplicitly
              ? 'Destination Updated'
              : 'Route Recalculated',
            assessment.reasons[0] || 'Your previous route was flagged.',
            'critical'
          );
        }, 0);
      }
    }
    if (activeRoute) {
      previousRouteRef.current = activeRoute;
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [
    hazards,
    roadSegments,
    centers,
    activeDisasterType,
    currentLocation,
    profile.accessibilityNeeds,
    roadNodes,
    isEffectivelyOffline,
    clockMs,
    activeRoute,
    showToast,
  ]);

  // Persist non-sensitive public disaster cache ONLY after hydration matches active UID
  useEffect(() => {
    if (!isHydrated || hydratedUid !== authSession.uid) return;
    let cancelled = false;
    const now = new Date().toISOString();
    savePublicDisasterCache({
      scopeId,
      dataSourceMode,
      hasCompletedOnboarding,
      hazards: rawHazards,
      centers,
      roads: roadSegments,
      alerts: rawAlerts,
      notifiedAlertIds: notifiedAlertIds.slice(-200),
      lastLiveDataFetchedAt,
      cachedAt: now,
    })
      .then(() => {
        if (!cancelled) setCacheSavedAt(now);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [
    isHydrated,
    hydratedUid,
    authSession.uid,
    scopeId,
    dataSourceMode,
    hasCompletedOnboarding,
    rawHazards,
    centers,
    roadSegments,
    rawAlerts,
    notifiedAlertIds,
    lastLiveDataFetchedAt,
  ]);

  // Persist sensitive user state strictly via SecureStore (native) or memory-only (web)
  useEffect(() => {
    if (!isHydrated || hydratedUid !== authSession.uid) return;
    const now = new Date().toISOString();
    saveSensitiveUserState({
      scopeId,
      ownerUid: authSession.uid,
      profile,
      contacts,
      shareSession,
      checkIns,
      contactLogs,
      notificationPrefs,
      lastLocation: currentLocation,
      lastRoute: activeRoute,
      offlineWriteQueue,
      savedAt: now,
    }).catch((err) => {
      setStorageError(
        err instanceof Error
          ? `Secure storage write failed (${err.message}). Kept in memory only.`
          : 'Secure storage write failed. Kept in memory only.'
      );
    });
  }, [
    isHydrated,
    hydratedUid,
    authSession.uid,
    scopeId,
    profile,
    contacts,
    shareSession,
    checkIns,
    contactLogs,
    notificationPrefs,
    currentLocation,
    activeRoute,
    offlineWriteQueue,
  ]);

  const queueOfflineWrite = useCallback(
    (
      type: OfflineWriteOperation['type'],
      idempotencyKey: string,
      payload: Record<string, unknown>,
      payloadSummary: string
    ) => {
      if (authSession.mode !== 'authenticated') return;
      setOfflineWriteQueue((prev) =>
        enqueueDeduplicatedOperation(prev, {
          idempotencyKey,
          ownerUid: authSession.uid,
          type,
          payload,
          payloadSummary,
        })
      );
    },
    [authSession.mode, authSession.uid]
  );

  const triggerDeduplicatedNotifications = useCallback(
    async (incomingAlerts: CivilianAlert[]) => {
      const activeList = filterActiveAlerts(incomingAlerts, Date.now());
      const seen = new Set(notifiedAlertIds);
      const newlyNotified: string[] = [];

      for (const alert of activeList) {
        const stableId = alert.sourceAlertId || alert.id;
        if (seen.has(stableId)) continue;
        if (
          !alertMatchesPreferences(
            alert,
            notificationPrefs,
            currentLocation,
            profile.municipality
          )
        ) {
          continue;
        }
        seen.add(stableId);
        newlyNotified.push(stableId);
        await scheduleLocalSafetyNotification({
          title: alert.title,
          body: `${alert.affectedArea}: ${alert.recommendedAction}`,
        });
      }

      if (newlyNotified.length > 0) {
        setNotifiedAlertIds((prev) =>
          Array.from(new Set([...prev, ...newlyNotified])).slice(-200)
        );
      }
    },
    [notifiedAlertIds, notificationPrefs, currentLocation, profile.municipality]
  );

  const refreshLiveDisasterData = useCallback(async () => {
    if (dataSourceMode === 'demo') return;
    if (isEffectivelyOffline) {
      setLiveFeedReachable(false);
      setLastLiveDataError('Offline — cannot fetch live disaster feed.');
      return;
    }
    if (!isBackendApiConfigured) {
      setLiveFeedReachable(false);
      setLastLiveDataError(
        'Backend API URL not configured. Use official PAGASA/PHIVOLCS links or Demonstration Mode.'
      );
      return;
    }

    setIsLoadingLiveData(true);
    setLastLiveDataError(null);
    try {
      const snap = await fetchBackendDisasterSnapshot();
      setLiveHazards(snap.hazards);
      setLiveCenters(snap.centers);
      // Authoritatively replace roads (clearing removed roads on empty snapshot!)
      setLiveRoads(snap.roads);
      setLiveAlerts(snap.alerts);
      setLastLiveDataFetchedAt(snap.fetchedAt);
      setLiveFeedReachable(snap.liveFeedReachable);
      setClockMs(Date.now());
      await triggerDeduplicatedNotifications(snap.alerts);
    } catch (err) {
      setLiveFeedReachable(false);
      setLastLiveDataError(
        err instanceof Error ? err.message : 'Failed to fetch live disaster snapshot.'
      );
    } finally {
      setIsLoadingLiveData(false);
    }
  }, [dataSourceMode, isEffectivelyOffline, triggerDeduplicatedNotifications]);

  const flushOfflineWriteQueue = useCallback(async () => {
    const uidAtStart = authSession.uid;
    if (
      !isHydrated ||
      hydratedUid !== uidAtStart ||
      isEffectivelyOffline ||
      authSession.mode !== 'authenticated' ||
      !isBackendApiConfigured ||
      offlineWriteQueue.length === 0
    ) {
      return;
    }

    const ownedOps = offlineWriteQueue.filter((op) => op.ownerUid === uidAtStart);
    if (ownedOps.length === 0) return;

    const remaining: OfflineWriteOperation[] = [];
    let syncedCount = 0;

    for (const op of ownedOps) {
      if (activeUidRef.current !== uidAtStart) return;
      try {
        await replayCivilianOperationToBackend(op);
        syncedCount += 1;
        if (op.type === 'check_in_create' || op.type === 'check_in_update') {
          const ciId = String(op.payload.id || '');
          setCheckIns((prev) =>
            prev.map((c) => (c.id === ciId ? { ...c, syncStatus: 'synced' } : c))
          );
        }
        if (op.type === 'share_session_revoke') {
          setShareSession((prev) =>
            prev && prev.id === String(op.payload.id || '')
              ? { ...prev, revocationPendingSync: false }
              : prev
          );
        }
        if (op.type === 'push_token_register') {
          setPushTokenRegistered(true);
        }
      } catch (err) {
        remaining.push({
          ...op,
          retryCount: op.retryCount + 1,
          status: 'failed',
          lastError: err instanceof Error ? err.message : 'Backend sync failed',
          updatedAt: new Date().toISOString(),
        });
      }
    }

    if (activeUidRef.current !== uidAtStart) return;
    setOfflineWriteQueue(remaining);
    if (syncedCount > 0) {
      showToast('Synced', `Synchronized ${syncedCount} pending record(s).`, 'info');
    }
  }, [
    authSession.uid,
    authSession.mode,
    isHydrated,
    hydratedUid,
    isEffectivelyOffline,
    offlineWriteQueue,
    showToast,
  ]);

  // 4. Refresh live snapshot on startup, resume, and reconnect (via scheduled async callback)
  useEffect(() => {
    if (!isHydrated || dataSourceMode !== 'live' || isEffectivelyOffline || !isBackendApiConfigured) {
      return;
    }
    const t = setTimeout(() => {
      refreshLiveDisasterData().catch(() => {});
    }, 0);
    return () => clearTimeout(t);
  }, [isHydrated, dataSourceMode, isEffectivelyOffline, refreshLiveDisasterData]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && dataSourceMode === 'live' && !isEffectivelyOffline) {
        refreshLiveDisasterData().catch(() => {});
        flushOfflineWriteQueue().catch(() => {});
      }
    });
    return () => sub.remove();
  }, [dataSourceMode, isEffectivelyOffline, refreshLiveDisasterData, flushOfflineWriteQueue]);

  useEffect(() => {
    const wasOnline = prevOnlineRef.current;
    prevOnlineRef.current = !isEffectivelyOffline;
    if (!wasOnline && !isEffectivelyOffline && isHydrated) {
      const t = setTimeout(() => {
        if (dataSourceMode === 'live') {
          refreshLiveDisasterData().catch(() => {});
        }
        flushOfflineWriteQueue().catch(() => {});
      }, 0);
      return () => clearTimeout(t);
    }
  }, [
    isEffectivelyOffline,
    isHydrated,
    dataSourceMode,
    refreshLiveDisasterData,
    flushOfflineWriteQueue,
  ]);

  const stopAndRevokeLocationShare = useCallback(async () => {
    stopGpsWatch();
    if (!shareSession) return;
    const now = new Date().toISOString();
    const shareId = shareSession.id;

    let revocationPendingSync = false;
    if (authSession.mode === 'authenticated' && isBackendApiConfigured) {
      if (isEffectivelyOffline) {
        revocationPendingSync = true;
        queueOfflineWrite(
          'share_session_revoke',
          `share_revoke_${shareId}`,
          { id: shareId, revokedAt: now },
          'Revoke active location sharing session'
        );
      } else {
        try {
          await revokeLocationShareApi(shareId);
        } catch {
          revocationPendingSync = true;
          queueOfflineWrite(
            'share_session_revoke',
            `share_revoke_${shareId}`,
            { id: shareId, revokedAt: now },
            'Revoke active location sharing session'
          );
        }
      }
    }

    setShareSession({
      ...shareSession,
      active: false,
      revokedAt: now,
      revocationPendingSync,
    });

    showToast(
      revocationPendingSync ? 'Stopped Locally (Revoke Queued)' : 'Sharing Revoked',
      revocationPendingSync
        ? 'Local GPS stopped. Server revocation will sync when back online.'
        : 'Live GPS watch stopped and backend access revoked.',
      revocationPendingSync ? 'warning' : 'info'
    );
  }, [
    stopGpsWatch,
    shareSession,
    authSession.mode,
    isEffectivelyOffline,
    queueOfflineWrite,
    showToast,
  ]);

  // Auto-expire active location sharing session via timer
  useEffect(() => {
    if (!shareSession?.active) return;
    const msLeft = Math.max(0, Date.parse(shareSession.expiresAt) - Date.now());
    const timer = setTimeout(() => {
      stopAndRevokeLocationShare().catch(() => {});
    }, Math.min(msLeft, 2_147_483_647));
    return () => clearTimeout(timer);
  }, [shareSession, stopAndRevokeLocationShare]);

  useEffect(() => () => stopGpsWatch(), [stopGpsWatch]);

  // ================= AUTH & ONBOARDING ACTIONS =================

  const continueAsGuest = useCallback(
    async (startInDemoMode = false) => {
      if (authSession.mode === 'authenticated') {
        await stopAndRevokeLocationShare().catch(() => {});
        if (registeredPushTokenRef.current && isBackendApiConfigured) {
          await unregisterPushTokenApi(registeredPushTokenRef.current).catch(() => {});
        }
        await signOutCivilianAccount().catch(() => {});
        resetTransientAccountState();
      }
      setAuthSession({
        mode: 'guest',
        uid: 'guest',
        email: null,
        emailVerified: false,
        restoredAt: new Date().toISOString(),
      });
      if (startInDemoMode) {
        const now = Date.now();
        setDemoHazards(buildDemoHazardZones(now));
        setDemoCenters(buildDemoEvacuationCenters(now));
        setDemoRoads(buildDemoRoadSegments(CAMARINES_NORTE_BASE_ROAD_SEGMENTS, now));
        setDemoAlerts(buildDemoAlerts(now));
        setDataSourceModeState('demo');
      }
      setHasCompletedOnboarding(true);
    },
    [authSession.mode, stopAndRevokeLocationShare, resetTransientAccountState]
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const user = await signInCivilianAccount(email, password);
      resetTransientAccountState();
      setAuthSession({
        mode: 'authenticated',
        uid: user.uid,
        email: user.email ?? email.trim(),
        emailVerified: Boolean(user.emailVerified),
        restoredAt: new Date().toISOString(),
      });
      setHasCompletedOnboarding(true);
      showToast('Signed In', `Signed in as ${user.email ?? 'civilian'}.`, 'info');
    },
    [resetTransientAccountState, showToast]
  );

  const registerCivilian = useCallback(
    async (params: {
      email: string;
      password: string;
      fullName: string;
      phone: string;
      homeAddress: string;
      municipality: string;
      barangay: string;
      accessibilityNeeds: AccessibilityNeed[];
      otherAccessibilityNote: string;
    }) => {
      const user = await registerCivilianAccount(params.email, params.password);
      resetTransientAccountState();
      const now = new Date().toISOString();
      const autoLargeText =
        params.accessibilityNeeds.includes('pwd_visual') ||
        params.accessibilityNeeds.includes('elderly');
      const newProfile: CivilianProfile = {
        uid: user.uid,
        isGuest: false,
        fullName: params.fullName.trim(),
        phone: params.phone.trim(),
        email: user.email ?? params.email.trim(),
        homeAddress: params.homeAddress.trim(),
        municipality: params.municipality,
        barangay: params.barangay,
        accessibilityNeeds: params.accessibilityNeeds,
        otherAccessibilityNote: params.otherAccessibilityNote.trim(),
        accessibilityPrefs: {
          ...DEFAULT_ACCESSIBILITY_PREFS,
          largeText: autoLargeText,
          largeTouchTargets: autoLargeText,
        },
        updatedAt: now,
      };
      setAuthSession({
        mode: 'authenticated',
        uid: user.uid,
        email: newProfile.email,
        emailVerified: Boolean(user.emailVerified),
        restoredAt: now,
      });
      setProfile(newProfile);
      setHasCompletedOnboarding(true);

      if (isBackendApiConfigured) {
        try {
          await saveOwnerProfileApi(newProfile);
        } catch {
          setOfflineWriteQueue((prev) =>
            enqueueDeduplicatedOperation(prev, {
              idempotencyKey: `profile_${user.uid}`,
              ownerUid: user.uid,
              type: 'profile_update',
              payload: newProfile as unknown as Record<string, unknown>,
              payloadSummary: 'Initial civilian profile',
            })
          );
        }
      }
      showToast(
        'Account Created',
        'Check your inbox to verify your email before accepting family invitations.',
        'info'
      );
    },
    [resetTransientAccountState, showToast]
  );

  const sendVerificationEmail = useCallback(async () => {
    await sendCivilianEmailVerification();
    showToast(
      'Verification Email Sent',
      'Open the link in your inbox, then tap Refresh Verification Status.',
      'info'
    );
  }, [showToast]);

  const refreshEmailVerification = useCallback(async () => {
    const updated = await reloadCivilianAuthUser();
    if (!updated) return;
    setAuthSession((prev) => ({
      ...prev,
      emailVerified: updated.emailVerified,
    }));
    showToast(
      updated.emailVerified ? 'Email Verified' : 'Still Unverified',
      updated.emailVerified
        ? 'Your email is verified — you can now accept family invitations.'
        : 'Verification link not confirmed yet. Check your email inbox.',
      updated.emailVerified ? 'info' : 'warning'
    );
  }, [showToast]);

  const signOutUser = useCallback(async () => {
    if (shareSession?.active) {
      await stopAndRevokeLocationShare().catch(() => {});
    }
    if (registeredPushTokenRef.current && isBackendApiConfigured) {
      await unregisterPushTokenApi(registeredPushTokenRef.current).catch(() => {});
    }
    await signOutCivilianAccount().catch(() => {});
    resetTransientAccountState();
    setAuthSession({
      mode: 'guest',
      uid: 'guest',
      email: null,
      emailVerified: false,
      restoredAt: new Date().toISOString(),
    });
    showToast('Signed Out', 'Sharing stopped and push token unregistered.', 'info');
  }, [shareSession, stopAndRevokeLocationShare, resetTransientAccountState, showToast]);

  const markOnboardingDone = useCallback(() => setHasCompletedOnboarding(true), []);

  // ================= DATA MODE & OFFLINE ACTIONS =================

  const setDataSourceMode = useCallback(
    (mode: DataSourceMode) => {
      if (mode === 'demo' && shareSession?.active) {
        stopAndRevokeLocationShare().catch(() => {});
      }
      previousRouteRef.current = null;
      setRouteChangeAssessment(null);
      setPreferredCenterId(null);
      setDataSourceModeState(mode);
      if (mode === 'demo') {
        const now = Date.now();
        setLiveFeedReachable(false);
        setDemoHazards(buildDemoHazardZones(now));
        setDemoCenters(buildDemoEvacuationCenters(now));
        setDemoRoads(buildDemoRoadSegments(CAMARINES_NORTE_BASE_ROAD_SEGMENTS, now));
        setDemoAlerts(buildDemoAlerts(now));
      }
      showToast(
        mode === 'demo' ? 'Demonstration Mode Active' : 'Live Data Mode Active',
        mode === 'demo'
          ? 'Showing clearly labeled sample data.'
          : 'Sample data hidden; querying live backend.',
        mode === 'demo' ? 'warning' : 'info'
      );
    },
    [shareSession, stopAndRevokeLocationShare, showToast]
  );

  const toggleManualOfflineMode = useCallback(() => {
    setManualOfflineMode((prev) => {
      const next = !prev;
      showToast(
        next ? 'Offline Mode On' : 'Online Mode Restored',
        next ? 'Using local vector map & cached records.' : 'Live connectivity resumed.',
        next ? 'warning' : 'info'
      );
      return next;
    });
  }, [showToast]);

  const downloadOfflineCacheNow = useCallback(async () => {
    const now = new Date().toISOString();
    setCacheSavedAt(now);
    await savePublicDisasterCache({
      scopeId,
      dataSourceMode,
      hasCompletedOnboarding,
      hazards: rawHazards,
      centers,
      roads: roadSegments,
      alerts: rawAlerts,
      notifiedAlertIds,
      lastLiveDataFetchedAt,
      cachedAt: now,
    });
    showToast('Offline Cache Saved', 'Local road graph, advisories, and directory saved.', 'info');
  }, [
    scopeId,
    dataSourceMode,
    hasCompletedOnboarding,
    rawHazards,
    centers,
    roadSegments,
    rawAlerts,
    notifiedAlertIds,
    lastLiveDataFetchedAt,
    showToast,
  ]);

  const clearCurrentUserCache = useCallback(async () => {
    await stopAndRevokeLocationShare().catch(() => {});
    await clearScopedUserStorage(scopeId);
    setLiveHazards([]);
    setLiveCenters([]);
    setLiveAlerts([]);
    setLiveRoads(CAMARINES_NORTE_BASE_ROAD_SEGMENTS);
    setOfflineWriteQueue([]);
    setNotifiedAlertIds([]);
    setCacheSavedAt(null);
    showToast('Cache Cleared', 'Cleared cached records for this scope.', 'info');
  }, [scopeId, stopAndRevokeLocationShare, showToast]);

  // ================= LOCATION & MAP ACTIONS =================

  const requestDeviceGps = useCallback(async (): Promise<GpsPermissionState> => {
    try {
      const servicesOn = await Location.hasServicesEnabledAsync().catch(() => true);
      if (!servicesOn) {
        setGpsPermission('unavailable');
        if (shareSession?.active) await stopAndRevokeLocationShare();
        showToast('GPS Disabled', 'Enable GPS or choose a manual planning pin.', 'warning');
        return 'unavailable';
      }
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setGpsPermission('denied');
        if (shareSession?.active) await stopAndRevokeLocationShare();
        showToast('GPS Denied', 'Location is never fabricated when denied.', 'warning');
        return 'denied';
      }
      setGpsPermission('granted');
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setCurrentLocation({
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
        accuracyMeters:
          pos.coords.accuracy !== null ? Math.round(pos.coords.accuracy) : null,
        source: 'gps',
        label: 'Device GPS Fix',
        updatedAt: new Date().toISOString(),
      });
      showToast(
        'GPS Locked',
        `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`,
        'info'
      );
      return 'granted';
    } catch {
      setGpsPermission('unavailable');
      if (shareSession?.active) await stopAndRevokeLocationShare();
      showToast('GPS Unavailable', 'Select a manual planning pin if needed.', 'warning');
      return 'unavailable';
    }
  }, [shareSession, stopAndRevokeLocationShare, showToast]);

  const setManualReferenceLocation = useCallback(
    (point: GeoPoint, label: string) => {
      if (shareSession?.active) {
        stopAndRevokeLocationShare().catch(() => {});
      }
      setCurrentLocation({
        lat: Number(point.lat.toFixed(6)),
        lng: Number(point.lng.toFixed(6)),
        accuracyMeters: null,
        source: dataSourceMode === 'demo' ? 'demo_preset' : 'manual_reference',
        label,
        updatedAt: new Date().toISOString(),
      });
    },
    [dataSourceMode, shareSession, stopAndRevokeLocationShare]
  );

  const clearLocationFix = useCallback(() => {
    if (shareSession?.active) {
      stopAndRevokeLocationShare().catch(() => {});
    }
    setCurrentLocation(null);
    previousRouteRef.current = null;
    setRouteChangeAssessment(null);
  }, [shareSession, stopAndRevokeLocationShare]);

  const toggleMapLayer = useCallback((layer: keyof MapLayerVisibility) => {
    setMapLayers((prev) => ({ ...prev, [layer]: !prev[layer] }));
  }, []);

  const refreshAiInterpretation = useCallback(async () => {
    setIsLoadingAi(true);
    try {
      const result = await requestOptionalAiInterpretation({
        disasterType: activeDisasterType,
        hazards,
        route: activeRoute,
        municipality: profile.municipality,
        isOffline: isEffectivelyOffline,
      });
      setAiInterpretation(result);
    } finally {
      setIsLoadingAi(false);
    }
  }, [
    activeDisasterType,
    hazards,
    activeRoute,
    profile.municipality,
    isEffectivelyOffline,
  ]);

  const acknowledgeRouteChange = useCallback(() => {
    if (routeChangeAssessment?.newRoute) {
      previousRouteRef.current = routeChangeAssessment.newRoute;
      if (routeChangeAssessment.destinationChangedExplicitly) {
        setPreferredCenterId(routeChangeAssessment.newRoute.targetCenter.id);
      }
    }
    setRouteChangeAssessment(null);
  }, [routeChangeAssessment]);

  const simulateDemoRouteHazard = useCallback(() => {
    if (dataSourceMode !== 'demo') {
      showToast('Demo Only', 'Enable Demonstration Mode to test route hazard injection.', 'warning');
      return;
    }
    if (!activeRoute || activeRoute.steps.length === 0) {
      showToast('No Active Route', 'Pick a Camarines Norte location first.', 'warning');
      return;
    }
    const targetSegId = activeRoute.segmentIds[0];
    const seg = demoRoads.find((s) => s.id === targetSegId);
    const fromN = roadNodes.find((n) => n.id === seg?.fromNodeId);
    const toN = roadNodes.find((n) => n.id === seg?.toNodeId);
    if (!seg || !fromN || !toN) return;

    const midpoint = {
      lat: Number(((fromN.lat + toN.lat) / 2).toFixed(5)),
      lng: Number(((fromN.lng + toN.lng) / 2).toFixed(5)),
    };
    const newHz = createDemoInterceptingHazard(midpoint, seg.name);
    setDemoHazards((prev) => [newHz, ...prev]);
    setDemoRoads((prev) =>
      prev.map((r) =>
        r.id === targetSegId
          ? {
              ...r,
              status: 'flooded',
              floodDepthCm: 75,
              conditionNote: '[DEMO] Simulated hazard closure on active route',
            }
          : r
      )
    );
    setDemoAlerts((prev) => [
      {
        id: `demo_reroute_${Date.now()}`,
        sourceAlertId: `DEMO-REROUTE-${targetSegId}`,
        title: `[DEMO] Route Safety Warning — ${seg.name}`,
        message: `Demonstration flood hazard intersects ${seg.name}. Inspect your recalculated route.`,
        category: 'route_safety_warning',
        severity: 'critical',
        disasterType: activeDisasterType,
        affectedArea: seg.name,
        municipality: 'Daet',
        affectedBarangays: ['Active Route Corridor'],
        center: midpoint,
        radiusKm: 0.6,
        recommendedAction: 'Open Route Recalculation Alert to review the safer path.',
        isOfficialAdvisory: false,
        provenance: newHz.provenance,
        read: false,
      },
      ...prev,
    ]);
  }, [dataSourceMode, activeRoute, demoRoads, roadNodes, activeDisasterType, showToast]);

  // ================= PROFILE, NOTIFICATIONS & EXPO PUSH TOKEN =================

  const updateCivilianProfile = useCallback(
    async (
      updates: Partial<
        Pick<
          CivilianProfile,
          | 'fullName'
          | 'phone'
          | 'homeAddress'
          | 'municipality'
          | 'barangay'
          | 'accessibilityNeeds'
          | 'otherAccessibilityNote'
          | 'accessibilityPrefs'
        >
      >
    ) => {
      const updated: CivilianProfile = {
        ...profile,
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      setProfile(updated);

      if (authSession.mode === 'authenticated' && isBackendApiConfigured) {
        if (isEffectivelyOffline) {
          queueOfflineWrite(
            'profile_update',
            `profile_${authSession.uid}`,
            updated as unknown as Record<string, unknown>,
            'Updated civilian safety profile'
          );
        } else {
          await saveOwnerProfileApi(updated).catch(() => {
            queueOfflineWrite(
              'profile_update',
              `profile_${authSession.uid}`,
              updated as unknown as Record<string, unknown>,
              'Updated civilian safety profile'
            );
          });
        }
      }
      showToast('Profile Saved', 'Your safety preferences were updated.', 'info');
    },
    [
      profile,
      authSession.mode,
      authSession.uid,
      isEffectivelyOffline,
      queueOfflineWrite,
      showToast,
    ]
  );

  const updateNotificationPrefs = useCallback(
    async (
      updates: Partial<Omit<NotificationPreferences, 'criticalSafetyAlertsLocked'>>
    ) => {
      const next: NotificationPreferences = {
        ...notificationPrefs,
        ...updates,
        criticalSafetyAlertsLocked: true,
      };
      setNotificationPrefs(next);
      if (authSession.mode === 'authenticated' && isBackendApiConfigured) {
        if (isEffectivelyOffline) {
          queueOfflineWrite(
            'notification_prefs_update',
            `notif_prefs_${authSession.uid}`,
            next as unknown as Record<string, unknown>,
            'Notification preferences update'
          );
        } else {
          await saveNotificationPrefsApi(next).catch(() => {
            queueOfflineWrite(
              'notification_prefs_update',
              `notif_prefs_${authSession.uid}`,
              next as unknown as Record<string, unknown>,
              'Notification preferences update'
            );
          });
        }
      }
    },
    [
      notificationPrefs,
      authSession.mode,
      authSession.uid,
      isEffectivelyOffline,
      queueOfflineWrite,
    ]
  );

  const requestNotificationPermissions = useCallback(async () => {
    const res = await requestNotificationPermissionStatus();
    setNotificationPermission(res);

    let registeredExpoPush = false;
    if (res === 'granted' && authSession.mode === 'authenticated' && isBackendApiConfigured) {
      const projectId = resolveExpoProjectId();
      if (Platform.OS !== 'web' && projectId) {
        try {
          // Use Expo push token compatible with Expo Push API (never raw APNs/FCM token)
          const expoTokenResp = await Notifications.getExpoPushTokenAsync({ projectId });
          const expoToken = expoTokenResp.data;
          if (expoToken) {
            registeredPushTokenRef.current = expoToken;
            if (isEffectivelyOffline) {
              queueOfflineWrite(
                'push_token_register',
                `push_${authSession.uid}_${Platform.OS}`,
                { token: expoToken, platform: Platform.OS },
                'Register Expo push token'
              );
            } else {
              await registerPushTokenApi({ token: expoToken, platform: Platform.OS });
              setPushTokenRegistered(true);
              registeredExpoPush = true;
            }
          }
        } catch {
          // Physical device + valid EAS projectId required for Expo push token
        }
      }
    }

    showToast(
      res === 'granted' ? 'Notifications Enabled' : 'Notification Permission',
      res === 'granted'
        ? registeredExpoPush
          ? 'Local alerts enabled and Expo push token registered.'
          : 'Local alerts enabled. Remote Expo push requires an EAS projectId on a physical device.'
        : 'Permission not granted or unavailable here.',
      res === 'granted' ? 'info' : 'warning'
    );
  }, [authSession.mode, authSession.uid, isEffectivelyOffline, queueOfflineWrite, showToast]);

  const markAlertRead = useCallback(
    (alertId: string) => {
      if (dataSourceMode === 'demo') {
        setDemoAlerts((prev) =>
          prev.map((a) => (a.id === alertId ? { ...a, read: true } : a))
        );
      } else {
        setLiveAlerts((prev) =>
          prev.map((a) => (a.id === alertId ? { ...a, read: true } : a))
        );
      }
    },
    [dataSourceMode]
  );

  // ================= CONTACTS, INVITATIONS & LIVE GPS SHARING =================

  const addEmergencyContact = useCallback(
    async (params: {
      name: string;
      relationship: string;
      phone: string;
      email?: string;
      isAppUser: boolean;
    }) => {
      const now = new Date().toISOString();
      const contact: EmergencyContact = {
        id: `ct_${Date.now()}_${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 8)}`,
        name: params.name.trim(),
        relationship: params.relationship.trim() || 'Family',
        phone: params.phone.trim(),
        email: params.email?.trim().toLowerCase() || null,
        isAppUser: params.isAppUser,
        inviteStatus: params.isAppUser ? 'pending' : 'not_invited',
        linkedUserUid: null,
        createdAt: now,
        updatedAt: now,
      };
      setContacts((prev) => [...prev, contact]);

      if (authSession.mode === 'authenticated' && isBackendApiConfigured) {
        if (isEffectivelyOffline) {
          queueOfflineWrite(
            'contact_upsert',
            `contact_${contact.id}`,
            contact as unknown as Record<string, unknown>,
            `Save contact ${contact.name}`
          );
        } else {
          try {
            const saved = await upsertOwnerContactApi(contact);
            setContacts((prev) =>
              prev.map((c) => (c.id === contact.id ? saved : c))
            );
          } catch {
            queueOfflineWrite(
              'contact_upsert',
              `contact_${contact.id}`,
              contact as unknown as Record<string, unknown>,
              `Save contact ${contact.name}`
            );
          }
        }
      }
      showToast(
        'Contact Saved',
        contact.isAppUser
          ? `Invitation pending for ${contact.name} (requires verified email acceptance).`
          : `${contact.name} saved for manual SMS composition.`,
        'info'
      );
    },
    [authSession.mode, isEffectivelyOffline, queueOfflineWrite, showToast]
  );

  const removeEmergencyContact = useCallback(
    async (contactId: string) => {
      setContacts((prev) => prev.filter((c) => c.id !== contactId));

      if (shareSession?.active && shareSession.selectedRecipientIds.includes(contactId)) {
        const remaining = shareSession.selectedRecipientIds.filter((id) => id !== contactId);
        if (remaining.length === 0) {
          await stopAndRevokeLocationShare();
        } else {
          setShareSession((prev) =>
            prev ? { ...prev, selectedRecipientIds: remaining } : null
          );
        }
      }

      if (authSession.mode === 'authenticated' && isBackendApiConfigured) {
        if (isEffectivelyOffline) {
          queueOfflineWrite(
            'contact_delete',
            `contact_del_${contactId}`,
            { id: contactId },
            'Remove emergency contact'
          );
        } else {
          await deleteOwnerContactApi(contactId).catch(() => {
            queueOfflineWrite(
              'contact_delete',
              `contact_del_${contactId}`,
              { id: contactId },
              'Remove emergency contact'
            );
          });
        }
      }
    },
    [
      shareSession,
      stopAndRevokeLocationShare,
      authSession.mode,
      isEffectivelyOffline,
      queueOfflineWrite,
    ]
  );

  const respondToIncomingInvitation = useCallback(
    async (contactId: string, decision: 'accepted' | 'declined') => {
      if (authSession.mode !== 'authenticated' || !isBackendApiConfigured) {
        throw new Error('Sign in with a configured backend to respond to invitations.');
      }
      if (!authSession.emailVerified) {
        throw new Error(
          'Verify your email address first before accepting family invitations.'
        );
      }
      const updated = await respondToIncomingInvitationApi(contactId, decision);
      setIncomingInvitations((prev) =>
        prev.map((inv) => (inv.contactId === contactId ? updated : inv))
      );
      showToast(
        decision === 'accepted' ? 'Invitation Accepted' : 'Invitation Declined',
        decision === 'accepted'
          ? `Connected with ${updated.ownerName} for future consented shares.`
          : `Declined invitation from ${updated.ownerName}.`,
        'info'
      );
    },
    [authSession.mode, authSession.emailVerified, showToast]
  );

  const refreshSharedWithMe = useCallback(async () => {
    if (
      authSession.mode !== 'authenticated' ||
      !isBackendApiConfigured ||
      isEffectivelyOffline
    ) {
      return;
    }
    try {
      const shares = await fetchSharedWithMeApi();
      setSharedWithMe(shares);
    } catch {
      // Keep prior state
    }
  }, [authSession.mode, isEffectivelyOffline]);

  const startConsentLocationShare = useCallback(
    async (params: {
      selectedRecipientIds: string[];
      durationHours: number;
      consentConfirmed: boolean;
    }) => {
      if (authSession.mode !== 'authenticated') {
        throw new Error('Sign in to start live in-app GPS sharing.');
      }
      if (!isBackendApiConfigured) {
        throw new Error('Configure EXPO_PUBLIC_API_BASE_URL for live GPS sharing.');
      }
      if (isEffectivelyOffline) {
        throw new Error('Cannot start live GPS sharing while offline.');
      }
      if (dataSourceMode === 'demo') {
        throw new Error('Live GPS sharing is disabled in Demonstration Mode.');
      }
      if (!params.consentConfirmed) {
        throw new Error('Explicit consent confirmation is required.');
      }
      if (params.selectedRecipientIds.length === 0) {
        throw new Error('Select at least one accepted app contact.');
      }

      const selectedContacts = contacts.filter((c) =>
        params.selectedRecipientIds.includes(c.id)
      );
      const nonEligible = selectedContacts.filter(
        (c) => !c.isAppUser || c.inviteStatus !== 'accepted' || !c.linkedUserUid
      );
      if (nonEligible.length > 0) {
        throw new Error(
          `Only app contacts with independently accepted invitations can receive live GPS shares.`
        );
      }
      if (!currentLocation || currentLocation.source !== 'gps') {
        throw new Error(
          'Live GPS sharing requires a real device GPS fix (manual/demo points cannot be shared).'
        );
      }

      const perm = await Location.getForegroundPermissionsAsync().catch(() => ({
        status: 'denied',
      }));
      if (perm.status !== 'granted') {
        setGpsPermission('denied');
        throw new Error('Foreground GPS permission is required.');
      }

      const clampedHours = Math.max(1, Math.min(24, params.durationHours));
      const created = await startLocationShareApi({
        selectedRecipientIds: selectedContacts.map((c) => c.id),
        durationHours: clampedHours,
        consentConfirmed: true,
        initialPoint: { lat: currentLocation.lat, lng: currentLocation.lng },
        destinationName: activeRoute?.targetCenter.name ?? null,
      });

      setShareSession(created);
      stopGpsWatch();
      try {
        const sub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            timeInterval: 15_000,
            distanceInterval: 20,
          },
          (loc) => {
            const pt: GeoPoint = {
              lat: Number(loc.coords.latitude.toFixed(6)),
              lng: Number(loc.coords.longitude.toFixed(6)),
            };
            const ts = new Date().toISOString();
            setCurrentLocation({
              ...pt,
              accuracyMeters:
                loc.coords.accuracy !== null ? Math.round(loc.coords.accuracy) : null,
              source: 'gps',
              label: 'Device GPS Fix (Live)',
              updatedAt: ts,
            });
            setShareSession((prev) =>
              prev && prev.active && !prev.revokedAt
                ? { ...prev, lastSharedPoint: pt, lastSharedAt: ts }
                : prev
            );
            pushLiveLocationPointApi(
              created.id,
              pt,
              activeRoute?.targetCenter.name ?? null
            ).catch(() => {});
          }
        );
        gpsWatchSubRef.current = sub;
        setIsLiveGpsWatchActive(true);
      } catch {
        setIsLiveGpsWatchActive(false);
      }

      const now = new Date().toISOString();
      setContactLogs((prev) =>
        [
          ...selectedContacts.map((ct) => ({
            id: `log_${Date.now()}_${ct.id}`,
            contactId: ct.id,
            contactName: ct.name,
            phone: ct.phone,
            channel: 'in_app_share' as const,
            outcome: 'confirmed_backend' as const,
            summary: `Live GPS share authorized until ${new Date(
              created.expiresAt
            ).toLocaleTimeString()}.`,
            createdAt: now,
          })),
          ...prev,
        ].slice(0, 40)
      );
      showToast('Live GPS Sharing Active', `Expires at ${new Date(created.expiresAt).toLocaleTimeString()}.`, 'info');
    },
    [
      authSession.mode,
      isEffectivelyOffline,
      dataSourceMode,
      contacts,
      currentLocation,
      activeRoute,
      stopGpsWatch,
      showToast,
    ]
  );

  const composeSmsLocationUpdate = useCallback(
    async (params: {
      recipientIds: string[];
      statusLabel: string;
      includeCoordinates: boolean;
      note?: string;
    }) => {
      const recipients = contacts.filter((c) => params.recipientIds.includes(c.id));
      if (recipients.length === 0) {
        showToast('Select Contacts', 'Choose at least one contact first.', 'warning');
        return;
      }
      const smsText = buildConsentShareSmsText({
        senderName: profile.fullName || 'e-Likas User',
        statusLabel: params.statusLabel,
        location: params.includeCoordinates && currentLocation ? currentLocation : null,
        destinationName: activeRoute?.targetCenter.name ?? null,
        note: params.note,
      });

      const res = await composeSmsToContacts(
        recipients.map((r) => r.phone),
        smsText
      );
      const now = new Date().toISOString();
      setContactLogs((prev) =>
        [
          ...recipients.map((ct) => ({
            id: `sms_${Date.now()}_${ct.id}`,
            contactId: ct.id,
            contactName: ct.name,
            phone: ct.phone,
            channel: 'sms_compose' as const,
            outcome: res.outcome,
            summary: `${res.summary} Draft: "${smsText}"`,
            createdAt: now,
          })),
          ...prev,
        ].slice(0, 40)
      );
      showToast(
        res.outcome === 'composer_opened'
          ? 'SMS Composer Opened'
          : res.outcome === 'cancelled'
          ? 'SMS Cancelled'
          : 'SMS Unavailable',
        res.summary,
        res.outcome === 'composer_opened' ? 'info' : 'warning'
      );
    },
    [contacts, profile.fullName, currentLocation, activeRoute, showToast]
  );

  const submitPersonalCheckIn = useCallback(
    async (params: {
      status: SafetyStatus;
      centerId: string | null;
      includeLocationConsent: boolean;
      note: string;
      notifyContactIds: string[];
      composeSmsForContacts: boolean;
    }): Promise<PersonalCheckIn> => {
      const now = new Date().toISOString();
      const center = centers.find((c) => c.id === params.centerId) ?? null;

      const attachedLocation: GeoPoint | null =
        params.includeLocationConsent && currentLocation
          ? { lat: currentLocation.lat, lng: currentLocation.lng }
          : null;

      const record: PersonalCheckIn = {
        id: `ci_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        ownerUid: authSession.uid,
        status: params.status,
        centerId: center?.id ?? null,
        centerName: center?.name ?? null,
        includeLocationConsent: params.includeLocationConsent,
        location: attachedLocation,
        note: params.note.trim(),
        notifiedContactIds: params.notifyContactIds,
        syncStatus:
          authSession.mode === 'authenticated' && isBackendApiConfigured
            ? 'pending_sync'
            : 'local_only',
        createdAt: now,
        updatedAt: now,
      };

      if (authSession.mode === 'authenticated' && isBackendApiConfigured) {
        const idemKey = `checkin_${record.id}`;
        if (isEffectivelyOffline) {
          queueOfflineWrite(
            'check_in_create',
            idemKey,
            record as unknown as Record<string, unknown>,
            `Check-in (${record.status.toUpperCase()})`
          );
          record.syncStatus = 'pending_sync';
        } else {
          try {
            const resp = await createCheckInApi(record, idemKey);
            record.syncStatus = 'synced';
            if (resp.pushSubmission.submittedTicketCount > 0) {
              setContactLogs((prev) => [
                {
                  id: `ci_notif_${Date.now()}`,
                  contactId: 'backend_check_in',
                  contactName: `${resp.pushSubmission.submittedTicketCount} push ticket(s)`,
                  phone: '',
                  channel: 'in_app_share',
                  outcome: 'confirmed_backend',
                  summary: `Submitted ${resp.pushSubmission.submittedTicketCount} Expo push ticket(s) (device delivery pending receipt).`,
                  createdAt: now,
                },
                ...prev,
              ]);
            }
          } catch {
            queueOfflineWrite(
              'check_in_create',
              idemKey,
              record as unknown as Record<string, unknown>,
              `Check-in (${record.status.toUpperCase()})`
            );
            record.syncStatus = 'pending_sync';
          }
        }
      }

      setCheckIns((prev) => [record, ...prev]);

      if (params.composeSmsForContacts && params.notifyContactIds.length > 0) {
        await composeSmsLocationUpdate({
          recipientIds: params.notifyContactIds,
          statusLabel:
            params.status === 'safe'
              ? `MARKED AS SAFE${center ? ` at ${center.name}` : ''}`
              : params.status.replace('_', ' ').toUpperCase(),
          includeCoordinates: params.includeLocationConsent,
          note: params.note,
        });
      }

      showToast(
        params.status === 'safe' ? 'Marked as Safe' : 'Status Recorded',
        'Saved to personal history. Hazard monitoring remains active.',
        'info'
      );
      return record;
    },
    [
      centers,
      currentLocation,
      authSession.uid,
      authSession.mode,
      isEffectivelyOffline,
      queueOfflineWrite,
      composeSmsLocationUpdate,
      showToast,
    ]
  );

  const updatePersonalCheckIn = useCallback(
    async (
      checkInId: string,
      updates: {
        status?: SafetyStatus;
        note?: string;
        includeLocationConsent?: boolean;
      }
    ) => {
      const now = new Date().toISOString();
      let updatedRecord: PersonalCheckIn | null = null;

      setCheckIns((prev) =>
        prev.map((item) => {
          if (item.id !== checkInId) return item;
          const nextConsent =
            updates.includeLocationConsent ?? item.includeLocationConsent;
          updatedRecord = {
            ...item,
            status: updates.status ?? item.status,
            note: updates.note !== undefined ? updates.note.trim() : item.note,
            includeLocationConsent: nextConsent,
            location: nextConsent ? item.location : null,
            syncStatus:
              authSession.mode === 'authenticated' && isBackendApiConfigured
                ? isEffectivelyOffline
                  ? 'pending_sync'
                  : item.syncStatus
                : 'local_only',
            updatedAt: now,
          };
          return updatedRecord;
        })
      );

      if (
        updatedRecord &&
        authSession.mode === 'authenticated' &&
        isBackendApiConfigured
      ) {
        const rec: PersonalCheckIn = updatedRecord;
        if (isEffectivelyOffline) {
          queueOfflineWrite(
            'check_in_update',
            `checkin_upd_${rec.id}`,
            rec as unknown as Record<string, unknown>,
            `Update check-in (${rec.status.toUpperCase()})`
          );
        } else {
          await updateCheckInApi(rec.id, {
            status: rec.status,
            note: rec.note,
            includeLocationConsent: rec.includeLocationConsent,
          })
            .then(() => {
              setCheckIns((prev) =>
                prev.map((c) =>
                  c.id === rec.id ? { ...c, syncStatus: 'synced' } : c
                )
              );
            })
            .catch(() => {
              queueOfflineWrite(
                'check_in_update',
                `checkin_upd_${rec.id}`,
                rec as unknown as Record<string, unknown>,
                `Update check-in (${rec.status.toUpperCase()})`
              );
            });
        }
      }
      showToast('Check-In Updated', 'Personal history updated.', 'info');
    },
    [authSession.mode, isEffectivelyOffline, queueOfflineWrite, showToast]
  );

  const value: ELikasContextValue = {
    isHydrated,
    hydratedUid,
    hasCompletedOnboarding,
    authSession,
    firebaseConfigured: isFirebaseConfigured,
    backendConfigured: isBackendApiConfigured,
    storageSecurityNotice:
      Platform.OS === 'web'
        ? WEB_SENSITIVE_STORAGE_NOTICE
        : 'Sensitive civilian records are protected using Expo SecureStore (Keychain/Keystore) and never downgraded to plaintext.',
    storageError,
    dataSourceMode,
    deviceOnline,
    manualOfflineMode,
    isEffectivelyOffline,
    liveFeedReachable,
    lastLiveDataFetchedAt,
    lastLiveDataError,
    cacheSavedAt,
    offlineWriteQueue,
    isLoadingLiveData,
    notificationPermission,
    pushTokenRegistered,
    activeToast,
    dismissToast,
    gpsPermission,
    currentLocation,
    isLiveGpsWatchActive,
    profile,
    contacts,
    incomingInvitations,
    shareSession,
    sharedWithMe,
    contactLogs,
    checkIns,
    notificationPrefs,
    hotlines: VERIFIED_CAMARINES_NORTE_HOTLINES,
    roadNodes,
    roadSegments,
    hazards,
    centers,
    alerts,
    activeDisasterType,
    preferredCenterId,
    routeOutcome,
    activeRoute,
    routeChangeAssessment,
    aiInterpretation,
    isLoadingAi,
    mapLayers,
    continueAsGuest,
    signInWithEmail,
    registerCivilian,
    sendVerificationEmail,
    refreshEmailVerification,
    signOutUser,
    markOnboardingDone,
    setDataSourceMode,
    refreshLiveDisasterData,
    toggleManualOfflineMode,
    downloadOfflineCacheNow,
    flushOfflineWriteQueue,
    clearCurrentUserCache,
    requestDeviceGps,
    setManualReferenceLocation,
    clearLocationFix,
    setActiveDisasterType,
    setPreferredCenterId,
    toggleMapLayer,
    refreshAiInterpretation,
    acknowledgeRouteChange,
    simulateDemoRouteHazard,
    updateCivilianProfile,
    updateNotificationPrefs,
    requestNotificationPermissions,
    markAlertRead,
    addEmergencyContact,
    removeEmergencyContact,
    respondToIncomingInvitation,
    refreshSharedWithMe,
    startConsentLocationShare,
    stopAndRevokeLocationShare,
    composeSmsLocationUpdate,
    submitPersonalCheckIn,
    updatePersonalCheckIn,
  };

  return <ELikasContext.Provider value={value}>{children}</ELikasContext.Provider>;
};

export function useELikas(): ELikasContextValue {
  const ctx = useContext(ELikasContext);
  if (!ctx) throw new Error('useELikas must be used within ELikasProvider');
  return ctx;
}
