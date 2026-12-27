import type { SafetyAlertPushCandidate } from './pushService.js';

export type AgencyFeedStatusValue = 'verified_live' | 'unreachable' | 'disabled';

export interface ParsedCapDisasterBatch {
  alerts: Record<string, unknown>[];
  hazards: Record<string, unknown>[];
  pushCandidates: SafetyAlertPushCandidate[];
  skippedExpiredCount: number;
  validFeedFormat: boolean;
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
}

function extractTagValue(xmlBlock: string, tagName: string): string | null {
  const re = new RegExp(
    `<(?:[a-zA-Z0-9_-]+:)?${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[a-zA-Z0-9_-]+:)?${tagName}>`,
    'i'
  );
  const match = xmlBlock.match(re);
  if (!match || !match[1]) return null;
  const decoded = decodeXmlEntities(match[1]);
  return decoded.length > 0 ? decoded : null;
}

function extractAllBlocks(xml: string, tagName: string): string[] {
  const re = new RegExp(
    `<(?:[a-zA-Z0-9_-]+:)?${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[a-zA-Z0-9_-]+:)?${tagName}>`,
    'gi'
  );
  const blocks: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(xml)) !== null) {
    blocks.push(match[0]);
  }
  return blocks;
}

function mapCapSeverity(
  capSeverity: string | null,
  capUrgency: string | null
): 'critical' | 'high' | 'moderate' | 'advisory' {
  const sev = (capSeverity || '').toLowerCase();
  const urg = (capUrgency || '').toLowerCase();
  if (sev === 'extreme' || (sev === 'severe' && urg === 'immediate')) return 'critical';
  if (sev === 'severe') return 'high';
  if (sev === 'moderate') return 'moderate';
  return 'advisory';
}

function classifyDisasterAndCategory(eventText: string): {
  disasterType: 'flood' | 'typhoon' | 'storm_surge' | 'earthquake' | 'fire' | 'heat';
  category:
    | 'typhoon_alert'
    | 'flood_warning'
    | 'earthquake_alert'
    | 'volcanic_advisory'
    | 'extreme_heat_warning'
    | 'evacuation_advisory'
    | 'official_evacuation_order'
    | 'all_clear_announcement';
} {
  const lower = eventText.toLowerCase();
  if (lower.includes('all clear') || lower.includes('all-clear') || lower.includes('cancel')) {
    return { disasterType: 'typhoon', category: 'all_clear_announcement' };
  }
  if (lower.includes('evacuation order')) {
    return { disasterType: 'flood', category: 'official_evacuation_order' };
  }
  if (lower.includes('storm surge') || lower.includes('tsunami') || lower.includes('coastal')) {
    return { disasterType: 'storm_surge', category: 'evacuation_advisory' };
  }
  if (lower.includes('flood') || lower.includes('rainfall') || lower.includes('river')) {
    return { disasterType: 'flood', category: 'flood_warning' };
  }
  if (lower.includes('earthquake') || lower.includes('seismic')) {
    return { disasterType: 'earthquake', category: 'earthquake_alert' };
  }
  if (lower.includes('volcan')) {
    return { disasterType: 'earthquake', category: 'volcanic_advisory' };
  }
  if (lower.includes('heat')) {
    return { disasterType: 'heat', category: 'extreme_heat_warning' };
  }
  if (lower.includes('fire')) {
    return { disasterType: 'fire', category: 'evacuation_advisory' };
  }
  return { disasterType: 'typhoon', category: 'typhoon_alert' };
}

function parseCapCircle(
  circleText: string | null
): { center: { lat: number; lng: number }; radiusKm: number } | null {
  if (!circleText) return null;
  const parts = circleText.trim().split(/\s+/);
  if (parts.length < 2) return null;
  const coords = parts[0].split(',');
  if (coords.length !== 2) return null;
  const lat = Number(coords[0]);
  const lng = Number(coords[1]);
  const radiusKm = Number(parts[1]);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    !Number.isFinite(radiusKm) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180 ||
    radiusKm <= 0 ||
    radiusKm > 2000
  ) {
    return null;
  }
  return { center: { lat, lng }, radiusKm };
}

function inferMunicipality(areaDesc: string): string {
  const known = [
    'Daet',
    'Mercedes',
    'Talisay',
    'Vinzons',
    'Basud',
    'Labo',
    'San Vicente',
    'San Lorenzo Ruiz',
    'Paracale',
    'Jose Panganiban',
    'Capalonga',
    'Santa Elena',
    'Camarines Norte',
  ];
  const lower = areaDesc.toLowerCase();
  for (const name of known) {
    if (lower.includes(name.toLowerCase())) return name;
  }
  return areaDesc.slice(0, 80) || 'Camarines Norte';
}

/**
 * Parses and validates CAP 1.2 XML alerts (standalone `<alert>` or Atom/RSS `<feed>` wrapping CAP alerts).
 * Rejects malformed XML and skips expired CAP entries without fabricating any alert or hazard data.
 */
export function parsePagasaCapXml(
  xmlText: string,
  feedUrl: string,
  fetchedAtIso: string,
  nowMs: number
): ParsedCapDisasterBatch {
  const trimmed = xmlText.trim();
  const isXml =
    trimmed.startsWith('<') &&
    (trimmed.includes('<alert') ||
      trimmed.includes(':alert') ||
      trimmed.includes('<feed') ||
      trimmed.includes('<rss'));

  if (!isXml) {
    return {
      alerts: [],
      hazards: [],
      pushCandidates: [],
      skippedExpiredCount: 0,
      validFeedFormat: false,
    };
  }

  const alertBlocks = extractAllBlocks(trimmed, 'alert');
  // Valid Atom/RSS CAP index feed with zero active alerts is still a valid empty response
  const isEmptyAtomFeed =
    alertBlocks.length === 0 && (trimmed.includes('<feed') || trimmed.includes('<rss'));
  if (alertBlocks.length === 0 && !isEmptyAtomFeed) {
    return {
      alerts: [],
      hazards: [],
      pushCandidates: [],
      skippedExpiredCount: 0,
      validFeedFormat: false,
    };
  }

  const alerts: Record<string, unknown>[] = [];
  const hazards: Record<string, unknown>[] = [];
  const pushCandidates: SafetyAlertPushCandidate[] = [];
  let skippedExpiredCount = 0;

  for (const block of alertBlocks) {
    const status = (extractTagValue(block, 'status') || 'Actual').toLowerCase();
    // Ignore CAP Exercise / Test / System / Draft messages so test drills never pollute live alerts
    if (status !== 'actual') continue;

    const identifier = extractTagValue(block, 'identifier');
    const sent = extractTagValue(block, 'sent');
    const infoBlock = extractAllBlocks(block, 'info')[0] ?? block;
    const event = extractTagValue(infoBlock, 'event');
    const headline = extractTagValue(infoBlock, 'headline') || event;
    const description = extractTagValue(infoBlock, 'description') || headline;
    const instruction =
      extractTagValue(infoBlock, 'instruction') ||
      'Monitor official PAGASA advisories and prepare to evacuate if instructed by local authorities.';
    const capSeverity = extractTagValue(infoBlock, 'severity');
    const capUrgency = extractTagValue(infoBlock, 'urgency');
    const expiresRaw = extractTagValue(infoBlock, 'expires');
    const webUrl = extractTagValue(infoBlock, 'web') || feedUrl;
    const senderName =
      extractTagValue(infoBlock, 'senderName') || 'PAGASA (Official CAP Feed)';
    const areaDesc =
      extractTagValue(infoBlock, 'areaDesc') || 'Camarines Norte';
    const circle = parseCapCircle(extractTagValue(infoBlock, 'circle'));

    if (!identifier || !headline || !description || !sent) continue;
    const issuedMs = Date.parse(sent);
    if (!Number.isFinite(issuedMs)) continue;

    let expiresIso: string | null = null;
    if (expiresRaw) {
      const expMs = Date.parse(expiresRaw);
      if (!Number.isFinite(expMs)) continue;
      if (expMs <= nowMs) {
        skippedExpiredCount += 1;
        continue;
      }
      expiresIso = new Date(expMs).toISOString();
    }

    const severity = mapCapSeverity(capSeverity, capUrgency);
    const { disasterType, category } = classifyDisasterAndCategory(
      `${event || ''} ${headline}`
    );
    const municipality = inferMunicipality(areaDesc);
    const idSafe = `cap_${identifier.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64)}`;
    const issuedIso = new Date(issuedMs).toISOString();

    const provenance = {
      dataOrigin: 'official_api',
      sourceName: senderName,
      sourceUrl: webUrl,
      advisoryRef: identifier,
      issuedAt: issuedIso,
      fetchedAt: fetchedAtIso,
      expiresAt: expiresIso,
      verificationStatus: 'verified',
    };

    const alertRecord: Record<string, unknown> = {
      id: idSafe,
      sourceAlertId: identifier,
      title: headline,
      message: description,
      category,
      severity,
      disasterType,
      affectedArea: areaDesc,
      municipality,
      affectedBarangays: [],
      center: circle ? circle.center : null,
      radiusKm: circle ? circle.radiusKm : null,
      recommendedAction: instruction,
      isOfficialAdvisory: true,
      read: false,
      provenance,
    };

    alerts.push(alertRecord);
    pushCandidates.push({
      id: idSafe,
      sourceAlertId: identifier,
      title: headline,
      message: description,
      category,
      severity,
      disasterType,
      municipality,
      affectedBarangays: [],
      center: circle ? circle.center : null,
      radiusKm: circle ? circle.radiusKm : null,
      recommendedAction: instruction,
    });

    if (circle) {
      hazards.push({
        id: `hz_${idSafe}`,
        name: headline,
        type: disasterType,
        severity,
        center: circle.center,
        radiusMeters: Math.round(circle.radiusKm * 1000),
        municipality,
        affectedBarangays: [],
        description,
        precautionaryActions: [instruction],
        isOfficialAdvisory: true,
        provenance,
      });
    }
  }

  return {
    alerts,
    hazards,
    pushCandidates,
    skippedExpiredCount,
    validFeedFormat: true,
  };
}

export interface PagasaCapImporterOptions {
  enabled: boolean;
  feedUrl: string;
  fetchImpl?: typeof fetch;
  onIngestedBatch: (batch: ParsedCapDisasterBatch) => Promise<void>;
}

export class PagasaCapFeedService {
  private status: AgencyFeedStatusValue;
  private lastError: string | null = null;
  private lastPollAt: string | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly options: PagasaCapImporterOptions;

  constructor(options: PagasaCapImporterOptions) {
    this.options = options;
    this.status = options.enabled ? 'unreachable' : 'disabled';
  }

  getStatus(): {
    status: AgencyFeedStatusValue;
    lastPollAt: string | null;
    lastError: string | null;
  } {
    return {
      status: this.status,
      lastPollAt: this.lastPollAt,
      lastError: this.lastError,
    };
  }

  async pollOnce(nowMs: number = Date.now()): Promise<AgencyFeedStatusValue> {
    if (!this.options.enabled) {
      this.status = 'disabled';
      return this.status;
    }

    const url = this.options.feedUrl.trim();
    if (!url.startsWith('https://')) {
      this.status = 'unreachable';
      this.lastError = 'PAGASA_CAP_FEED_URL must use https://.';
      return this.status;
    }

    const fetchImpl = this.options.fetchImpl ?? fetch;
    const fetchedAtIso = new Date(nowMs).toISOString();
    this.lastPollAt = fetchedAtIso;

    try {
      const resp = await fetchImpl(url, {
        headers: {
          Accept: 'application/xml, application/atom+xml, text/xml',
          'User-Agent': 'e-Likas-Civilian-Safety/2.0',
        },
        signal: AbortSignal.timeout(10_000),
      });
      if (!resp.ok) {
        this.status = 'unreachable';
        this.lastError = `HTTP ${resp.status} from configured CAP feed.`;
        return this.status;
      }
      const xml = await resp.text();
      const parsed = parsePagasaCapXml(xml, url, fetchedAtIso, nowMs);
      if (!parsed.validFeedFormat) {
        this.status = 'unreachable';
        this.lastError = 'Configured feed response was not valid CAP 1.2 / Atom XML.';
        return this.status;
      }

      await this.options.onIngestedBatch(parsed);
      this.status = 'verified_live';
      this.lastError = null;
      return this.status;
    } catch (err) {
      this.status = 'unreachable';
      this.lastError =
        err instanceof Error ? err.message : 'Unable to reach configured CAP feed.';
      return this.status;
    }
  }

  startPolling(intervalMs: number): void {
    if (!this.options.enabled || this.timer) return;
    const clampedMs = Math.max(60_000, intervalMs);
    void this.pollOnce();
    this.timer = setInterval(() => {
      void this.pollOnce();
    }, clampedMs);
  }

  stopPolling(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
