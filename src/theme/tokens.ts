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
  // Deep ink & navy typography
  navy950: '#0A1322',
  navy900: '#0F1B2D',
  navy800: '#1D2E46',
  navy700: '#2E4360',
  navy100: '#EAF0F6',

  // Rich coastal teal primary
  primary: '#0F766E',
  primaryDark: '#115E59',
  primaryLight: '#0D9488',
  primarySoft: '#EDF8F6',
  primaryBorder: '#BFE4DF',

  // Pale cool neutral canvas & restrained white surfaces
  bg: '#F4F7FA',
  surface: '#FFFFFF',
  surfaceMuted: '#F6F9FC',
  border: '#E4ECF2',
  borderStrong: '#CFD9E3',

  textPrimary: '#0F1B2D',
  textSecondary: '#4A5A70',
  textMuted: '#586B80',
  white: '#FFFFFF',

  // Semantic accents (calm, accessible contrast)
  safe: '#0F766E',
  safeBright: '#14B8A6',
  safeBg: '#EDF8F6',
  safeBorder: '#BFE4DF',

  warning: '#B45309',
  warningBright: '#D97706',
  warningBg: '#FEF7EC',
  warningBorder: '#F7DFBA',

  danger: '#C81E1E',
  dangerBright: '#DC2626',
  dangerBg: '#FEF2F2',
  dangerBorder: '#FAD1D1',

  info: '#0369A1',
  infoBright: '#0284C7',
  infoBg: '#F0F7FC',
  infoBorder: '#C7E2F5',

  violet: '#5B4BDB',
  violetBg: '#F3F1FE',
  violetBorder: '#DDD6FE',

  demoBg: '#0F2E36',
  demoText: '#E6FAF7',
  demoAccent: '#5EEAD4',

  offlineBg: '#1E293B',
  offlineAccent: '#FCD34D',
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
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  pill: 999,
} as const;

export const OFFICIAL_SAFETY_DISCLAIMER =
  'e-Likas supplements official PAGASA, PHIVOLCS, NDRRMC, and local evacuation advisories.';

export function scaledFont(
  base: number,
  prefs?: AccessibilityPreferences | boolean
): number {
  const large = typeof prefs === 'boolean' ? prefs : Boolean(prefs?.largeText);
  return large ? Math.round(base * 1.22) : base;
}

export function touchMinHeight(prefs?: AccessibilityPreferences): number {
  return prefs?.largeTouchTargets ? 56 : 48;
}

export function formatCapacityDisplay(
  center: Pick<EvacuationCenter, 'capacity' | 'currentOccupancy' | 'operationalStatus'>
): string {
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
    bg: '#E8F4FC',
    guidance: 'Prioritizing higher inland shelters and avoiding low river crossings.',
  },
  typhoon: {
    label: 'Typhoon',
    color: '#1D4ED8',
    bg: '#EBF2FE',
    guidance: 'Prioritizing reinforced indoor shelters inland from coastal surge belts.',
  },
  storm_surge: {
    label: 'Storm surge',
    color: '#0F766E',
    bg: '#E6F7F5',
    guidance: 'Moving inland and uphill away from coastal shorelines.',
  },
  earthquake: {
    label: 'Earthquake',
    color: '#B45309',
    bg: '#FEF5E7',
    guidance: 'Prioritizing open assembly areas away from bridges and dense masonry corridors.',
  },
  fire: {
    label: 'Fire',
    color: '#C81E1E',
    bg: '#FEECEC',
    guidance: 'Routing around flagged fire-risk blocks toward clear verified centers.',
  },
  heat: {
    label: 'Extreme heat',
    color: '#C2410C',
    bg: '#FFF2E8',
    guidance: 'Prioritizing shaded centers with clean water and backup power.',
  },
  volcanic: {
    label: 'Volcanic ash',
    color: '#5B4BDB',
    bg: '#F3F1FE',
    guidance: 'Routing away from volcanic hazard zones toward enclosed shelters.',
  },
  landslide: {
    label: 'Landslide',
    color: '#854D0E',
    bg: '#FEF6E4',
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
  high: { label: 'High risk', color: '#C2410C', bg: '#FFF4ED', border: '#FBD4B8' },
  critical: { label: 'Critical', color: COLORS.danger, bg: COLORS.dangerBg, border: COLORS.dangerBorder },
};

export const SHELTER_STATUS_META: Record<
  ShelterOperationalStatus,
  { label: string; color: string; bg: string }
> = {
  open: { label: 'Open', color: COLORS.safe, bg: COLORS.safeBg },
  full: { label: 'Full', color: COLORS.warning, bg: COLORS.warningBg },
  closed: { label: 'Closed', color: COLORS.danger, bg: COLORS.dangerBg },
  damaged: { label: 'Damaged', color: '#991B1B', bg: '#FEE2E2' },
  unconfirmed: { label: 'Status unconfirmed', color: COLORS.textSecondary, bg: COLORS.surfaceMuted },
};

export const ROAD_STATUS_META: Record<
  RoadStatus,
  { label: string; color: string; bg: string; passable: boolean }
> = {
  passable: { label: 'Passable', color: COLORS.safe, bg: COLORS.safeBg, passable: true },
  congested: { label: 'Congested', color: COLORS.warning, bg: COLORS.warningBg, passable: true },
  unconfirmed: { label: 'Condition unconfirmed', color: COLORS.textSecondary, bg: COLORS.surfaceMuted, passable: true },
  flooded: { label: 'Flooded', color: COLORS.danger, bg: COLORS.dangerBg, passable: false },
  collapsed: { label: 'Collapsed', color: '#991B1B', bg: '#FEE2E2', passable: false },
  debris_blocked: { label: 'Debris blocked', color: '#B91C1C', bg: '#FEF2F2', passable: false },
};

export const SAFETY_STATUS_META: Record<
  SafetyStatus,
  { label: string; color: string; bg: string }
> = {
  safe: { label: 'Safe', color: COLORS.safe, bg: COLORS.safeBg },
  evacuating: { label: 'Evacuating', color: '#C2410C', bg: '#FFF4ED' },
  sheltering: { label: 'Sheltering in place', color: COLORS.info, bg: COLORS.infoBg },
  need_help: { label: 'Needs assistance', color: COLORS.danger, bg: COLORS.dangerBg },
};

export const ACCESSIBILITY_NEED_LABELS: Record<AccessibilityNeed, string> = {
  pwd_mobility: 'Mobility or wheelchair access',
  pwd_visual: 'Visual assistance',
  pwd_hearing: 'Hearing assistance',
  elderly: 'Senior citizen (60+)',
  pregnant: 'Pregnant individual',
  chronic_illness: 'Chronic illness or medical need',
  mobility_assistance: 'Evacuation mobility assistance',
  other: 'Other accessibility need',
};
