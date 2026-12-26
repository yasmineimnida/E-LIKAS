import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  BroadcastAlert,
  CalculatedRoute,
  CheckInRecord,
  CivilianProfile,
  EvacuationCenter,
  HazardZone,
  OfflineSyncItem,
  RoadSegment,
  SmsDispatchLog,
} from '../types/models';

const CACHE_KEY = 'elikas_offline_bundle_v1';

export interface OfflineBundle {
  profile: CivilianProfile;
  hazards: HazardZone[];
  centers: EvacuationCenter[];
  roads: RoadSegment[];
  alerts: BroadcastAlert[];
  checkIns: CheckInRecord[];
  lastRoute: CalculatedRoute | null;
  smsLogs: SmsDispatchLog[];
  syncQueue: OfflineSyncItem[];
  cachedAt: string;
}

export async function saveOfflineBundle(bundle: OfflineBundle): Promise<void> {
  try {
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(bundle));
  } catch (err) {
    console.warn('[e-Likas OfflineCache] Save failed:', err);
  }
}

export async function loadOfflineBundle(): Promise<OfflineBundle | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as OfflineBundle;
  } catch (err) {
    console.warn('[e-Likas OfflineCache] Load failed:', err);
    return null;
  }
}

export async function clearOfflineBundle(): Promise<void> {
  try {
    await AsyncStorage.removeItem(CACHE_KEY);
  } catch (err) {
    console.warn('[e-Likas OfflineCache] Clear failed:', err);
  }
}
