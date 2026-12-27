import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Badge, SafetyDisclaimerCard, SectionCard } from '../../components/CommonUI';
import { useELikas } from '../../context/ELikasContext';
import { COLORS, RADIUS, scaledFont, SPACING } from '../../theme/tokens';

const DURATION_OPTIONS = [1, 4, 12, 24];

/**
 * Screen 13: Family & Consent-Based Location Sharing Screen
 * - Sharing is OFF by default.
 * - Live in-app GPS sharing requires: signed-in account, real device GPS,
 *   selected contacts whose invitation was independently ACCEPTED by the recipient,
 *   explicit consent confirmation, and bounded expiration with instant revocation.
 * - Includes recipient UI to accept/decline incoming invitations and view locations shared with you.
 * - Includes manual SMS composition with honest outcome statuses (never claims delivery).
 */
export default function FamilyLocationSharingScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 920;

  const {
    authSession,
    backendConfigured,
    dataSourceMode,
    profile,
    contacts,
    incomingInvitations,
    shareSession,
    sharedWithMe,
    contactLogs,
    currentLocation,
    isLiveGpsWatchActive,
    addEmergencyContact,
    removeEmergencyContact,
    respondToIncomingInvitation,
    refreshSharedWithMe,
    startConsentLocationShare,
    stopAndRevokeLocationShare,
    composeSmsLocationUpdate,
    sendVerificationEmail,
    refreshEmailVerification,
  } = useELikas();

  const prefs = profile.accessibilityPrefs;

  // Add contact form
  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [isAppUser, setIsAppUser] = useState(false);

  // Consent live sharing state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [durationHours, setDurationHours] = useState(4);
  const [consentChecked, setConsentChecked] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);

  // Manual SMS state
  const [smsRecipientIds, setSmsRecipientIds] = useState<string[]>([]);
  const [smsIncludeCoords, setSmsIncludeCoords] = useState(false);
  const [smsNote, setSmsNote] = useState('');

  const acceptedAppContacts = contacts.filter(
    (c) => c.isAppUser && c.inviteStatus === 'accepted' && Boolean(c.linkedUserUid)
  );

  const handleAddContact = async () => {
    if (!name.trim() || !phone.trim()) return;
    if (isAppUser && !email.trim()) {
      setShareError(
        'Enter the contact’s email address so the backend can send a verifiable invitation to their account.'
      );
      return;
    }
    setShareError(null);
    await addEmergencyContact({
      name,
      relationship,
      phone,
      email: isAppUser ? email : undefined,
      isAppUser,
    });
    setName('');
    setRelationship('');
    setPhone('');
    setEmail('');
  };

  const handleStartLiveShare = async () => {
    setShareError(null);
    try {
      await startConsentLocationShare({
        selectedRecipientIds: selectedIds,
        durationHours,
        consentConfirmed: consentChecked,
      });
    } catch (err) {
      setShareError(err instanceof Error ? err.message : 'Unable to start live sharing.');
    }
  };

  const toggleId = (list: string[], id: string, setter: (v: string[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[styles.content, isWide && styles.contentWide]}
    >
      {/* Active Live GPS Share Status Card */}
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
        <View style={styles.rowBetween}>
          <Text style={[styles.cardTitle, { fontSize: scaledFont(16, prefs) }]}>
            Consent-Based Live GPS Sharing
          </Text>
          <Badge
            label={
              shareSession?.active
                ? isLiveGpsWatchActive
                  ? 'LIVE GPS ACTIVE'
                  : 'SESSION ACTIVE'
                : shareSession?.revocationPendingSync
                ? 'STOPPED (REVOKE PENDING SYNC)'
                : 'SHARING OFF'
            }
            color={
              shareSession?.active
                ? COLORS.safe
                : shareSession?.revocationPendingSync
                ? COLORS.warning
                : COLORS.textSecondary
            }
            bg={
              shareSession?.active
                ? COLORS.safeBg
                : shareSession?.revocationPendingSync
                ? COLORS.warningBg
                : COLORS.surfaceMuted
            }
          />
        </View>

        <Text style={styles.subText}>
          Location sharing is strictly OFF by default, civilian-to-civilian only, and never shared with administrative or responder accounts. Live GPS sharing requires signing in, an accepted invitation from the recipient, real device GPS, explicit consent, and an expiration limit.
        </Text>

        {shareSession?.revocationPendingSync && (
          <View style={styles.warnBox}>
            <Text style={styles.warnText}>
              Local GPS updates have stopped immediately, but server-side revocation is pending sync until internet connectivity returns. Recipients may still see your last previously synced point until synced.
            </Text>
          </View>
        )}

        {shareError && (
          <View style={styles.errBox}>
            <Text style={styles.errText}>{shareError}</Text>
          </View>
        )}

        {shareSession?.active ? (
          <View style={styles.activeShareBox}>
            <Text style={styles.activeShareText}>
              Authorized recipients: {shareSession.selectedRecipientIds.length} accepted contact(s)
              {'\n'}Expires automatically: {new Date(shareSession.expiresAt).toLocaleString()}
              {shareSession.lastSharedPoint
                ? `\nLast synced GPS: ${shareSession.lastSharedPoint.lat.toFixed(5)}, ${shareSession.lastSharedPoint.lng.toFixed(5)}`
                : ''}
            </Text>
            <TouchableOpacity
              style={styles.revokeBtn}
              onPress={stopAndRevokeLocationShare}
            >
              <Ionicons name="stop-circle" size={18} color="#FFFFFF" />
              <Text style={styles.btnText}>Stop Sharing &amp; Revoke Access Immediately</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {authSession.mode !== 'authenticated' ? (
              <View style={styles.infoBox}>
                <Text style={styles.subText}>
                  Sign in to a civilian account to use live in-app family location sharing. Guests can still compose manual SMS updates below.
                </Text>
                <TouchableOpacity
                  style={styles.smallNavyBtn}
                  onPress={() => router.push('/login')}
                >
                  <Text style={styles.btnText}>Sign In</Text>
                </TouchableOpacity>
              </View>
            ) : !backendConfigured ? (
              <View style={styles.infoBox}>
                <Text style={styles.subText}>
                  Configure EXPO_PUBLIC_API_BASE_URL to enable backend-enforced recipient invitations and live GPS sharing.
                </Text>
              </View>
            ) : dataSourceMode === 'demo' ? (
              <View style={styles.infoBox}>
                <Text style={styles.subText}>
                  Live GPS sharing is disabled in Isolated Demonstration Mode so sample coordinates are never transmitted.
                </Text>
              </View>
            ) : (
              <>
                <Text style={styles.label}>
                  1. Select Accepted e-Likas Contacts ({acceptedAppContacts.length} eligible)
                </Text>
                {acceptedAppContacts.length === 0 ? (
                  <Text style={styles.subText}>
                    No contacts have accepted an in-app invitation yet. Invite a family member below; they must accept from their own signed-in account.
                  </Text>
                ) : (
                  <View style={styles.chipWrap}>
                    {acceptedAppContacts.map((ct) => {
                      const on = selectedIds.includes(ct.id);
                      return (
                        <TouchableOpacity
                          key={ct.id}
                          style={[styles.selChip, on && styles.selChipOn]}
                          onPress={() => toggleId(selectedIds, ct.id, setSelectedIds)}
                        >
                          <Text style={[styles.selChipText, on && { color: '#FFFFFF' }]}>
                            {on ? '✓ ' : ''}
                            {ct.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                <Text style={styles.label}>2. Automatic Expiration Duration</Text>
                <View style={styles.rowGap}>
                  {DURATION_OPTIONS.map((hrs) => (
                    <TouchableOpacity
                      key={hrs}
                      style={[styles.selChip, durationHours === hrs && styles.selChipOn]}
                      onPress={() => setDurationHours(hrs)}
                    >
                      <Text
                        style={[
                          styles.selChipText,
                          durationHours === hrs && { color: '#FFFFFF' },
                        ]}
                      >
                        {hrs}h
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <TouchableOpacity
                  style={styles.consentRow}
                  onPress={() => setConsentChecked((v) => !v)}
                >
                  <Ionicons
                    name={consentChecked ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={COLORS.safe}
                  />
                  <Text style={styles.consentText}>
                    I explicitly consent to share my real device GPS location with the selected accepted recipient(s) for {durationHours} hour(s).
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.startShareBtn,
                    (!consentChecked || selectedIds.length === 0 || currentLocation?.source !== 'gps') && {
                      opacity: 0.55,
                    },
                  ]}
                  onPress={handleStartLiveShare}
                >
                  <Ionicons name="radio" size={18} color="#FFFFFF" />
                  <Text style={styles.btnText}>Start Timed Live GPS Sharing</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        )}
      </SectionCard>

      {/* Incoming Invitations & Locations Shared With Me (Recipient View) */}
      {authSession.mode === 'authenticated' && (
        <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
          <View style={styles.rowBetween}>
            <Text style={[styles.cardTitle, { fontSize: scaledFont(15, prefs) }]}>
              Family Invitations &amp; Shared With Me
            </Text>
            <TouchableOpacity style={styles.outlineBtn} onPress={refreshSharedWithMe}>
              <Text style={styles.outlineBtnText}>Refresh</Text>
            </TouchableOpacity>
          </View>

          {!authSession.emailVerified && (
            <View style={styles.warnBox}>
              <Text style={styles.warnText}>
                Email verification required: Your account email ({authSession.email}) is unverified. Verify your email before receiving or accepting email-matched family location sharing invitations.
              </Text>
              <View style={[styles.rowGap, { marginTop: 8 }]}>
                <TouchableOpacity
                  style={styles.smallNavyBtn}
                  onPress={() => {
                    sendVerificationEmail().catch(() => {});
                  }}
                >
                  <Text style={styles.btnText}>Send Verification Email</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.outlineBtn}
                  onPress={() => {
                    refreshEmailVerification().catch(() => {});
                  }}
                >
                  <Text style={styles.outlineBtnText}>Refresh Verification Status</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {incomingInvitations.length === 0 ? (
            <Text style={styles.subText}>No incoming family invitations.</Text>
          ) : (
            incomingInvitations.map((inv) => (
              <View key={inv.contactId} style={styles.rowCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>
                    {inv.ownerName} ({inv.relationship})
                  </Text>
                  <Text style={styles.subText}>
                    Status: {inv.inviteStatus.toUpperCase()}
                  </Text>
                </View>
                {inv.inviteStatus === 'pending' && (
                  <View style={styles.rowGap}>
                    <TouchableOpacity
                      style={[styles.smallBtn, { backgroundColor: COLORS.safe }]}
                      onPress={() =>
                        respondToIncomingInvitation(inv.contactId, 'accepted').catch((e) =>
                          setShareError(e instanceof Error ? e.message : 'Failed')
                        )
                      }
                    >
                      <Text style={styles.btnText}>Accept</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.smallBtn, { backgroundColor: COLORS.danger }]}
                      onPress={() =>
                        respondToIncomingInvitation(inv.contactId, 'declined').catch((e) =>
                          setShareError(e instanceof Error ? e.message : 'Failed')
                        )
                      }
                    >
                      <Text style={styles.btnText}>Decline</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ))
          )}

          {sharedWithMe.length > 0 && (
            <View style={{ gap: 6 }}>
              <Text style={styles.label}>Active Locations Shared With You</Text>
              {sharedWithMe.map((sh) => (
                <View key={sh.shareId} style={styles.rowCard}>
                  <Ionicons name="navigate-circle" size={20} color={COLORS.safe} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>{sh.ownerName}</Text>
                    <Text style={styles.subText}>
                      {sh.lastSharedPoint
                        ? `GPS: ${sh.lastSharedPoint.lat.toFixed(5)}, ${sh.lastSharedPoint.lng.toFixed(5)}`
                        : 'Waiting for GPS update'}
                      {sh.destinationName ? ` • Dest: ${sh.destinationName}` : ''}
                      {'\n'}Expires: {new Date(sh.expiresAt).toLocaleTimeString()}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </SectionCard>
      )}

      {/* Personal Emergency Contacts Manager */}
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
        <Text style={[styles.cardTitle, { fontSize: scaledFont(15, prefs) }]}>
          My Emergency Contacts ({contacts.length})
        </Text>
        {contacts.length === 0 ? (
          <Text style={styles.subText}>
            No emergency contacts added yet. Add trusted family members below.
          </Text>
        ) : (
          contacts.map((ct) => (
            <View key={ct.id} style={styles.rowCard}>
              <Ionicons
                name={ct.isAppUser ? 'phone-portrait' : 'chatbubble-ellipses'}
                size={18}
                color={ct.inviteStatus === 'accepted' ? COLORS.safe : COLORS.info}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>
                  {ct.name} ({ct.relationship})
                </Text>
                <Text style={styles.subText}>
                  {ct.phone}
                  {ct.email ? ` • ${ct.email}` : ''} •{' '}
                  {ct.isAppUser
                    ? `App Invite: ${ct.inviteStatus.toUpperCase()}`
                    : 'SMS Contact Only'}
                </Text>
              </View>
              <TouchableOpacity onPress={() => removeEmergencyContact(ct.id)}>
                <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
              </TouchableOpacity>
            </View>
          ))
        )}

        <View style={styles.addBox}>
          <Text style={styles.label}>Add Family / Emergency Contact</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Contact Name *"
          />
          <View style={styles.rowGap}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={relationship}
              onChangeText={setRelationship}
              placeholder="Relationship"
            />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={phone}
              onChangeText={setPhone}
              placeholder="Phone Number *"
              keyboardType="phone-pad"
            />
          </View>
          <TouchableOpacity
            style={styles.consentRow}
            onPress={() => setIsAppUser((v) => !v)}
          >
            <Ionicons
              name={isAppUser ? 'checkbox' : 'square-outline'}
              size={18}
              color={COLORS.info}
            />
            <Text style={styles.subText}>
              Invite as e-Likas App User (recipient must sign in &amp; accept invitation)
            </Text>
          </TouchableOpacity>
          {isAppUser && (
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="Contact's e-Likas Email Address *"
            />
          )}
          <TouchableOpacity style={styles.smallNavyBtn} onPress={handleAddContact}>
            <Text style={styles.btnText}>+ Save Emergency Contact</Text>
          </TouchableOpacity>
        </View>
      </SectionCard>

      {/* Manual SMS Composition (Works for Guests & Non-App Contacts) */}
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
        <Text style={[styles.cardTitle, { fontSize: scaledFont(15, prefs) }]}>
          Manual SMS Safety Update (When Supported)
        </Text>
        <Text style={styles.subText}>
          Opens your device SMS composer so you stay in control. e-Likas reports composer opened, cancelled, or unavailable — never claiming carrier delivery.
        </Text>
        <View style={styles.chipWrap}>
          {contacts.map((ct) => {
            const on = smsRecipientIds.includes(ct.id);
            return (
              <TouchableOpacity
                key={ct.id}
                style={[styles.selChip, on && styles.selChipOn]}
                onPress={() => toggleId(smsRecipientIds, ct.id, setSmsRecipientIds)}
              >
                <Text style={[styles.selChipText, on && { color: '#FFFFFF' }]}>
                  {on ? '✓ ' : ''}
                  {ct.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <TouchableOpacity
          style={styles.consentRow}
          onPress={() => setSmsIncludeCoords((v) => !v)}
        >
          <Ionicons
            name={smsIncludeCoords ? 'checkbox' : 'square-outline'}
            size={18}
            color={COLORS.info}
          />
          <Text style={styles.subText}>
            Explicitly include current coordinates in SMS draft
          </Text>
        </TouchableOpacity>
        <TextInput
          style={styles.input}
          value={smsNote}
          onChangeText={setSmsNote}
          placeholder="Optional note (e.g., Moving to Lag-on Hub)"
        />
        <TouchableOpacity
          style={[styles.smallNavyBtn, { backgroundColor: COLORS.info }]}
          onPress={() =>
            composeSmsLocationUpdate({
              recipientIds: smsRecipientIds,
              statusLabel: 'Evacuation Status Update',
              includeCoordinates: smsIncludeCoords,
              note: smsNote,
            })
          }
        >
          <Text style={styles.btnText}>Open SMS Composer</Text>
        </TouchableOpacity>

        {contactLogs.length > 0 && (
          <View style={styles.logBox}>
            <Text style={styles.label}>Recent Sharing &amp; SMS Outcomes</Text>
            {contactLogs.slice(0, 5).map((log) => (
              <View key={log.id} style={styles.logRow}>
                <Text style={styles.logTitle}>
                  {log.contactName} • {log.outcome.replace(/_/g, ' ').toUpperCase()}
                </Text>
                <Text style={styles.subText}>{log.summary}</Text>
              </View>
            ))}
          </View>
        )}
      </SectionCard>

      <SafetyDisclaimerCard accessibilityPrefs={prefs} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.md, paddingBottom: 36, gap: 12 },
  contentWide: { maxWidth: 1000, width: '100%', alignSelf: 'center', padding: SPACING.lg },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  cardTitle: { fontWeight: '900', color: COLORS.textPrimary },
  subText: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 17 },
  label: { fontSize: 12, fontWeight: '800', color: COLORS.textPrimary },
  warnBox: {
    backgroundColor: COLORS.warningBg,
    borderColor: COLORS.warningBorder,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  warnText: { fontSize: 12, color: '#92400E', fontWeight: '700' },
  errBox: {
    backgroundColor: COLORS.dangerBg,
    borderColor: COLORS.dangerBorder,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  errText: { fontSize: 12, color: COLORS.danger, fontWeight: '700' },
  infoBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 8,
  },
  activeShareBox: {
    backgroundColor: COLORS.safeBg,
    borderColor: COLORS.safeBorder,
    borderWidth: 1.5,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 10,
  },
  activeShareText: { fontSize: 12, color: COLORS.textPrimary, lineHeight: 18, fontWeight: '600' },
  revokeBtn: {
    backgroundColor: COLORS.danger,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  startShareBtn: {
    backgroundColor: COLORS.safe,
    paddingVertical: 13,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  smallNavyBtn: {
    backgroundColor: COLORS.navy900,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  smallBtn: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: RADIUS.sm },
  btnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  outlineBtn: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
  },
  outlineBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.navy900 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  selChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
  },
  selChipOn: { backgroundColor: COLORS.navy900, borderColor: COLORS.navy900 },
  selChipText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  consentRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  consentText: { flex: 1, fontSize: 12, color: COLORS.textPrimary, lineHeight: 17 },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surfaceMuted,
    padding: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  itemTitle: { fontSize: 13, fontWeight: '800', color: COLORS.textPrimary },
  addBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
  },
  logBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  logRow: { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 6 },
  logTitle: { fontSize: 11, fontWeight: '800', color: COLORS.navy900 },
});
