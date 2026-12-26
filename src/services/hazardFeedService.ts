import { AgencyFeedItem } from '../types/models';

const DYNAMIC_FEED_SCENARIOS: Omit<AgencyFeedItem, 'id' | 'receivedAt' | 'status'>[] = [
  {
    source: 'PAGASA',
    advisoryRef: 'PAGASA-HI-CN-2026-22',
    title: 'Extreme Heat Index (45°C Danger) — Daet & Basud Corridor',
    summary:
      'PAGASA Daet Synoptic Station forecasts dangerous heat index (45°C) from 11:00 AM–3:00 PM. Elderly & chronic illness residents advised to move to cooled centers.',
    disasterType: 'heat',
    severity: 'high',
    center: { lat: 14.111, lng: 122.956 },
    radiusMeters: 900,
    municipality: 'Daet',
    affectedBarangays: ['Poblacion (Brgy. I–VIII)', 'Magang', 'Alawihao'],
    exceedsAutoThreshold: false,
    metricLabel: 'Heat Index 45°C • Danger Level',
  },
  {
    source: 'PHIVOLCS',
    advisoryRef: 'PHIVOLCS-EQ-2026-419',
    title: 'M 5.9 Earthquake — Philippine Fault Bicol Segment (Near Labo/Daet)',
    summary:
      'Strong ground shaking (Intensity V in Daet, Talisay, Vinzons). Auto-threshold crossed! Avoid bridges & move to open structurally safe zones such as Provincial Capitol Grounds.',
    disasterType: 'earthquake',
    severity: 'critical',
    center: { lat: 14.121, lng: 122.948 },
    radiusMeters: 1800,
    municipality: 'Daet',
    affectedBarangays: ['Pamorangon', 'Lag-on', 'Camambugan', 'Poblacion (Brgy. I–VIII)'],
    exceedsAutoThreshold: true,
    metricLabel: 'Magnitude 5.9 • Intensity V',
  },
  {
    source: 'NDRRMC',
    advisoryRef: 'NDRRMC-FLASH-CN-11',
    title: 'Daet–Vinzons Tributary Spill Alert — Flash Flood Warning',
    summary:
      'Continuous monsoon rains causing rapid rise in Talisay & Vinzons coastal drainages. Recommend pre-emptive evacuation to Talisay Civic Center.',
    disasterType: 'flood',
    severity: 'critical',
    center: { lat: 14.154, lng: 122.917 },
    radiusMeters: 1500,
    municipality: 'Vinzons',
    affectedBarangays: ['Poblacion', 'Calangcawan Norte', 'San Isidro'],
    exceedsAutoThreshold: true,
    metricLabel: 'River Gauge +1.8m • Critical Spill',
  },
];

let pullCursor = 0;

/**
 * Simulates pulling fresh telemetry from PAGASA, PHIVOLCS, and NDRRMC API endpoints.
 * In production, replace with Cloud Function proxy endpoints calling live agency feeds.
 */
export function pullNextAgencyFeedItem(): AgencyFeedItem {
  const template = DYNAMIC_FEED_SCENARIOS[pullCursor % DYNAMIC_FEED_SCENARIOS.length];
  pullCursor += 1;
  return {
    ...template,
    id: `feed_live_${Date.now()}_${pullCursor}`,
    receivedAt: new Date().toISOString(),
    status: 'pending_review',
  };
}
