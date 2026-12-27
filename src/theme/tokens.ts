import type {
  AccessibilityNeed,
  AccessibilityPreferences,
  AlertSeverity,
  DisasterType,
  EvacuationCenter,
  HazardSeverity,
  RoadStatus,
  SafetyStatus,
  ShelterOperationalStatus,
} from '../types/models';

export const COLORS = {
  navy950: '#071426',
  navy900: '#0B1F3A',
  navy800: '#12315B',
  navy700: '#1D467C',
  navy100: '#E2EBF6',

  bg: '#F2F6FA',
  surface: '#FFFFFF',
  surfaceMuted: '#F8FAFC',
  border: '#DCE4EE',
  borderStrong: '#B8C7D9',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  white: '#FFFFFF',

  safe: '#059669',
  safeBright: '#10B981',
  safeBg: '#ECFDF5',
  safeBorder: '#A7F3D0',

  warning: '#D97706',
  warningBright: '#F59E0B',
  warningBg: '#FFFBEB',
  warningBorder: '#FDE68A',

  danger: '#DC2626',
  dangerBright: '#EF4444',
  dangerBg: '#FEF2F2',
  dangerBorder: '#FECACA',

  info: '#0284C7',
  infoBright: '#0EA5E9',
  infoBg: '#F0F9FF',
  infoBorder: '#BAE6FD',

  violet: '#7C3AED',
  violetBg: '#F5F3FF',
  violetBorder: '#DDD6FE',

  demoBg: '#312E81',
  demoAccent: '#C4B5FD',

  offlineBg: '#27272A',
  offlineAccent: '#FBBF24',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const OFFICIAL_SAFETY_DISCLAIMER =
  'Safety Disclaimer: e-Likas supplements — and does not replace — official PAGASA, PHIVOLCS, NDRRMC, and local government emergency advisories and evacuation instructions.';

export function scaledFont(
  base: number,
  prefs?: AccessibilityPreferences | boolean
): number {
  const large = typeof prefs === 'boolean' ? prefs : Boolean(prefs?.largeText);
  return large ? Math.round(base * 1.22) : base;
}

export function touchMinHeight(prefs?: AccessibilityPreferences): number {
  return prefs?.largeTouchTargets ? 56 : 44;
}

export function formatCapacityDisplay(center: Pick<EvacuationCenter, 'capacity' | 'currentOccupancy' | 'operationalStatus'>): string {
  if (center.capacity === null || center.currentOccupancy === null) {
    return 'Capacity information unavailable';
  }
  const remaining = Math.max(0, center.capacity - center.currentOccupancy);
  if (remaining === 0 || center.operationalStatus === 'full') {
    return `Full — 0 of ${center.capacity} spaces available`;
  }
  return `${remaining} available (${center.currentOccupancy}/${center.capacity} occupied)`;
}

export const DISASTER_META: Record<
  DisasterType,
  { label: string; color: string; bg: string; guidance: string }
> = {
  flood: {
    label: 'Flood',
    color: '#0369A1',
    bg: '#E0F2FE',
    guidance: 'Prioritizing higher elevation inland shelters and avoiding low river crossings.',
  },
  typhoon: {
    label: 'Typhoon',
    color: '#1D4ED8',
    bg: '#DBEAFE',
    guidance: 'Prioritizing reinforced indoor shelters inland from coastal surge belts.',
  },
  storm_surge: {
    label: 'Storm Surge',
    color: '#0E7490',
    bg: '#CFFAFE',
    guidance: 'Moving inland and uphill away from coastal shorelines.',
  },
  earthquake: {
    label: 'Earthquake',
    color: '#B45309',
    bg: '#FEF3C7',
    guidance: 'Prioritizing open assembly areas away from bridges and dense masonry corridors.',
  },
  fire: {
    label: 'Fire',
    color: '#DC2626',
    bg: '#FEE2E2',
    guidance: 'Routing around flagged fire-risk blocks toward clear open/verified centers.',
  },
  heat: {
    label: 'Extreme Heat',
    color: '#EA580C',
    bg: '#FFEDD5',
    guidance: 'Prioritizing shaded/cooled centers with clean water and backup power.',
  },
  volcanic: {
    label: 'Volcanic / Ash',
    color: '#6D28D9',
    bg: '#EDE9FE',
    guidance: 'Routing away from volcanic hazard zones toward enclosed shelters.',
  },
  landslide: {
    label: 'Landslide',
    color: '#78350F',
    bg: '#FEF3C7',
    guidance: 'Avoiding steep slopes toward stable municipal evacuation centers.',
  },
};

export const SEVERITY_META: Record<
  HazardSeverity | AlertSeverity,
  { label: string; color: string; bg: string; border: string }
> = {
  info: { label: 'Advisory', color: COLORS.info, bg: COLORS.infoBg, border: COLORS.infoBorder },
  advisory: { label: 'Advisory', color: COLORS.info, bg: COLORS.infoBg, border: COLORS.infoBorder },
  moderate: { label: 'Moderate', color: COLORS.warning, bg: COLORS.warningBg, border: COLORS.warningBorder },
  warning: { label: 'Warning', color: COLORS.warning, bg: COLORS.warningBg, border: COLORS.warningBorder },
  high: { label: 'High Risk', color: '#EA580C', bg: '#FFF7ED', border: '#FED7AA' },
  critical: { label: 'CRITICAL', color: COLORS.danger, bg: COLORS.dangerBg, border: COLORS.dangerBorder },
};

export const SHELTER_STATUS_META: Record<
  ShelterOperationalStatus,
  { label: string; color: string; bg: string }
> = {
  open: { label: 'OPEN', color: COLORS.safe, bg: COLORS.safeBg },
  full: { label: 'FULL', color: COLORS.warning, bg: COLORS.warningBg },
  closed: { label: 'CLOSED', color: COLORS.danger, bg: COLORS.dangerBg },
  damaged: { label: 'DAMAGED', color: '#991B1B', bg: '#FEE2E2' },
  unconfirmed: { label: 'STATUS UNCONFIRMED', color: COLORS.textSecondary, bg: COLORS.surfaceMuted },
};

export const ROAD_STATUS_META: Record<
  RoadStatus,
  { label: string; color: string; bg: string; passable: boolean }
> = {
  passable: { label: 'Passable', color: COLORS.safe, bg: COLORS.safeBg, passable: true },
  congested: { label: 'Congested', color: COLORS.warning, bg: COLORS.warningBg, passable: true },
  unconfirmed: { label: 'Condition Unconfirmed', color: COLORS.textSecondary, bg: COLORS.surfaceMuted, passable: true },
  flooded: { label: 'Flooded (Verified Blocked)', color: COLORS.danger, bg: COLORS.dangerBg, passable: false },
  collapsed: { label: 'Collapsed (Verified Blocked)', color: '#991B1B', bg: '#FEE2E2', passable: false },
  debris_blocked: { label: 'Debris Blocked (Verified)', color: '#B91C1C', bg: '#FEF2F2', passable: false },
};

export const SAFETY_STATUS_META: Record<
  SafetyStatus,
  { label: string; color: string; bg: string }
> = {
  safe: { label: 'MARKED SAFE', color: COLORS.safe, bg: COLORS.safeBg },
  evacuating: { label: 'EVACUATING', color: '#EA580C', bg: '#FFF7ED' },
  sheltering: { label: 'SHELTERING IN PLACE', color: COLORS.info, bg: COLORS.infoBg },
  need_help: { label: 'NEEDS ASSISTANCE', color: COLORS.danger, bg: COLORS.dangerBg },
};

export const ACCESSIBILITY_NEED_LABELS: Record<AccessibilityNeed, string> = {
  pwd_mobility: 'Person with Disability (Mobility / Wheelchair)',
  pwd_visual: 'Person with Disability (Visual)',
  pwd_hearing: 'Person with Disability (Hearing)',
  elderly: 'Elderly / Senior Citizen (60+)',
  pregnant: 'Pregnant Individual',
  chronic_illness: 'Chronic Illness / Medical Condition',
  mobility_assistance: 'Requires Mobility Assistance',
  other: 'Other Accessibility Requirement',
};
