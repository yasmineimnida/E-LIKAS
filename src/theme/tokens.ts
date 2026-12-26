import {
  AlertSeverity,
  DisasterType,
  EvacuationStatus,
  HazardSeverity,
  RoadStatus,
  ShelterStatus,
  VulnerabilityFlag,
} from '../types/models';

export const COLORS = {
  // Primary Command Navy
  navy950: '#071426',
  navy900: '#0B1F3A',
  navy800: '#12315B',
  navy700: '#1D467C',
  navy100: '#E2EBF6',

  // Surfaces & Neutrals
  bg: '#F2F6FA',
  surface: '#FFFFFF',
  surfaceMuted: '#F8FAFC',
  border: '#DCE4EE',
  borderStrong: '#B8C7D9',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  white: '#FFFFFF',

  // Emergency Semantic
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

export function fontSize(base: number, accessibilityMode: boolean): number {
  return accessibilityMode ? Math.round(base * 1.2) : base;
}

export const DISASTER_META: Record<
  DisasterType,
  { label: string; color: string; bg: string; icon: string; guidance: string }
> = {
  flood: {
    label: 'Flood',
    color: '#0369A1',
    bg: '#E0F2FE',
    icon: 'water',
    guidance: 'Prioritizing elevated inland shelters (>15m) & avoiding Daet River bridges',
  },
  typhoon: {
    label: 'Typhoon',
    color: '#1D4ED8',
    bg: '#DBEAFE',
    icon: 'thunderstorm',
    guidance: 'Prioritizing reinforced covered facilities away from coastal wind & flood plains',
  },
  storm_surge: {
    label: 'Storm Surge',
    color: '#0E7490',
    bg: '#CFFAFE',
    icon: 'waves',
    guidance: 'Moving immediately inland away from Bagasbas & Mercedes shoreline',
  },
  earthquake: {
    label: 'Earthquake',
    color: '#B45309',
    bg: '#FEF3C7',
    icon: 'pulse',
    guidance: 'Prioritizing open structural-safe grounds away from bridges & dense buildings',
  },
  fire: {
    label: 'Fire',
    color: '#DC2626',
    bg: '#FEE2E2',
    icon: 'flame',
    guidance: 'Routing upwind around active commercial fire hazard blocks',
  },
  heat: {
    label: 'Extreme Heat',
    color: '#EA580C',
    bg: '#FFEDD5',
    icon: 'sunny',
    guidance: 'Routing to air-cooled / backup-powered shelters with clean hydration stations',
  },
  volcanic: {
    label: 'Volcanic / Ash',
    color: '#6D28D9',
    bg: '#EDE9FE',
    icon: 'warning',
    guidance: 'Routing away from Mt. Labo hazard radius toward enclosed shelters',
  },
  landslide: {
    label: 'Landslide',
    color: '#78350F',
    bg: '#FEF3C7',
    icon: 'trending-down',
    guidance: 'Avoiding steep upland slopes toward stable municipal hubs',
  },
};

export const SEVERITY_META: Record<
  HazardSeverity | AlertSeverity,
  { label: string; color: string; bg: string; border: string }
> = {
  info: {
    label: 'Advisory',
    color: COLORS.info,
    bg: COLORS.infoBg,
    border: COLORS.infoBorder,
  },
  advisory: {
    label: 'Advisory',
    color: COLORS.info,
    bg: COLORS.infoBg,
    border: COLORS.infoBorder,
  },
  moderate: {
    label: 'Moderate',
    color: COLORS.warning,
    bg: COLORS.warningBg,
    border: COLORS.warningBorder,
  },
  warning: {
    label: 'Warning',
    color: COLORS.warning,
    bg: COLORS.warningBg,
    border: COLORS.warningBorder,
  },
  high: {
    label: 'High Risk',
    color: '#EA580C',
    bg: '#FFF7ED',
    border: '#FED7AA',
  },
  critical: {
    label: 'CRITICAL',
    color: COLORS.danger,
    bg: COLORS.dangerBg,
    border: COLORS.dangerBorder,
  },
};

export const SHELTER_STATUS_META: Record<
  ShelterStatus,
  { label: string; color: string; bg: string }
> = {
  open: { label: 'OPEN', color: COLORS.safe, bg: COLORS.safeBg },
  full: { label: 'FULL', color: COLORS.warning, bg: COLORS.warningBg },
  closed: { label: 'CLOSED', color: COLORS.danger, bg: COLORS.dangerBg },
  damaged: { label: 'DAMAGED', color: '#991B1B', bg: '#FEE2E2' },
};

export const ROAD_STATUS_META: Record<
  RoadStatus,
  { label: string; color: string; bg: string; passable: boolean }
> = {
  passable: { label: 'Passable', color: COLORS.safe, bg: COLORS.safeBg, passable: true },
  congested: { label: 'Congested', color: COLORS.warning, bg: COLORS.warningBg, passable: true },
  flooded: { label: 'Flooded (Impassable)', color: COLORS.danger, bg: COLORS.dangerBg, passable: false },
  collapsed: { label: 'Collapsed', color: '#991B1B', bg: '#FEE2E2', passable: false },
  debris_blocked: { label: 'Debris Blocked', color: '#B91C1C', bg: '#FEF2F2', passable: false },
};

export const EVAC_STATUS_META: Record<
  EvacuationStatus,
  { label: string; color: string; bg: string }
> = {
  normal: { label: 'Monitoring', color: COLORS.info, bg: COLORS.infoBg },
  preparing: { label: 'Preparing', color: COLORS.warning, bg: COLORS.warningBg },
  evacuating: { label: 'Evacuating', color: '#EA580C', bg: '#FFF7ED' },
  self_reported_safe: { label: 'Self-Reported Safe', color: COLORS.safe, bg: COLORS.safeBg },
  admin_confirmed_safe: { label: 'Admin Confirmed Safe', color: '#047857', bg: '#D1FAE5' },
  needs_assistance: { label: 'NEEDS ASSISTANCE / SOS', color: COLORS.danger, bg: COLORS.dangerBg },
};

export const VULNERABILITY_LABELS: Record<VulnerabilityFlag, string> = {
  pwd_mobility: 'PWD (Mobility / Wheelchair)',
  pwd_visual: 'PWD (Visual Impairment)',
  pwd_hearing: 'PWD (Hearing Impairment)',
  pregnant: 'Pregnant',
  elderly: 'Senior Citizen / Elderly (60+)',
  chronic_illness: 'Chronic Illness / Medical Need',
  infant_care: 'Infant / Young Children',
  needs_transport: 'Needs Physical Rescue Transport',
};
