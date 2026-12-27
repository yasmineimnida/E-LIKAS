import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { z } from 'zod';
import type { AgencyFeedStatusValue } from './agencyFeedImporter.js';
import {
  isValidExpoPushToken,
  selectLocationRelevantAlertTargets,
  type PushDispatcher,
  type PushDispatchSummary,
  type SafetyAlertPushCandidate,
} from './pushService.js';
import type { AuthUser, CivilianDataStore } from './store.js';

export type { PushDispatchEvent, PushDispatchSummary } from './pushService.js';

export interface CreateAppOptions {
  store: CivilianDataStore;
  verifyBearerToken: (token: string) => Promise<AuthUser | null>;
  nowMs?: () => number;
  dispatchPushNotification?: PushDispatcher;
  getPagasaFeedStatus?: () => AgencyFeedStatusValue;
  geminiApiKey?: string;
  geminiModel?: string;
  corsOrigin?: string;
}

interface AuthedRequest extends Request {
  authUser?: AuthUser;
}

const geoPointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

const profileSchema = z.object({
  fullName: z.string().max(120),
  phone: z.string().max(30),
  email: z.string().max(150).optional().default(''),
  homeAddress: z.string().max(250).optional().default(''),
  municipality: z.string().max(80).default(''),
  barangay: z.string().max(80).default(''),
  accessibilityNeeds: z.array(z.string().max(40)).max(12).default([]),
  otherAccessibilityNote: z.string().max(250).optional().default(''),
  accessibilityPrefs: z
    .object({
      largeText: z.boolean(),
      highContrast: z.boolean(),
      simplifiedNavigation: z.boolean(),
      largeTouchTargets: z.boolean(),
    })
    .default({
      largeText: false,
      highContrast: false,
      simplifiedNavigation: false,
      largeTouchTargets: false,
    }),
});

const contactSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(120),
  relationship: z.string().max(60).default('Family'),
  phone: z.string().min(3).max(30),
  email: z.string().email().nullable().optional().default(null),
  isAppUser: z.boolean().default(false),
});

const inviteResponseSchema = z.object({
  decision: z.enum(['accepted', 'declined']),
});

const createShareSchema = z.object({
  selectedRecipientIds: z.array(z.string().min(1)).min(1).max(10),
  durationHours: z.number().min(1).max(24),
  consentConfirmed: z.literal(true),
  initialPoint: geoPointSchema,
  destinationName: z.string().max(160).nullable().optional().default(null),
});

const updateSharePointSchema = z.object({
  point: geoPointSchema,
  destinationName: z.string().max(160).nullable().optional().default(null),
});

const createCheckInSchema = z.object({
  id: z.string().min(1).max(80),
  status: z.enum(['safe', 'evacuating', 'sheltering', 'need_help']),
  centerId: z.string().max(80).nullable().optional().default(null),
  centerName: z.string().max(160).nullable().optional().default(null),
  includeLocationConsent: z.boolean().default(false),
  location: geoPointSchema.nullable().optional().default(null),
  note: z.string().max(400).optional().default(''),
  notifiedContactIds: z.array(z.string().max(80)).max(15).optional().default([]),
});

const updateCheckInSchema = z.object({
  status: z.enum(['safe', 'evacuating', 'sheltering', 'need_help']).optional(),
  note: z.string().max(400).optional(),
  includeLocationConsent: z.boolean().optional(),
});

const notifPrefsSchema = z.object({
  typhoonAlerts: z.boolean(),
  floodWarnings: z.boolean(),
  earthquakeAlerts: z.boolean(),
  volcanicAdvisories: z.boolean(),
  extremeHeatWarnings: z.boolean(),
  evacuationAdvisories: z.boolean(),
  routeSafetyWarnings: z.boolean(),
  allClearAnnouncements: z.boolean(),
  monitoringRadiusKm: z.number().int().min(1).max(200),
});

const pushTokenSchema = z.object({
  token: z.string().min(8).max(400),
  platform: z.string().min(2).max(32),
});

const deletePushTokenSchema = z.object({
  token: z.string().min(8).max(400),
});

const EMPTY_PUSH_SUMMARY: PushDispatchSummary = {
  submittedTicketCount: 0,
  failedTicketCount: 0,
  ticketIds: [],
  prunedInvalidTokens: [],
  deliveryConfirmed: false,
};

/**
 * Dispatches location-relevant safety alert push notifications to registered Expo tokens
 * while respecting each user's category preferences (keeping critical / evacuation orders locked ON).
 */
export async function dispatchSafetyAlertPush(params: {
  store: CivilianDataStore;
  dispatchPushNotification?: PushDispatcher;
  alert: SafetyAlertPushCandidate;
}): Promise<PushDispatchSummary> {
  if (!params.dispatchPushNotification) {
    return { ...EMPTY_PUSH_SUMMARY };
  }
  const subscribers = await params.store.listAlertSubscribers();
  const targets = selectLocationRelevantAlertTargets(params.alert, subscribers);
  if (targets.tokens.length === 0) {
    return { ...EMPTY_PUSH_SUMMARY };
  }
  return params.dispatchPushNotification({
    recipientUids: targets.recipientUids,
    tokens: targets.tokens,
    title: `[e-Likas ${params.alert.severity.toUpperCase()}] ${params.alert.title}`,
    body: params.alert.recommendedAction || params.alert.message,
    data: {
      type: 'safety_alert',
      sourceAlertId: params.alert.sourceAlertId,
      category: params.alert.category,
      severity: params.alert.severity,
      municipality: params.alert.municipality,
    },
  });
}

export function createCivilianApp(options: CreateAppOptions) {
  const { store, verifyBearerToken } = options;
  const nowMs = options.nowMs ?? (() => Date.now());
  const getPagasaFeedStatus =
    options.getPagasaFeedStatus ?? (() => 'disabled' as AgencyFeedStatusValue);
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: options.corsOrigin || '*' }));
  app.use(express.json({ limit: '256kb' }));

  const requireAuth = async (
    req: AuthedRequest,
    res: Response,
    next: NextFunction
  ) => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing Bearer authentication token.' });
      return;
    }
    const token = authHeader.slice(7).trim();
    try {
      const user = await verifyBearerToken(token);
      if (!user) {
        res.status(401).json({ error: 'Invalid or expired authentication token.' });
        return;
      }
      req.authUser = user;
      await store.ensureProfileExists(user);
      next();
    } catch {
      res.status(401).json({ error: 'Token verification failed.' });
    }
  };

  // Health Check
  app.get('/api/health', (_req, res) => {
    res.json({
      service: 'e-likas-civilian-backend',
      scope: 'civilian-only',
      pagasaCapFeed: getPagasaFeedStatus(),
      timestamp: new Date(nowMs()).toISOString(),
    });
  });

  // Public Read-Only Disaster Snapshot (Guest & Offline-Sync Compatible)
  app.get('/api/disasters/snapshot', async (_req, res) => {
    const t = nowMs();
    const data = await store.getPublicDisasters(t);
    const pagasaCap = getPagasaFeedStatus();
    // Roads-only or shelter-only snapshots must NEVER report a working live hazard feed!
    const liveFeedReachable =
      pagasaCap === 'verified_live' ||
      data.hazards.length > 0 ||
      data.alerts.length > 0;
    res.json({
      ...data,
      fetchedAt: new Date(t).toISOString(),
      liveFeedReachable,
      agencyFeedStatus: {
        pagasaCap,
        phivolcs: 'reference_link_only',
        ndrrmc: 'reference_link_only',
      },
    });
  });

  // Optional Server-Side AI Hazard Interpretation (Secrets kept strictly server-side!)
  app.post('/api/ai/interpret', async (req, res) => {
    const body = req.body as {
      disasterType?: string;
      municipality?: string;
      hazardCount?: number;
      routeSummary?: { destination?: string; distanceKm?: number; riskLevel?: string } | null;
    };
    const disasterType = String(body.disasterType || 'flood');
    const municipality = String(body.municipality || 'Camarines Norte');

    if (options.geminiApiKey) {
      try {
        const model = options.geminiModel || 'gemini-2.5-flash';
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent?key=${encodeURIComponent(options.geminiApiKey)}`;
        const prompt = `You are a cautious civilian disaster safety assistant for ${municipality}, Philippines. Do not fabricate alerts or capacities. Summarize key safety precautions for ${disasterType} given ${body.hazardCount ?? 0} active hazard records and route summary ${JSON.stringify(
          body.routeSummary ?? null
        )}. Return JSON with keys "summary" (string) and "precautions" (array of 3 concise strings).`;
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json' },
          }),
        });
        if (resp.ok) {
          const json = (await resp.json()) as {
            candidates?: { content?: { parts?: { text?: string }[] } }[];
          };
          const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
          if (rawText) {
            const parsed = JSON.parse(rawText) as {
              summary?: string;
              precautions?: string[];
            };
            res.json({
              mode: 'ai_backend',
              providerLabel: `Server Gemini (${model})`,
              summary: parsed.summary || 'Review local advisories and route guidance.',
              precautions: Array.isArray(parsed.precautions)
                ? parsed.precautions.slice(0, 4)
                : [],
              disclaimer:
                'AI-generated interpretation — does not replace official PAGASA, PHIVOLCS, NDRRMC, or local instructions.',
              generatedAt: new Date(nowMs()).toISOString(),
            });
            return;
          }
        }
      } catch {
        // Fall through cleanly to deterministic response below
      }
    }

    res.json({
      mode: 'deterministic_fallback',
      providerLabel: 'Backend Deterministic Guidance (AI API Key Not Configured)',
      summary: `Deterministic guidance for ${disasterType} in ${municipality}: ${body.hazardCount ?? 0} active hazard record(s) loaded.`,
      precautions: [
        'Follow official PAGASA, PHIVOLCS, NDRRMC, and local advisories.',
        'Avoid floodwater, damaged structures, and unverified shortcuts.',
        'Keep emergency kit, water, medications, and charged phone ready.',
      ],
      disclaimer:
        'Automated fallback summary — does not replace official government disaster advisories.',
      generatedAt: new Date(nowMs()).toISOString(),
    });
  });

  // ================= OWNER-ONLY CIVILIAN ACCOUNT ROUTES =================

  app.get('/api/me/account-state', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const t = nowMs();
    const [
      profile,
      contacts,
      incomingInvitations,
      activeShareSession,
      sharedWithMe,
      checkIns,
      notificationPrefs,
    ] = await Promise.all([
      store.getProfile(user.uid),
      store.listContacts(user.uid),
      store.listIncomingInvitations(user),
      store.getActiveShareSession(user.uid, t),
      store.listSharedWithRecipient(user.uid, t),
      store.listCheckIns(user.uid),
      store.getNotificationPrefs(user.uid),
    ]);
    res.json({
      profile,
      contacts,
      incomingInvitations,
      activeShareSession: activeShareSession
        ? { ...activeShareSession, revocationPendingSync: false }
        : null,
      sharedWithMe,
      checkIns,
      notificationPrefs,
      emailVerified: user.emailVerified,
    });
  });

  app.put('/api/me/profile', requireAuth, async (req: AuthedRequest, res) => {
    if ('role' in req.body || 'admin' in req.body || 'isAdmin' in req.body) {
      res.status(400).json({ error: 'Role fields are not supported in civilian-only e-Likas.' });
      return;
    }
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const user = req.authUser!;
    const saved = await store.saveProfile({
      uid: user.uid,
      ...parsed.data,
      email: user.email || parsed.data.email,
      updatedAt: new Date(nowMs()).toISOString(),
    });
    res.json(saved);
  });

  app.get('/api/me/contacts', requireAuth, async (req: AuthedRequest, res) => {
    res.json({ contacts: await store.listContacts(req.authUser!.uid) });
  });

  app.post('/api/me/contacts', requireAuth, async (req: AuthedRequest, res) => {
    const parsed = contactSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    if (parsed.data.isAppUser && !parsed.data.email) {
      res.status(400).json({ error: 'Email is required to invite an app user.' });
      return;
    }
    const now = new Date(nowMs()).toISOString();
    try {
      const saved = await store.upsertContact({
        id: parsed.data.id,
        ownerUid: req.authUser!.uid,
        name: parsed.data.name,
        relationship: parsed.data.relationship,
        phone: parsed.data.phone,
        email: parsed.data.email,
        isAppUser: parsed.data.isAppUser,
        inviteStatus: parsed.data.isAppUser ? 'pending' : 'not_invited',
        linkedUserUid: null,
        createdAt: now,
        updatedAt: now,
      });
      res.status(201).json(saved);
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : 'Forbidden' });
    }
  });

  app.delete('/api/me/contacts/:id', requireAuth, async (req: AuthedRequest, res) => {
    await store.deleteContact(req.authUser!.uid, String(req.params.id));
    res.status(204).send();
  });

  // Recipient-side invitation management (independently authenticated + email-verified recipient ONLY)
  app.get('/api/me/invitations', requireAuth, async (req: AuthedRequest, res) => {
    const invitations = await store.listIncomingInvitations(req.authUser!);
    res.json({
      invitations,
      emailVerified: req.authUser!.emailVerified,
    });
  });

  app.post('/api/me/invitations/:contactId/respond', requireAuth, async (req: AuthedRequest, res) => {
    const parsed = inviteResponseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    try {
      const updated = await store.respondToInvitation(
        req.authUser!,
        String(req.params.contactId),
        parsed.data.decision
      );
      if (!updated) {
        res.status(404).json({ error: 'Invitation not found.' });
        return;
      }
      res.json(updated);
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : 'Forbidden' });
    }
  });

  // Consent-Based Location Sharing (Backend strictly validates accepted invitations!)
  app.post('/api/me/location-shares', requireAuth, async (req: AuthedRequest, res) => {
    const parsed = createShareSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    try {
      const session = await store.createLocationShare({
        ownerUid: req.authUser!.uid,
        selectedRecipientIds: parsed.data.selectedRecipientIds,
        durationHours: parsed.data.durationHours,
        initialPoint: parsed.data.initialPoint,
        destinationName: parsed.data.destinationName,
        nowMs: nowMs(),
      });
      res.status(201).json({ ...session, revocationPendingSync: false });
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : 'Forbidden' });
    }
  });

  app.patch('/api/me/location-shares/:id/location', requireAuth, async (req: AuthedRequest, res) => {
    const parsed = updateSharePointSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const result = await store.updateShareLocation({
      ownerUid: req.authUser!.uid,
      shareId: String(req.params.id),
      point: parsed.data.point,
      destinationName: parsed.data.destinationName,
      nowMs: nowMs(),
    });
    if (!result.ok) {
      res.status(409).json({ error: result.reason });
      return;
    }
    res.status(204).send();
  });

  app.post('/api/me/location-shares/:id/revoke', requireAuth, async (req: AuthedRequest, res) => {
    const revoked = await store.revokeLocationShare(
      req.authUser!.uid,
      String(req.params.id),
      nowMs()
    );
    if (!revoked) {
      res.status(404).json({ error: 'Active share session not found.' });
      return;
    }
    res.json({ revoked: true, revokedAt: new Date(nowMs()).toISOString() });
  });

  app.get('/api/shared-with-me', requireAuth, async (req: AuthedRequest, res) => {
    const shares = await store.listSharedWithRecipient(req.authUser!.uid, nowMs());
    res.json({ shares });
  });

  // Personal Check-Ins (Owner-Only + Separate GPS Consent + Idempotency + Per-Ticket Expo Push Submission)
  app.get('/api/me/check-ins', requireAuth, async (req: AuthedRequest, res) => {
    res.json({ checkIns: await store.listCheckIns(req.authUser!.uid) });
  });

  app.post('/api/me/check-ins', requireAuth, async (req: AuthedRequest, res) => {
    const parsed = createCheckInSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const user = req.authUser!;
    const idemHeader = req.headers['x-idempotency-key'];
    const idempotencyKey =
      typeof idemHeader === 'string' && idemHeader.trim() ? idemHeader.trim() : undefined;
    const now = new Date(nowMs()).toISOString();

    try {
      const { checkIn, deduplicated, acceptedRecipientUids } = await store.createCheckIn({
        id: parsed.data.id,
        ownerUid: user.uid,
        idempotencyKey,
        status: parsed.data.status,
        centerId: parsed.data.centerId,
        centerName: parsed.data.centerName,
        includeLocationConsent: parsed.data.includeLocationConsent,
        location: parsed.data.includeLocationConsent ? parsed.data.location : null,
        note: parsed.data.note,
        notifiedContactIds: parsed.data.notifiedContactIds,
        createdAt: now,
        updatedAt: now,
      });

      let pushSubmission: PushDispatchSummary = { ...EMPTY_PUSH_SUMMARY };
      if (!deduplicated && acceptedRecipientUids.length > 0 && options.dispatchPushNotification) {
        const tokens = await store.getPushTokensForUids(acceptedRecipientUids);
        const ownerProf = await store.getProfile(user.uid);
        if (tokens.length > 0) {
          pushSubmission = await options.dispatchPushNotification({
            recipientUids: acceptedRecipientUids,
            tokens: tokens.map((t) => t.token),
            title: `e-Likas Safety Check-In: ${ownerProf?.fullName || 'Family Member'}`,
            body: `Status updated to ${checkIn.status.toUpperCase()}${
              checkIn.centerName ? ` at ${checkIn.centerName}` : ''
            }.`,
            data: {
              type: 'family_check_in',
              checkInId: checkIn.id,
              status: checkIn.status,
            },
          });
        }
      }

      res.status(deduplicated ? 200 : 201).json({
        checkIn,
        deduplicated,
        notifiedRecipientsCount: pushSubmission.submittedTicketCount,
        pushSubmission: {
          submittedTicketCount: pushSubmission.submittedTicketCount,
          failedTicketCount: pushSubmission.failedTicketCount,
          ticketIds: pushSubmission.ticketIds,
          deliveryConfirmed: false,
        },
      });
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : 'Forbidden' });
    }
  });

  app.patch('/api/me/check-ins/:id', requireAuth, async (req: AuthedRequest, res) => {
    const parsed = updateCheckInSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const updated = await store.updateCheckIn(
      req.authUser!.uid,
      String(req.params.id),
      parsed.data
    );
    if (!updated) {
      res.status(404).json({ error: 'Check-in not found.' });
      return;
    }
    res.json(updated);
  });

  // Notification Preferences & Expo Push Token Lifecycle (Register + Logout Cleanup)
  app.put('/api/me/notification-preferences', requireAuth, async (req: AuthedRequest, res) => {
    const parsed = notifPrefsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const saved = await store.saveNotificationPrefs(req.authUser!.uid, {
      ...parsed.data,
      criticalSafetyAlertsLocked: true,
    });
    res.json(saved);
  });

  app.post('/api/me/push-tokens', requireAuth, async (req: AuthedRequest, res) => {
    const parsed = pushTokenSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    if (!isValidExpoPushToken(parsed.data.token)) {
      res.status(400).json({
        error:
          'Only valid Expo push tokens (ExponentPushToken[...] or ExpoPushToken[...]) are accepted; raw native device tokens are incompatible with the Expo Push API.',
      });
      return;
    }
    await store.registerPushToken({
      ownerUid: req.authUser!.uid,
      token: parsed.data.token.trim(),
      platform: parsed.data.platform,
      updatedAt: new Date(nowMs()).toISOString(),
    });
    res.status(201).json({ registered: true });
  });

  app.delete('/api/me/push-tokens', requireAuth, async (req: AuthedRequest, res) => {
    const parsed = deletePushTokenSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    await store.deletePushToken(req.authUser!.uid, parsed.data.token.trim());
    res.status(204).send();
  });

  return app;
}
