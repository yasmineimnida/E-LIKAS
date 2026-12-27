import crypto from 'node:crypto';
import { Pool } from 'pg';
import type { AlertSubscriberRecord } from './pushService.js';

export interface AuthUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
}

export interface StoredProfile {
  uid: string;
  fullName: string;
  phone: string;
  email: string;
  homeAddress: string;
  municipality: string;
  barangay: string;
  accessibilityNeeds: string[];
  otherAccessibilityNote: string;
  accessibilityPrefs: {
    largeText: boolean;
    highContrast: boolean;
    simplifiedNavigation: boolean;
    largeTouchTargets: boolean;
  };
  updatedAt: string;
}

export interface StoredNotificationPrefs {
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

export const DEFAULT_NOTIFICATION_PREFS: StoredNotificationPrefs = {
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

export interface StoredContact {
  id: string;
  ownerUid: string;
  name: string;
  relationship: string;
  phone: string;
  email: string | null;
  isAppUser: boolean;
  inviteStatus: 'not_invited' | 'pending' | 'accepted' | 'declined' | 'revoked';
  linkedUserUid: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IncomingInvitationRecord {
  contactId: string;
  ownerUid: string;
  ownerName: string;
  ownerEmail: string | null;
  relationship: string;
  inviteStatus: 'pending' | 'accepted' | 'declined' | 'revoked';
  createdAt: string;
}

export interface StoredShareSession {
  id: string;
  ownerUid: string;
  active: boolean;
  selectedRecipientIds: string[];
  /** Authoritative backend-derived list of UIDs from verified accepted invitations. */
  acceptedRecipientUids: string[];
  consentConfirmedAt: string;
  expiresAt: string;
  revokedAt: string | null;
  lastSharedPoint: { lat: number; lng: number } | null;
  lastSharedAt: string | null;
  destinationName: string | null;
}

export interface SharedLocationViewRecord {
  shareId: string;
  ownerUid: string;
  ownerName: string;
  active: boolean;
  expiresAt: string;
  lastSharedPoint: { lat: number; lng: number } | null;
  lastSharedAt: string | null;
  destinationName: string | null;
}

export interface StoredCheckIn {
  id: string;
  ownerUid: string;
  idempotencyKey?: string;
  status: 'safe' | 'evacuating' | 'sheltering' | 'need_help';
  centerId: string | null;
  centerName: string | null;
  includeLocationConsent: boolean;
  location: { lat: number; lng: number } | null;
  note: string;
  notifiedContactIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PushTokenRecord {
  ownerUid: string;
  token: string;
  platform: string;
  updatedAt: string;
}

export interface DisasterSnapshotData {
  hazards: Record<string, unknown>[];
  alerts: Record<string, unknown>[];
  centers: Record<string, unknown>[];
  roads: Record<string, unknown>[];
}

export interface CivilianDataStore {
  ensureProfileExists(user: AuthUser): Promise<StoredProfile>;
  getProfile(uid: string): Promise<StoredProfile | null>;
  saveProfile(profile: StoredProfile): Promise<StoredProfile>;
  getNotificationPrefs(uid: string): Promise<StoredNotificationPrefs | null>;
  saveNotificationPrefs(uid: string, prefs: StoredNotificationPrefs): Promise<StoredNotificationPrefs>;
  registerPushToken(record: PushTokenRecord): Promise<void>;
  deletePushToken(ownerUid: string, token: string): Promise<void>;
  deletePushTokenByValue(token: string): Promise<void>;
  getPushTokensForUids(uids: string[]): Promise<PushTokenRecord[]>;
  listAlertSubscribers(): Promise<AlertSubscriberRecord[]>;
  listContacts(ownerUid: string): Promise<StoredContact[]>;
  upsertContact(contact: StoredContact): Promise<StoredContact>;
  deleteContact(ownerUid: string, contactId: string): Promise<void>;
  listIncomingInvitations(recipient: AuthUser): Promise<IncomingInvitationRecord[]>;
  respondToInvitation(
    recipient: AuthUser,
    contactId: string,
    decision: 'accepted' | 'declined'
  ): Promise<IncomingInvitationRecord | null>;
  getActiveShareSession(ownerUid: string, nowMs: number): Promise<StoredShareSession | null>;
  createLocationShare(params: {
    ownerUid: string;
    selectedRecipientIds: string[];
    durationHours: number;
    initialPoint: { lat: number; lng: number };
    destinationName: string | null;
    nowMs: number;
  }): Promise<StoredShareSession>;
  updateShareLocation(params: {
    ownerUid: string;
    shareId: string;
    point: { lat: number; lng: number };
    destinationName: string | null;
    nowMs: number;
  }): Promise<{ ok: boolean; reason?: string }>;
  revokeLocationShare(ownerUid: string, shareId: string, nowMs: number): Promise<boolean>;
  listSharedWithRecipient(recipientUid: string, nowMs: number): Promise<SharedLocationViewRecord[]>;
  listCheckIns(ownerUid: string): Promise<StoredCheckIn[]>;
  createCheckIn(
    checkIn: StoredCheckIn
  ): Promise<{ checkIn: StoredCheckIn; deduplicated: boolean; acceptedRecipientUids: string[] }>;
  updateCheckIn(
    ownerUid: string,
    checkInId: string,
    updates: Partial<Pick<StoredCheckIn, 'status' | 'note' | 'includeLocationConsent'>>
  ): Promise<StoredCheckIn | null>;
  getPublicDisasters(nowMs: number): Promise<DisasterSnapshotData>;
  upsertOfficialDisasters(params: {
    alerts: Record<string, unknown>[];
    hazards: Record<string, unknown>[];
  }): Promise<{ insertedAlertIds: string[] }>;
  close?(): Promise<void>;
}

function makePushTokenRowId(ownerUid: string, token: string): string {
  const hash = crypto
    .createHash('sha256')
    .update(`${ownerUid}:${token}`)
    .digest('hex')
    .slice(0, 32);
  return `pt_${hash}`;
}

/**
 * Isolated in-memory store used strictly for automated integration tests.
 */
export class InMemoryCivilianStore implements CivilianDataStore {
  private profiles = new Map<string, StoredProfile>();
  private notifPrefs = new Map<string, StoredNotificationPrefs>();
  private pushTokens: PushTokenRecord[] = [];
  private contacts = new Map<string, StoredContact>();
  private contactOwners = new Map<string, string>();
  private shares = new Map<string, StoredShareSession>();
  private checkIns = new Map<string, StoredCheckIn>();
  public publicData: DisasterSnapshotData = {
    hazards: [],
    alerts: [],
    centers: [],
    roads: [],
  };

  async ensureProfileExists(user: AuthUser): Promise<StoredProfile> {
    const existing = this.profiles.get(user.uid);
    if (existing) return existing;
    const created: StoredProfile = {
      uid: user.uid,
      fullName: user.email?.split('@')[0] || 'Civilian',
      phone: '',
      email: user.email || '',
      homeAddress: '',
      municipality: '',
      barangay: '',
      accessibilityNeeds: [],
      otherAccessibilityNote: '',
      accessibilityPrefs: {
        largeText: false,
        highContrast: false,
        simplifiedNavigation: false,
        largeTouchTargets: false,
      },
      updatedAt: new Date().toISOString(),
    };
    this.profiles.set(user.uid, created);
    return created;
  }

  async getProfile(uid: string): Promise<StoredProfile | null> {
    return this.profiles.get(uid) ?? null;
  }

  async saveProfile(profile: StoredProfile): Promise<StoredProfile> {
    const updated = { ...profile, updatedAt: new Date().toISOString() };
    this.profiles.set(profile.uid, updated);
    return updated;
  }

  async getNotificationPrefs(uid: string): Promise<StoredNotificationPrefs | null> {
    return this.notifPrefs.get(uid) ?? null;
  }

  async saveNotificationPrefs(
    uid: string,
    prefs: StoredNotificationPrefs
  ): Promise<StoredNotificationPrefs> {
    const clean: StoredNotificationPrefs = { ...prefs, criticalSafetyAlertsLocked: true };
    this.notifPrefs.set(uid, clean);
    return clean;
  }

  async registerPushToken(record: PushTokenRecord): Promise<void> {
    this.pushTokens = this.pushTokens.filter(
      (t) => !(t.ownerUid === record.ownerUid && t.token === record.token)
    );
    this.pushTokens.push(record);
  }

  async deletePushToken(ownerUid: string, token: string): Promise<void> {
    this.pushTokens = this.pushTokens.filter(
      (t) => !(t.ownerUid === ownerUid && t.token === token)
    );
  }

  async deletePushTokenByValue(token: string): Promise<void> {
    this.pushTokens = this.pushTokens.filter((t) => t.token !== token);
  }

  async getPushTokensForUids(uids: string[]): Promise<PushTokenRecord[]> {
    const set = new Set(uids);
    return this.pushTokens.filter((t) => set.has(t.ownerUid));
  }

  async listAlertSubscribers(): Promise<AlertSubscriberRecord[]> {
    const byUid = new Map<string, string[]>();
    for (const pt of this.pushTokens) {
      const arr = byUid.get(pt.ownerUid) ?? [];
      arr.push(pt.token);
      byUid.set(pt.ownerUid, arr);
    }
    const result: AlertSubscriberRecord[] = [];
    for (const [uid, tokens] of byUid.entries()) {
      const prof = this.profiles.get(uid);
      const prefs = this.notifPrefs.get(uid) ?? DEFAULT_NOTIFICATION_PREFS;
      result.push({
        uid,
        municipality: prof?.municipality || '',
        barangay: prof?.barangay || '',
        prefs,
        tokens,
      });
    }
    return result;
  }

  async listContacts(ownerUid: string): Promise<StoredContact[]> {
    return Array.from(this.contacts.values()).filter((c) => c.ownerUid === ownerUid);
  }

  async upsertContact(contact: StoredContact): Promise<StoredContact> {
    const priorOwner = this.contactOwners.get(contact.id);
    if (priorOwner && priorOwner !== contact.ownerUid) {
      throw new Error('Forbidden: contact ID cannot be reused across owners.');
    }
    const existing = this.contacts.get(contact.id);
    if (existing && existing.ownerUid !== contact.ownerUid) {
      throw new Error('Forbidden: contact belongs to another user.');
    }
    this.contactOwners.set(contact.id, contact.ownerUid);
    // CRITICAL SECURITY RULE: Sender can NEVER forge 'accepted' status or set linkedUserUid!
    const normalizedEmail = contact.email ? contact.email.trim().toLowerCase() : null;
    const safeInviteStatus: StoredContact['inviteStatus'] =
      existing && existing.inviteStatus === 'accepted' && existing.email === normalizedEmail
        ? 'accepted'
        : contact.isAppUser
        ? 'pending'
        : 'not_invited';
    const safeLinkedUid =
      safeInviteStatus === 'accepted' && existing ? existing.linkedUserUid : null;

    const saved: StoredContact = {
      ...contact,
      email: normalizedEmail,
      inviteStatus: safeInviteStatus,
      linkedUserUid: safeLinkedUid,
      updatedAt: new Date().toISOString(),
    };
    this.contacts.set(saved.id, saved);
    return saved;
  }

  async deleteContact(ownerUid: string, contactId: string): Promise<void> {
    const existing = this.contacts.get(contactId);
    if (existing && existing.ownerUid === ownerUid) {
      this.contacts.delete(contactId);
      // Remove from active share sessions & revoke if no recipients remain
      for (const [sid, sh] of this.shares.entries()) {
        if (sh.ownerUid === ownerUid && sh.selectedRecipientIds.includes(contactId)) {
          const remainingIds = sh.selectedRecipientIds.filter((id) => id !== contactId);
          const remainingUids = remainingIds
            .map((id) => this.contacts.get(id)?.linkedUserUid)
            .filter((u): u is string => Boolean(u));
          if (remainingUids.length === 0) {
            this.shares.set(sid, {
              ...sh,
              active: false,
              selectedRecipientIds: [],
              acceptedRecipientUids: [],
              revokedAt: new Date().toISOString(),
              lastSharedPoint: null,
              lastSharedAt: null,
            });
          } else {
            this.shares.set(sid, {
              ...sh,
              selectedRecipientIds: remainingIds,
              acceptedRecipientUids: remainingUids,
            });
          }
        }
      }
    }
  }

  async listIncomingInvitations(recipient: AuthUser): Promise<IncomingInvitationRecord[]> {
    const emailLower = recipient.email?.trim().toLowerCase() || '';
    const out: IncomingInvitationRecord[] = [];
    for (const ct of this.contacts.values()) {
      if (ct.ownerUid === recipient.uid) continue;
      if (!ct.isAppUser || ct.inviteStatus === 'not_invited') continue;
      const matchesByUid = ct.linkedUserUid === recipient.uid;
      // Require verified email before linking or exposing invitations addressed by email!
      const matchesByVerifiedEmail =
        recipient.emailVerified === true &&
        emailLower !== '' &&
        ct.email?.toLowerCase() === emailLower;
      if (!matchesByUid && !matchesByVerifiedEmail) continue;
      const owner = this.profiles.get(ct.ownerUid);
      out.push({
        contactId: ct.id,
        ownerUid: ct.ownerUid,
        ownerName: owner?.fullName || owner?.email || 'Civilian User',
        ownerEmail: owner?.email || null,
        relationship: ct.relationship,
        inviteStatus: ct.inviteStatus,
        createdAt: ct.createdAt,
      });
    }
    return out;
  }

  async respondToInvitation(
    recipient: AuthUser,
    contactId: string,
    decision: 'accepted' | 'declined'
  ): Promise<IncomingInvitationRecord | null> {
    const ct = this.contacts.get(contactId);
    if (!ct || !ct.isAppUser) return null;
    if (ct.ownerUid === recipient.uid) {
      throw new Error('Forbidden: only the independently authenticated recipient can respond.');
    }
    if (ct.inviteStatus === 'revoked') {
      throw new Error('Invitation was revoked by the sender.');
    }
    const emailLower = recipient.email?.trim().toLowerCase() || '';
    const alreadyLinked = ct.linkedUserUid === recipient.uid;
    const emailMatches = emailLower !== '' && ct.email?.toLowerCase() === emailLower;

    if (!alreadyLinked && emailMatches && !recipient.emailVerified) {
      throw new Error(
        'Email verification required: verify your email address before accepting or declining invitations sent to your email.'
      );
    }
    if (!alreadyLinked && !emailMatches) {
      throw new Error('Forbidden: invitation is not addressed to this account.');
    }

    const updated: StoredContact = {
      ...ct,
      inviteStatus: decision,
      linkedUserUid: decision === 'accepted' ? recipient.uid : null,
      updatedAt: new Date().toISOString(),
    };
    this.contacts.set(ct.id, updated);
    const owner = this.profiles.get(ct.ownerUid);
    return {
      contactId: updated.id,
      ownerUid: updated.ownerUid,
      ownerName: owner?.fullName || owner?.email || 'Civilian User',
      ownerEmail: owner?.email || null,
      relationship: updated.relationship,
      inviteStatus: decision,
      createdAt: updated.createdAt,
    };
  }

  async getActiveShareSession(
    ownerUid: string,
    nowMs: number
  ): Promise<StoredShareSession | null> {
    for (const sh of this.shares.values()) {
      if (
        sh.ownerUid === ownerUid &&
        sh.active &&
        !sh.revokedAt &&
        Date.parse(sh.expiresAt) > nowMs
      ) {
        return sh;
      }
    }
    return null;
  }

  async createLocationShare(params: {
    ownerUid: string;
    selectedRecipientIds: string[];
    durationHours: number;
    initialPoint: { lat: number; lng: number };
    destinationName: string | null;
    nowMs: number;
  }): Promise<StoredShareSession> {
    const acceptedUids: string[] = [];
    const verifiedContactIds: string[] = [];
    for (const cid of params.selectedRecipientIds) {
      const ct = this.contacts.get(cid);
      if (!ct || ct.ownerUid !== params.ownerUid) {
        throw new Error(`Invalid emergency contact recipient (${cid}).`);
      }
      if (!ct.isAppUser || ct.inviteStatus !== 'accepted' || !ct.linkedUserUid) {
        throw new Error(
          `Recipient "${ct.name}" has not independently accepted an in-app invitation.`
        );
      }
      verifiedContactIds.push(ct.id);
      acceptedUids.push(ct.linkedUserUid);
    }

    if (acceptedUids.length === 0) {
      throw new Error('At least one accepted recipient is required.');
    }

    for (const [sid, existing] of this.shares.entries()) {
      if (existing.ownerUid === params.ownerUid && existing.active) {
        this.shares.set(sid, {
          ...existing,
          active: false,
          revokedAt: new Date(params.nowMs).toISOString(),
          lastSharedPoint: null,
          lastSharedAt: null,
        });
      }
    }

    const clampedHours = Math.max(1, Math.min(24, params.durationHours));
    const nowIso = new Date(params.nowMs).toISOString();
    const session: StoredShareSession = {
      id: `share_${crypto.randomUUID()}`,
      ownerUid: params.ownerUid,
      active: true,
      selectedRecipientIds: verifiedContactIds,
      acceptedRecipientUids: Array.from(new Set(acceptedUids)),
      consentConfirmedAt: nowIso,
      expiresAt: new Date(params.nowMs + clampedHours * 3600 * 1000).toISOString(),
      revokedAt: null,
      lastSharedPoint: params.initialPoint,
      lastSharedAt: nowIso,
      destinationName: params.destinationName,
    };
    this.shares.set(session.id, session);
    return session;
  }

  async updateShareLocation(params: {
    ownerUid: string;
    shareId: string;
    point: { lat: number; lng: number };
    destinationName: string | null;
    nowMs: number;
  }): Promise<{ ok: boolean; reason?: string }> {
    const sh = this.shares.get(params.shareId);
    if (!sh || sh.ownerUid !== params.ownerUid) {
      return { ok: false, reason: 'Share session not found.' };
    }
    if (!sh.active || sh.revokedAt) {
      return { ok: false, reason: 'Share session has been revoked — coordinates rejected.' };
    }
    if (Date.parse(sh.expiresAt) <= params.nowMs) {
      this.shares.set(sh.id, { ...sh, active: false, lastSharedPoint: null, lastSharedAt: null });
      return { ok: false, reason: 'Share session has expired.' };
    }
    this.shares.set(sh.id, {
      ...sh,
      lastSharedPoint: params.point,
      lastSharedAt: new Date(params.nowMs).toISOString(),
      destinationName: params.destinationName,
    });
    return { ok: true };
  }

  async revokeLocationShare(
    ownerUid: string,
    shareId: string,
    nowMs: number
  ): Promise<boolean> {
    const sh = this.shares.get(shareId);
    if (!sh || sh.ownerUid !== ownerUid) return false;
    this.shares.set(shareId, {
      ...sh,
      active: false,
      revokedAt: new Date(nowMs).toISOString(),
      lastSharedPoint: null,
      lastSharedAt: null,
    });
    return true;
  }

  async listSharedWithRecipient(
    recipientUid: string,
    nowMs: number
  ): Promise<SharedLocationViewRecord[]> {
    const result: SharedLocationViewRecord[] = [];
    for (const sh of this.shares.values()) {
      if (!sh.active || sh.revokedAt) continue;
      if (Date.parse(sh.expiresAt) <= nowMs) continue;
      if (!sh.acceptedRecipientUids.includes(recipientUid)) continue;
      const stillAccepted = sh.selectedRecipientIds.some((cid) => {
        const ct = this.contacts.get(cid);
        return (
          ct &&
          ct.ownerUid === sh.ownerUid &&
          ct.inviteStatus === 'accepted' &&
          ct.linkedUserUid === recipientUid
        );
      });
      if (!stillAccepted) continue;

      const owner = this.profiles.get(sh.ownerUid);
      result.push({
        shareId: sh.id,
        ownerUid: sh.ownerUid,
        ownerName: owner?.fullName || owner?.email || 'Civilian User',
        active: true,
        expiresAt: sh.expiresAt,
        lastSharedPoint: sh.lastSharedPoint,
        lastSharedAt: sh.lastSharedAt,
        destinationName: sh.destinationName,
      });
    }
    return result;
  }

  async listCheckIns(ownerUid: string): Promise<StoredCheckIn[]> {
    return Array.from(this.checkIns.values())
      .filter((c) => c.ownerUid === ownerUid)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  async createCheckIn(
    checkIn: StoredCheckIn
  ): Promise<{ checkIn: StoredCheckIn; deduplicated: boolean; acceptedRecipientUids: string[] }> {
    if (checkIn.idempotencyKey) {
      const existing = Array.from(this.checkIns.values()).find(
        (c) =>
          c.ownerUid === checkIn.ownerUid &&
          c.idempotencyKey === checkIn.idempotencyKey
      );
      if (existing) {
        return { checkIn: existing, deduplicated: true, acceptedRecipientUids: [] };
      }
    }
    const existingById = this.checkIns.get(checkIn.id);
    if (existingById) {
      if (existingById.ownerUid !== checkIn.ownerUid) {
        throw new Error('Forbidden: check-in ID belongs to another user.');
      }
      return { checkIn: existingById, deduplicated: true, acceptedRecipientUids: [] };
    }

    const safeCheckIn: StoredCheckIn = {
      ...checkIn,
      location: checkIn.includeLocationConsent ? checkIn.location : null,
    };
    this.checkIns.set(safeCheckIn.id, safeCheckIn);

    const acceptedRecipientUids: string[] = [];
    for (const cid of safeCheckIn.notifiedContactIds) {
      const ct = this.contacts.get(cid);
      if (
        ct &&
        ct.ownerUid === safeCheckIn.ownerUid &&
        ct.inviteStatus === 'accepted' &&
        ct.linkedUserUid
      ) {
        acceptedRecipientUids.push(ct.linkedUserUid);
      }
    }
    return {
      checkIn: safeCheckIn,
      deduplicated: false,
      acceptedRecipientUids: Array.from(new Set(acceptedRecipientUids)),
    };
  }

  async updateCheckIn(
    ownerUid: string,
    checkInId: string,
    updates: Partial<Pick<StoredCheckIn, 'status' | 'note' | 'includeLocationConsent'>>
  ): Promise<StoredCheckIn | null> {
    const existing = this.checkIns.get(checkInId);
    if (!existing || existing.ownerUid !== ownerUid) return null;
    const nextConsent = updates.includeLocationConsent ?? existing.includeLocationConsent;
    const updated: StoredCheckIn = {
      ...existing,
      status: updates.status ?? existing.status,
      note: updates.note !== undefined ? updates.note : existing.note,
      includeLocationConsent: nextConsent,
      location: nextConsent ? existing.location : null,
      updatedAt: new Date().toISOString(),
    };
    this.checkIns.set(checkInId, updated);
    return updated;
  }

  async getPublicDisasters(nowMs: number): Promise<DisasterSnapshotData> {
    const notExpired = (item: Record<string, unknown>) => {
      const prov = item.provenance as { expiresAt?: string | null } | undefined;
      if (!prov?.expiresAt) return true;
      const exp = Date.parse(prov.expiresAt);
      return !Number.isFinite(exp) || exp > nowMs;
    };
    return {
      hazards: this.publicData.hazards.filter(notExpired),
      alerts: this.publicData.alerts.filter(notExpired),
      centers: this.publicData.centers,
      roads: this.publicData.roads,
    };
  }

  async upsertOfficialDisasters(params: {
    alerts: Record<string, unknown>[];
    hazards: Record<string, unknown>[];
  }): Promise<{ insertedAlertIds: string[] }> {
    const insertedAlertIds: string[] = [];
    for (const alert of params.alerts) {
      const sourceId = String(alert.sourceAlertId || alert.id || '');
      if (!sourceId) continue;
      const idx = this.publicData.alerts.findIndex(
        (existing) => String(existing.sourceAlertId || existing.id) === sourceId
      );
      if (idx === -1) {
        this.publicData.alerts.unshift(alert);
        insertedAlertIds.push(sourceId);
      } else {
        this.publicData.alerts[idx] = alert;
      }
    }
    for (const hz of params.hazards) {
      const id = String(hz.id || '');
      if (!id) continue;
      const idx = this.publicData.hazards.findIndex((existing) => String(existing.id) === id);
      if (idx === -1) {
        this.publicData.hazards.push(hz);
      } else {
        this.publicData.hazards[idx] = hz;
      }
    }
    return { insertedAlertIds };
  }
}

/**
 * Production PostgreSQL Store executing parameterized SQL against the schema
 * defined in `backend/db/migrations/001_initial_civilian_schema.sql`.
 */
export class PostgresCivilianStore implements CivilianDataStore {
  private pool: Pool;
  private ownsPool: boolean;

  constructor(databaseUrlOrPool: string | Pool) {
    if (typeof databaseUrlOrPool === 'string') {
      this.pool = new Pool({ connectionString: databaseUrlOrPool });
      this.ownsPool = true;
    } else {
      this.pool = databaseUrlOrPool;
      this.ownsPool = false;
    }
  }

  async close(): Promise<void> {
    if (this.ownsPool) {
      await this.pool.end();
    }
  }

  async ensureProfileExists(user: AuthUser): Promise<StoredProfile> {
    const existing = await this.getProfile(user.uid);
    if (existing) return existing;
    const res = await this.pool.query(
      `INSERT INTO civilian_profiles (uid, email, full_name)
       VALUES ($1, $2, $3)
       ON CONFLICT (uid) DO UPDATE SET updated_at = NOW()
       RETURNING *`,
      [user.uid, user.email || '', user.email?.split('@')[0] || 'Civilian']
    );
    return this.mapProfileRow(res.rows[0]);
  }

  async getProfile(uid: string): Promise<StoredProfile | null> {
    const res = await this.pool.query(`SELECT * FROM civilian_profiles WHERE uid = $1`, [uid]);
    return res.rows[0] ? this.mapProfileRow(res.rows[0]) : null;
  }

  async saveProfile(profile: StoredProfile): Promise<StoredProfile> {
    const res = await this.pool.query(
      `INSERT INTO civilian_profiles
         (uid, full_name, phone, email, home_address, municipality, barangay, accessibility_needs, other_accessibility_note, accessibility_prefs, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10::jsonb,NOW())
       ON CONFLICT (uid) DO UPDATE SET
         full_name = EXCLUDED.full_name,
         phone = EXCLUDED.phone,
         email = EXCLUDED.email,
         home_address = EXCLUDED.home_address,
         municipality = EXCLUDED.municipality,
         barangay = EXCLUDED.barangay,
         accessibility_needs = EXCLUDED.accessibility_needs,
         other_accessibility_note = EXCLUDED.other_accessibility_note,
         accessibility_prefs = EXCLUDED.accessibility_prefs,
         updated_at = NOW()
       RETURNING *`,
      [
        profile.uid,
        profile.fullName,
        profile.phone,
        profile.email,
        profile.homeAddress,
        profile.municipality,
        profile.barangay,
        JSON.stringify(profile.accessibilityNeeds),
        profile.otherAccessibilityNote,
        JSON.stringify(profile.accessibilityPrefs),
      ]
    );
    return this.mapProfileRow(res.rows[0]);
  }

  async getNotificationPrefs(uid: string): Promise<StoredNotificationPrefs | null> {
    const res = await this.pool.query(
      `SELECT * FROM notification_preferences WHERE uid = $1`,
      [uid]
    );
    if (!res.rows[0]) return null;
    return this.mapNotificationPrefsRow(res.rows[0]);
  }

  async saveNotificationPrefs(
    uid: string,
    prefs: StoredNotificationPrefs
  ): Promise<StoredNotificationPrefs> {
    await this.pool.query(
      `INSERT INTO notification_preferences
        (uid, critical_safety_alerts_locked, typhoon_alerts, flood_warnings, earthquake_alerts, volcanic_advisories, extreme_heat_warnings, evacuation_advisories, route_safety_warnings, all_clear_announcements, monitoring_radius_km, updated_at)
       VALUES ($1, TRUE, $2,$3,$4,$5,$6,$7,$8,$9,$10, NOW())
       ON CONFLICT (uid) DO UPDATE SET
        critical_safety_alerts_locked = TRUE,
        typhoon_alerts = EXCLUDED.typhoon_alerts,
        flood_warnings = EXCLUDED.flood_warnings,
        earthquake_alerts = EXCLUDED.earthquake_alerts,
        volcanic_advisories = EXCLUDED.volcanic_advisories,
        extreme_heat_warnings = EXCLUDED.extreme_heat_warnings,
        evacuation_advisories = EXCLUDED.evacuation_advisories,
        route_safety_warnings = EXCLUDED.route_safety_warnings,
        all_clear_announcements = EXCLUDED.all_clear_announcements,
        monitoring_radius_km = EXCLUDED.monitoring_radius_km,
        updated_at = NOW()`,
      [
        uid,
        prefs.typhoonAlerts,
        prefs.floodWarnings,
        prefs.earthquakeAlerts,
        prefs.volcanicAdvisories,
        prefs.extremeHeatWarnings,
        prefs.evacuationAdvisories,
        prefs.routeSafetyWarnings,
        prefs.allClearAnnouncements,
        prefs.monitoringRadiusKm,
      ]
    );
    return { ...prefs, criticalSafetyAlertsLocked: true };
  }

  async registerPushToken(record: PushTokenRecord): Promise<void> {
    const rowId = makePushTokenRowId(record.ownerUid, record.token);
    await this.pool.query(
      `INSERT INTO push_tokens (id, owner_uid, token, platform, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (owner_uid, token) DO UPDATE SET platform = EXCLUDED.platform, updated_at = NOW()`,
      [rowId, record.ownerUid, record.token, record.platform]
    );
  }

  async deletePushToken(ownerUid: string, token: string): Promise<void> {
    await this.pool.query(
      `DELETE FROM push_tokens WHERE owner_uid = $1 AND token = $2`,
      [ownerUid, token]
    );
  }

  async deletePushTokenByValue(token: string): Promise<void> {
    await this.pool.query(`DELETE FROM push_tokens WHERE token = $1`, [token]);
  }

  async getPushTokensForUids(uids: string[]): Promise<PushTokenRecord[]> {
    if (uids.length === 0) return [];
    const res = await this.pool.query(
      `SELECT owner_uid, token, platform, updated_at FROM push_tokens WHERE owner_uid = ANY($1::text[])`,
      [uids]
    );
    return res.rows.map((r) => ({
      ownerUid: r.owner_uid,
      token: r.token,
      platform: r.platform,
      updatedAt: new Date(r.updated_at).toISOString(),
    }));
  }

  async listAlertSubscribers(): Promise<AlertSubscriberRecord[]> {
    const res = await this.pool.query(
      `SELECT p.uid, p.municipality, p.barangay, t.token,
              np.typhoon_alerts, np.flood_warnings, np.earthquake_alerts,
              np.volcanic_advisories, np.extreme_heat_warnings, np.evacuation_advisories,
              np.route_safety_warnings, np.all_clear_announcements, np.monitoring_radius_km
       FROM push_tokens t
       JOIN civilian_profiles p ON p.uid = t.owner_uid
       LEFT JOIN notification_preferences np ON np.uid = p.uid`
    );
    const byUid = new Map<string, AlertSubscriberRecord>();
    for (const r of res.rows) {
      const existing = byUid.get(r.uid);
      if (existing) {
        existing.tokens.push(r.token);
      } else {
        byUid.set(r.uid, {
          uid: r.uid,
          municipality: r.municipality || '',
          barangay: r.barangay || '',
          prefs:
            r.monitoring_radius_km !== null && r.monitoring_radius_km !== undefined
              ? this.mapNotificationPrefsRow(r)
              : DEFAULT_NOTIFICATION_PREFS,
          tokens: [r.token],
        });
      }
    }
    return Array.from(byUid.values());
  }

  async listContacts(ownerUid: string): Promise<StoredContact[]> {
    const res = await this.pool.query(
      `SELECT * FROM emergency_contacts WHERE owner_uid = $1 ORDER BY created_at ASC`,
      [ownerUid]
    );
    return res.rows.map((r) => this.mapContactRow(r));
  }

  async upsertContact(contact: StoredContact): Promise<StoredContact> {
    // Enforce permanent single-owner binding so contact IDs cannot be reused across owners even after deletion
    const ownerClaim = await this.pool.query(
      `INSERT INTO contact_id_owners (contact_id, owner_uid)
       VALUES ($1, $2)
       ON CONFLICT (contact_id) DO NOTHING
       RETURNING owner_uid`,
      [contact.id, contact.ownerUid]
    );
    if (ownerClaim.rows.length === 0) {
      const existingOwner = await this.pool.query(
        `SELECT owner_uid FROM contact_id_owners WHERE contact_id = $1`,
        [contact.id]
      );
      if (!existingOwner.rows[0] || existingOwner.rows[0].owner_uid !== contact.ownerUid) {
        throw new Error('Forbidden: contact ID cannot be reused across owners.');
      }
    }

    const inviteStatus = contact.isAppUser ? 'pending' : 'not_invited';
    const normalizedEmail = contact.email ? contact.email.trim().toLowerCase() : null;
    const res = await this.pool.query(
      `INSERT INTO emergency_contacts
        (id, owner_uid, name, relationship, phone, email, is_app_user, invite_status, linked_user_uid, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NULL,NOW())
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         relationship = EXCLUDED.relationship,
         phone = EXCLUDED.phone,
         email = EXCLUDED.email,
         is_app_user = EXCLUDED.is_app_user,
         invite_status = CASE
           WHEN emergency_contacts.invite_status = 'accepted' AND LOWER(COALESCE(emergency_contacts.email,'')) = LOWER(COALESCE(EXCLUDED.email,''))
           THEN 'accepted'
           ELSE EXCLUDED.invite_status
         END,
         linked_user_uid = CASE
           WHEN emergency_contacts.invite_status = 'accepted' AND LOWER(COALESCE(emergency_contacts.email,'')) = LOWER(COALESCE(EXCLUDED.email,''))
           THEN emergency_contacts.linked_user_uid
           ELSE NULL
         END,
         updated_at = NOW()
       WHERE emergency_contacts.owner_uid = $2
       RETURNING *`,
      [
        contact.id,
        contact.ownerUid,
        contact.name,
        contact.relationship,
        contact.phone,
        normalizedEmail,
        contact.isAppUser,
        inviteStatus,
      ]
    );
    if (!res.rows[0]) {
      throw new Error('Forbidden: contact ID cannot be reused across owners.');
    }
    return this.mapContactRow(res.rows[0]);
  }

  async deleteContact(ownerUid: string, contactId: string): Promise<void> {
    await this.pool.query(
      `DELETE FROM emergency_contacts WHERE id = $1 AND owner_uid = $2`,
      [contactId, ownerUid]
    );
    // Immediately revoke any active share session owned by this user that now has zero recipients
    await this.pool.query(
      `UPDATE location_share_sessions s
       SET active = FALSE,
           revoked_at = NOW(),
           last_lat = NULL,
           last_lng = NULL,
           last_shared_at = NULL,
           updated_at = NOW()
       WHERE s.owner_uid = $1
         AND s.active = TRUE
         AND NOT EXISTS (
           SELECT 1 FROM location_share_recipients r WHERE r.share_id = s.id
         )`,
      [ownerUid]
    );
  }

  async listIncomingInvitations(recipient: AuthUser): Promise<IncomingInvitationRecord[]> {
    const res = await this.pool.query(
      `SELECT c.id, c.owner_uid, c.relationship, c.invite_status, c.created_at, p.full_name, p.email AS owner_email
       FROM emergency_contacts c
       JOIN civilian_profiles p ON p.uid = c.owner_uid
       WHERE c.is_app_user = TRUE
         AND c.invite_status <> 'not_invited'
         AND c.owner_uid <> $1
         AND (
           c.linked_user_uid = $1
           OR ($3 = TRUE AND $2 <> '' AND LOWER(c.email) = LOWER($2))
         )`,
      [recipient.uid, recipient.email?.trim() || '', recipient.emailVerified === true]
    );
    return res.rows.map((r) => ({
      contactId: r.id,
      ownerUid: r.owner_uid,
      ownerName: r.full_name || r.owner_email || 'Civilian User',
      ownerEmail: r.owner_email || null,
      relationship: r.relationship,
      inviteStatus: r.invite_status,
      createdAt: new Date(r.created_at).toISOString(),
    }));
  }

  async respondToInvitation(
    recipient: AuthUser,
    contactId: string,
    decision: 'accepted' | 'declined'
  ): Promise<IncomingInvitationRecord | null> {
    const lookup = await this.pool.query(
      `SELECT * FROM emergency_contacts WHERE id = $1 AND is_app_user = TRUE`,
      [contactId]
    );
    const existing = lookup.rows[0];
    if (!existing) return null;

    if (existing.owner_uid === recipient.uid) {
      throw new Error('Forbidden: only the independently authenticated recipient can respond.');
    }
    if (existing.invite_status === 'revoked') {
      throw new Error('Invitation was revoked by the sender.');
    }

    const recipientEmailLower = recipient.email?.trim().toLowerCase() || '';
    const existingEmailLower = existing.email ? String(existing.email).trim().toLowerCase() : '';
    const alreadyLinked = existing.linked_user_uid === recipient.uid;
    const emailMatches = recipientEmailLower !== '' && existingEmailLower === recipientEmailLower;

    if (!alreadyLinked && emailMatches && !recipient.emailVerified) {
      throw new Error(
        'Email verification required: verify your email address before accepting or declining invitations sent to your email.'
      );
    }
    if (!alreadyLinked && !emailMatches) {
      throw new Error('Forbidden: invitation is not addressed to this account.');
    }

    const res = await this.pool.query(
      `UPDATE emergency_contacts
       SET invite_status = $1,
           linked_user_uid = CASE WHEN $1 = 'accepted' THEN $2 ELSE NULL END,
           accepted_at = CASE WHEN $1 = 'accepted' THEN NOW() ELSE NULL END,
           updated_at = NOW()
       WHERE id = $3
         AND is_app_user = TRUE
         AND owner_uid <> $2
         AND invite_status <> 'revoked'
         AND (
           linked_user_uid = $2
           OR ($5 = TRUE AND $4 <> '' AND LOWER(email) = LOWER($4))
         )
       RETURNING *`,
      [
        decision,
        recipient.uid,
        contactId,
        recipient.email?.trim() || '',
        recipient.emailVerified === true,
      ]
    );
    if (!res.rows[0]) {
      throw new Error('Forbidden: unable to accept or decline this invitation.');
    }
    const owner = await this.getProfile(res.rows[0].owner_uid);
    return {
      contactId: res.rows[0].id,
      ownerUid: res.rows[0].owner_uid,
      ownerName: owner?.fullName || owner?.email || 'Civilian User',
      ownerEmail: owner?.email || null,
      relationship: res.rows[0].relationship,
      inviteStatus: res.rows[0].invite_status,
      createdAt: new Date(res.rows[0].created_at).toISOString(),
    };
  }

  async getActiveShareSession(
    ownerUid: string,
    nowMs: number
  ): Promise<StoredShareSession | null> {
    const res = await this.pool.query(
      `SELECT * FROM location_share_sessions
       WHERE owner_uid = $1 AND active = TRUE AND revoked_at IS NULL AND expires_at > $2
       ORDER BY created_at DESC LIMIT 1`,
      [ownerUid, new Date(nowMs)]
    );
    if (!res.rows[0]) return null;
    const recips = await this.pool.query(
      `SELECT contact_id, recipient_uid FROM location_share_recipients WHERE share_id = $1`,
      [res.rows[0].id]
    );
    return this.mapShareRow(
      res.rows[0],
      recips.rows.map((r) => r.contact_id),
      recips.rows.map((r) => r.recipient_uid)
    );
  }

  async createLocationShare(params: {
    ownerUid: string;
    selectedRecipientIds: string[];
    durationHours: number;
    initialPoint: { lat: number; lng: number };
    destinationName: string | null;
    nowMs: number;
  }): Promise<StoredShareSession> {
    const uniqueIds = Array.from(new Set(params.selectedRecipientIds));
    const verified = await this.pool.query(
      `SELECT id, linked_user_uid FROM emergency_contacts
       WHERE owner_uid = $1 AND id = ANY($2::text[])
         AND is_app_user = TRUE AND invite_status = 'accepted' AND linked_user_uid IS NOT NULL`,
      [params.ownerUid, uniqueIds]
    );
    if (verified.rows.length !== uniqueIds.length || verified.rows.length === 0) {
      throw new Error('All selected recipients must have independently accepted their invitation.');
    }

    const shareId = `share_${crypto.randomUUID()}`;
    const nowDate = new Date(params.nowMs);
    const expiresDate = new Date(
      params.nowMs + Math.max(1, Math.min(24, params.durationHours)) * 3600 * 1000
    );

    await this.pool.query(
      `UPDATE location_share_sessions
       SET active = FALSE, revoked_at = $2, last_lat = NULL, last_lng = NULL, last_shared_at = NULL, updated_at = $2
       WHERE owner_uid = $1 AND active = TRUE`,
      [params.ownerUid, nowDate]
    );

    const ins = await this.pool.query(
      `INSERT INTO location_share_sessions
         (id, owner_uid, active, consent_confirmed_at, expires_at, last_lat, last_lng, last_shared_at, destination_name)
       VALUES ($1,$2,TRUE,$3,$4,$5,$6,$3,$7)
       RETURNING *`,
      [
        shareId,
        params.ownerUid,
        nowDate,
        expiresDate,
        params.initialPoint.lat,
        params.initialPoint.lng,
        params.destinationName,
      ]
    );

    for (const row of verified.rows) {
      await this.pool.query(
        `INSERT INTO location_share_recipients (share_id, contact_id, recipient_uid) VALUES ($1,$2,$3)`,
        [shareId, row.id, row.linked_user_uid]
      );
    }

    return this.mapShareRow(
      ins.rows[0],
      verified.rows.map((r) => r.id),
      verified.rows.map((r) => r.linked_user_uid)
    );
  }

  async updateShareLocation(params: {
    ownerUid: string;
    shareId: string;
    point: { lat: number; lng: number };
    destinationName: string | null;
    nowMs: number;
  }): Promise<{ ok: boolean; reason?: string }> {
    const res = await this.pool.query(
      `UPDATE location_share_sessions
       SET last_lat = $1, last_lng = $2, last_shared_at = $3, destination_name = $4, updated_at = $3
       WHERE id = $5 AND owner_uid = $6 AND active = TRUE AND revoked_at IS NULL AND expires_at > $3`,
      [
        params.point.lat,
        params.point.lng,
        new Date(params.nowMs),
        params.destinationName,
        params.shareId,
        params.ownerUid,
      ]
    );
    if ((res.rowCount ?? 0) === 0) {
      return { ok: false, reason: 'Session inactive, expired, or revoked.' };
    }
    return { ok: true };
  }

  async revokeLocationShare(
    ownerUid: string,
    shareId: string,
    nowMs: number
  ): Promise<boolean> {
    const res = await this.pool.query(
      `UPDATE location_share_sessions
       SET active = FALSE, revoked_at = $1, last_lat = NULL, last_lng = NULL, last_shared_at = NULL, updated_at = $1
       WHERE id = $2 AND owner_uid = $3`,
      [new Date(nowMs), shareId, ownerUid]
    );
    return (res.rowCount ?? 0) > 0;
  }

  async listSharedWithRecipient(
    recipientUid: string,
    nowMs: number
  ): Promise<SharedLocationViewRecord[]> {
    const res = await this.pool.query(
      `SELECT s.id, s.owner_uid, p.full_name, p.email, s.expires_at, s.last_lat, s.last_lng, s.last_shared_at, s.destination_name
       FROM location_share_sessions s
       JOIN location_share_recipients r ON r.share_id = s.id
       JOIN emergency_contacts c ON c.id = r.contact_id AND c.invite_status = 'accepted' AND c.linked_user_uid = $1
       JOIN civilian_profiles p ON p.uid = s.owner_uid
       WHERE r.recipient_uid = $1
         AND s.active = TRUE
         AND s.revoked_at IS NULL
         AND s.expires_at > $2`,
      [recipientUid, new Date(nowMs)]
    );
    return res.rows.map((r) => ({
      shareId: r.id,
      ownerUid: r.owner_uid,
      ownerName: r.full_name || r.email || 'Civilian User',
      active: true,
      expiresAt: new Date(r.expires_at).toISOString(),
      lastSharedPoint:
        r.last_lat !== null && r.last_lng !== null
          ? { lat: r.last_lat, lng: r.last_lng }
          : null,
      lastSharedAt: r.last_shared_at ? new Date(r.last_shared_at).toISOString() : null,
      destinationName: r.destination_name ?? null,
    }));
  }

  async listCheckIns(ownerUid: string): Promise<StoredCheckIn[]> {
    const res = await this.pool.query(
      `SELECT * FROM personal_check_ins WHERE owner_uid = $1 ORDER BY created_at DESC`,
      [ownerUid]
    );
    return res.rows.map((r) => this.mapCheckInRow(r));
  }

  async createCheckIn(
    checkIn: StoredCheckIn
  ): Promise<{ checkIn: StoredCheckIn; deduplicated: boolean; acceptedRecipientUids: string[] }> {
    const lat = checkIn.includeLocationConsent && checkIn.location ? checkIn.location.lat : null;
    const lng = checkIn.includeLocationConsent && checkIn.location ? checkIn.location.lng : null;

    if (checkIn.idempotencyKey) {
      const ins = await this.pool.query(
        `INSERT INTO personal_check_ins
           (id, owner_uid, idempotency_key, status, center_id, center_name, include_location_consent, lat, lng, note, notified_contact_ids)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb)
         ON CONFLICT (owner_uid, idempotency_key) DO NOTHING
         RETURNING *`,
        [
          checkIn.id,
          checkIn.ownerUid,
          checkIn.idempotencyKey,
          checkIn.status,
          checkIn.centerId,
          checkIn.centerName,
          checkIn.includeLocationConsent,
          lat,
          lng,
          checkIn.note,
          JSON.stringify(checkIn.notifiedContactIds),
        ]
      );
      if (ins.rows.length === 0) {
        const existing = await this.pool.query(
          `SELECT * FROM personal_check_ins WHERE owner_uid = $1 AND idempotency_key = $2`,
          [checkIn.ownerUid, checkIn.idempotencyKey]
        );
        if (existing.rows[0]) {
          return {
            checkIn: this.mapCheckInRow(existing.rows[0]),
            deduplicated: true,
            acceptedRecipientUids: [],
          };
        }
      } else {
        const recips =
          checkIn.notifiedContactIds.length > 0
            ? await this.pool.query(
                `SELECT linked_user_uid FROM emergency_contacts
                 WHERE owner_uid = $1 AND id = ANY($2::text[]) AND invite_status = 'accepted' AND linked_user_uid IS NOT NULL`,
                [checkIn.ownerUid, checkIn.notifiedContactIds]
              )
            : { rows: [] };
        return {
          checkIn: this.mapCheckInRow(ins.rows[0]),
          deduplicated: false,
          acceptedRecipientUids: Array.from(
            new Set(recips.rows.map((r) => String(r.linked_user_uid)))
          ),
        };
      }
    }

    const ins = await this.pool.query(
      `INSERT INTO personal_check_ins
         (id, owner_uid, idempotency_key, status, center_id, center_name, include_location_consent, lat, lng, note, notified_contact_ids)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb)
       ON CONFLICT (id) DO NOTHING
       RETURNING *`,
      [
        checkIn.id,
        checkIn.ownerUid,
        checkIn.idempotencyKey || null,
        checkIn.status,
        checkIn.centerId,
        checkIn.centerName,
        checkIn.includeLocationConsent,
        lat,
        lng,
        checkIn.note,
        JSON.stringify(checkIn.notifiedContactIds),
      ]
    );
    if (ins.rows.length === 0) {
      const existingById = await this.pool.query(
        `SELECT * FROM personal_check_ins WHERE id = $1 AND owner_uid = $2`,
        [checkIn.id, checkIn.ownerUid]
      );
      if (existingById.rows[0]) {
        return {
          checkIn: this.mapCheckInRow(existingById.rows[0]),
          deduplicated: true,
          acceptedRecipientUids: [],
        };
      }
      throw new Error('Forbidden: check-in ID belongs to another user.');
    }

    const recips =
      checkIn.notifiedContactIds.length > 0
        ? await this.pool.query(
            `SELECT linked_user_uid FROM emergency_contacts
             WHERE owner_uid = $1 AND id = ANY($2::text[]) AND invite_status = 'accepted' AND linked_user_uid IS NOT NULL`,
            [checkIn.ownerUid, checkIn.notifiedContactIds]
          )
        : { rows: [] };

    return {
      checkIn: this.mapCheckInRow(ins.rows[0]),
      deduplicated: false,
      acceptedRecipientUids: Array.from(
        new Set(recips.rows.map((r) => String(r.linked_user_uid)))
      ),
    };
  }

  async updateCheckIn(
    ownerUid: string,
    checkInId: string,
    updates: Partial<Pick<StoredCheckIn, 'status' | 'note' | 'includeLocationConsent'>>
  ): Promise<StoredCheckIn | null> {
    const res = await this.pool.query(
      `UPDATE personal_check_ins
       SET status = COALESCE($1, status),
           note = COALESCE($2, note),
           include_location_consent = COALESCE($3, include_location_consent),
           lat = CASE WHEN COALESCE($3, include_location_consent) = FALSE THEN NULL ELSE lat END,
           lng = CASE WHEN COALESCE($3, include_location_consent) = FALSE THEN NULL ELSE lng END,
           updated_at = NOW()
       WHERE id = $4 AND owner_uid = $5
       RETURNING *`,
      [
        updates.status ?? null,
        updates.note ?? null,
        updates.includeLocationConsent ?? null,
        checkInId,
        ownerUid,
      ]
    );
    return res.rows[0] ? this.mapCheckInRow(res.rows[0]) : null;
  }

  async getPublicDisasters(nowMs: number): Promise<DisasterSnapshotData> {
    const nowDate = new Date(nowMs);
    const [hzRes, alRes, ecRes, rdRes] = await Promise.all([
      this.pool.query(
        `SELECT * FROM hazard_zones WHERE expires_at IS NULL OR expires_at > $1`,
        [nowDate]
      ),
      this.pool.query(
        `SELECT * FROM civilian_alerts WHERE expires_at IS NULL OR expires_at > $1 ORDER BY issued_at DESC`,
        [nowDate]
      ),
      this.pool.query(`SELECT * FROM evacuation_centers ORDER BY name ASC`),
      this.pool.query(`SELECT * FROM road_segments`),
    ]);
    return {
      hazards: hzRes.rows.map((r) => ({
        id: r.id,
        name: r.name,
        type: r.type,
        severity: r.severity,
        center: { lat: r.center_lat, lng: r.center_lng },
        radiusMeters: r.radius_meters,
        municipality: r.municipality,
        affectedBarangays: r.affected_barangays,
        description: r.description,
        precautionaryActions: r.precautionary_actions,
        isOfficialAdvisory: r.is_official_advisory,
        provenance: {
          dataOrigin: r.data_origin,
          sourceName: r.source_name,
          sourceUrl: r.source_url,
          advisoryRef: r.advisory_ref,
          issuedAt: new Date(r.issued_at).toISOString(),
          fetchedAt: new Date(r.fetched_at).toISOString(),
          expiresAt: r.expires_at ? new Date(r.expires_at).toISOString() : null,
          verificationStatus: r.verification_status,
        },
      })),
      alerts: alRes.rows.map((r) => ({
        id: r.id,
        sourceAlertId: r.source_alert_id,
        title: r.title,
        message: r.message,
        category: r.category,
        severity: r.severity,
        disasterType: r.disaster_type,
        affectedArea: r.affected_area,
        municipality: r.municipality,
        affectedBarangays: r.affected_barangays,
        center:
          r.center_lat !== null && r.center_lng !== null
            ? { lat: r.center_lat, lng: r.center_lng }
            : null,
        radiusKm: r.radius_km,
        recommendedAction: r.recommended_action,
        isOfficialAdvisory: r.is_official_advisory,
        read: false,
        provenance: {
          dataOrigin: r.data_origin,
          sourceName: r.source_name,
          sourceUrl: r.source_url,
          advisoryRef: r.advisory_ref,
          issuedAt: new Date(r.issued_at).toISOString(),
          fetchedAt: new Date(r.fetched_at).toISOString(),
          expiresAt: r.expires_at ? new Date(r.expires_at).toISOString() : null,
          verificationStatus: r.verification_status,
        },
      })),
      centers: ecRes.rows.map((r) => ({
        id: r.id,
        name: r.name,
        municipality: r.municipality,
        barangay: r.barangay,
        address: r.address,
        lat: r.lat,
        lng: r.lng,
        nearestNodeId: r.nearest_node_id,
        elevationMeters: r.elevation_meters,
        capacity: r.capacity,
        currentOccupancy: r.current_occupancy,
        operationalStatus: r.operational_status,
        lastVerifiedAt: r.last_verified_at
          ? new Date(r.last_verified_at).toISOString()
          : null,
        equippedFor: r.equipped_for,
        facilities: r.facilities,
        accessibility: r.accessibility,
        contactNumber: r.contact_number,
        notes: r.notes,
        provenance: {
          dataOrigin: r.data_origin,
          sourceName: r.source_name,
          sourceUrl: r.source_url,
          issuedAt: new Date(r.issued_at).toISOString(),
          fetchedAt: new Date(r.fetched_at).toISOString(),
          expiresAt: r.expires_at ? new Date(r.expires_at).toISOString() : null,
          verificationStatus: r.verification_status,
        },
      })),
      roads: rdRes.rows.map((r) => ({
        id: r.id,
        name: r.name,
        fromNodeId: r.from_node_id,
        toNodeId: r.to_node_id,
        distanceKm: r.distance_km,
        isBridge: r.is_bridge,
        isElevated: r.is_elevated,
        pavedForWheelchair: r.paved_for_wheelchair,
        status: r.status,
        floodDepthCm: r.flood_depth_cm,
        conditionNote: r.condition_note,
        provenance: {
          dataOrigin: r.data_origin,
          sourceName: r.source_name,
          sourceUrl: r.source_url,
          issuedAt: new Date(r.issued_at).toISOString(),
          fetchedAt: new Date(r.fetched_at).toISOString(),
          expiresAt: r.expires_at ? new Date(r.expires_at).toISOString() : null,
          verificationStatus: r.verification_status,
        },
      })),
    };
  }

  async upsertOfficialDisasters(params: {
    alerts: Record<string, unknown>[];
    hazards: Record<string, unknown>[];
  }): Promise<{ insertedAlertIds: string[] }> {
    const insertedAlertIds: string[] = [];
    for (const al of params.alerts) {
      const prov = (al.provenance || {}) as Record<string, unknown>;
      const center = (al.center || null) as { lat: number; lng: number } | null;
      const res = await this.pool.query(
        `INSERT INTO civilian_alerts
           (id, source_alert_id, title, message, category, severity, disaster_type, affected_area, municipality,
            affected_barangays, center_lat, center_lng, radius_km, recommended_action, is_official_advisory,
            data_origin, source_name, source_url, advisory_ref, issued_at, fetched_at, expires_at, verification_status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
         ON CONFLICT (source_alert_id) DO UPDATE SET
           title = EXCLUDED.title,
           message = EXCLUDED.message,
           severity = EXCLUDED.severity,
           fetched_at = EXCLUDED.fetched_at,
           expires_at = EXCLUDED.expires_at
         RETURNING source_alert_id, (xmax = 0) AS inserted`,
        [
          String(al.id),
          String(al.sourceAlertId),
          String(al.title),
          String(al.message),
          String(al.category),
          String(al.severity),
          String(al.disasterType),
          String(al.affectedArea),
          String(al.municipality),
          JSON.stringify(al.affectedBarangays ?? []),
          center ? center.lat : null,
          center ? center.lng : null,
          al.radiusKm ?? null,
          String(al.recommendedAction),
          Boolean(al.isOfficialAdvisory),
          String(prov.dataOrigin || 'official_api'),
          String(prov.sourceName || 'Official Agency Feed'),
          prov.sourceUrl ? String(prov.sourceUrl) : null,
          prov.advisoryRef ? String(prov.advisoryRef) : null,
          new Date(String(prov.issuedAt)),
          new Date(String(prov.fetchedAt)),
          prov.expiresAt ? new Date(String(prov.expiresAt)) : null,
          String(prov.verificationStatus || 'verified'),
        ]
      );
      if (res.rows[0]?.inserted) {
        insertedAlertIds.push(String(res.rows[0].source_alert_id));
      }
    }

    for (const hz of params.hazards) {
      const prov = (hz.provenance || {}) as Record<string, unknown>;
      const center = hz.center as { lat: number; lng: number };
      await this.pool.query(
        `INSERT INTO hazard_zones
           (id, name, type, severity, center_lat, center_lng, radius_meters, municipality, affected_barangays,
            description, precautionary_actions, is_official_advisory, data_origin, source_name, source_url,
            advisory_ref, issued_at, fetched_at, expires_at, verification_status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11::jsonb,$12,$13,$14,$15,$16,$17,$18,$19,$20)
         ON CONFLICT (id) DO UPDATE SET
           severity = EXCLUDED.severity,
           description = EXCLUDED.description,
           fetched_at = EXCLUDED.fetched_at,
           expires_at = EXCLUDED.expires_at`,
        [
          String(hz.id),
          String(hz.name),
          String(hz.type),
          String(hz.severity),
          center.lat,
          center.lng,
          Number(hz.radiusMeters),
          String(hz.municipality),
          JSON.stringify(hz.affectedBarangays ?? []),
          String(hz.description),
          JSON.stringify(hz.precautionaryActions ?? []),
          Boolean(hz.isOfficialAdvisory),
          String(prov.dataOrigin || 'official_api'),
          String(prov.sourceName || 'Official Agency Feed'),
          prov.sourceUrl ? String(prov.sourceUrl) : null,
          prov.advisoryRef ? String(prov.advisoryRef) : null,
          new Date(String(prov.issuedAt)),
          new Date(String(prov.fetchedAt)),
          prov.expiresAt ? new Date(String(prov.expiresAt)) : null,
          String(prov.verificationStatus || 'verified'),
        ]
      );
    }

    return { insertedAlertIds };
  }

  private mapProfileRow(r: Record<string, unknown>): StoredProfile {
    return {
      uid: String(r.uid),
      fullName: String(r.full_name || ''),
      phone: String(r.phone || ''),
      email: String(r.email || ''),
      homeAddress: String(r.home_address || ''),
      municipality: String(r.municipality || ''),
      barangay: String(r.barangay || ''),
      accessibilityNeeds: (r.accessibility_needs as string[]) || [],
      otherAccessibilityNote: String(r.other_accessibility_note || ''),
      accessibilityPrefs: r.accessibility_prefs as StoredProfile['accessibilityPrefs'],
      updatedAt: new Date(String(r.updated_at)).toISOString(),
    };
  }

  private mapNotificationPrefsRow(r: Record<string, unknown>): StoredNotificationPrefs {
    return {
      criticalSafetyAlertsLocked: true,
      typhoonAlerts: Boolean(r.typhoon_alerts),
      floodWarnings: Boolean(r.flood_warnings),
      earthquakeAlerts: Boolean(r.earthquake_alerts),
      volcanicAdvisories: Boolean(r.volcanic_advisories),
      extremeHeatWarnings: Boolean(r.extreme_heat_warnings),
      evacuationAdvisories: Boolean(r.evacuation_advisories),
      routeSafetyWarnings: Boolean(r.route_safety_warnings),
      allClearAnnouncements: Boolean(r.all_clear_announcements),
      monitoringRadiusKm: Number(r.monitoring_radius_km ?? 10),
    };
  }

  private mapContactRow(r: Record<string, unknown>): StoredContact {
    return {
      id: String(r.id),
      ownerUid: String(r.owner_uid),
      name: String(r.name),
      relationship: String(r.relationship),
      phone: String(r.phone),
      email: r.email ? String(r.email) : null,
      isAppUser: Boolean(r.is_app_user),
      inviteStatus: r.invite_status as StoredContact['inviteStatus'],
      linkedUserUid: r.linked_user_uid ? String(r.linked_user_uid) : null,
      createdAt: new Date(String(r.created_at)).toISOString(),
      updatedAt: new Date(String(r.updated_at)).toISOString(),
    };
  }

  private mapShareRow(
    r: Record<string, unknown>,
    contactIds: string[],
    recipientUids: string[]
  ): StoredShareSession {
    return {
      id: String(r.id),
      ownerUid: String(r.owner_uid),
      active: Boolean(r.active),
      selectedRecipientIds: contactIds,
      acceptedRecipientUids: recipientUids,
      consentConfirmedAt: new Date(String(r.consent_confirmed_at)).toISOString(),
      expiresAt: new Date(String(r.expires_at)).toISOString(),
      revokedAt: r.revoked_at ? new Date(String(r.revoked_at)).toISOString() : null,
      lastSharedPoint:
        r.last_lat !== null && r.last_lng !== null
          ? { lat: Number(r.last_lat), lng: Number(r.last_lng) }
          : null,
      lastSharedAt: r.last_shared_at
        ? new Date(String(r.last_shared_at)).toISOString()
        : null,
      destinationName: r.destination_name ? String(r.destination_name) : null,
    };
  }

  private mapCheckInRow(r: Record<string, unknown>): StoredCheckIn {
    const consent = Boolean(r.include_location_consent);
    return {
      id: String(r.id),
      ownerUid: String(r.owner_uid),
      idempotencyKey: r.idempotency_key ? String(r.idempotency_key) : undefined,
      status: r.status as StoredCheckIn['status'],
      centerId: r.center_id ? String(r.center_id) : null,
      centerName: r.center_name ? String(r.center_name) : null,
      includeLocationConsent: consent,
      location:
        consent && r.lat !== null && r.lng !== null
          ? { lat: Number(r.lat), lng: Number(r.lng) }
          : null,
      note: String(r.note || ''),
      notifiedContactIds: (r.notified_contact_ids as string[]) || [],
      createdAt: new Date(String(r.created_at)).toISOString(),
      updatedAt: new Date(String(r.updated_at)).toISOString(),
    };
  }
}
