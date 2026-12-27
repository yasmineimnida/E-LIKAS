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
import { COLORS, RADIUS, scaledFont, SPACING, touchMinHeight } from '../../theme/tokens';

const DURATION_OPTIONS = [1, 4, 12, 24];

/**
 * Screen 13: Family & Consent-Based Location Sharing
 * - Sharing is OFF by default.
 * - Requires signed-in account, verified recipient acceptance, real device GPS,
 *   explicit consent, and bounded duration with instant revocation.
 * - No real sharing or SMS actions fire during Demo mode.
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
  const minH = touchMinHeight(prefs);

  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [isAppUser, setIsAppUser] = useState(false);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [durationHours, setDurationHours] = useState(4);
  const [consentChecked, setConsentChecked] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);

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
        'Enter the contact’s email address so they can receive and accept your invitation.'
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
      showsVerticalScrollIndicator={false}
    >
      {/* Consent-Based Live GPS Sharing */}
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 12 }}>
        <View style={styles.rowBetween}>
          <Text style={[styles.cardTitle, { fontSize: scaledFont(17, prefs) }]}>
            Live location sharing
          </Text>
          <Badge
            label={
              shareSession?.active
                ? isLiveGpsWatchActive
                  ? 'Sharing live'
                  : 'Session active'
                : shareSession?.revocationPendingSync
                ? 'Revoke pending sync'
                : 'Off'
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
          Off by default and private to family members who accept your invitation. Requires real device GPS, your confirmation, and an automatic time limit.
        </Text>

        {shareSession?.revocationPendingSync && (
          <View style={styles.warnBox}>
            <Text style={styles.warnText}>
              Local GPS updates have stopped. Server revocation will finish automatically once your connection returns.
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
              Shared with {shareSession.selectedRecipientIds.length} accepted contact(s)
              {'\n'}Ends automatically at {new Date(shareSession.expiresAt).toLocaleTimeString()}
              {shareSession.lastSharedPoint
                ? `\nLast synced GPS: ${shareSession.lastSharedPoint.lat.toFixed(5)}, ${shareSession.lastSharedPoint.lng.toFixed(5)}`
                : ''}
            </Text>
            <TouchableOpacity
              style={[styles.revokeBtn, { minHeight: minH }]}
              onPress={stopAndRevokeLocationShare}
            >
              <Ionicons name="stop-circle-outline" size={19} color="#FFFFFF" />
              <Text style={styles.btnText}>Stop sharing &amp; revoke access</Text>
            </TouchableOpacity>
          </View>
        ) : dataSourceMode === 'demo' ? (
          <View style={styles.infoBox}>
            <Text style={styles.label}>Practice-only preview</Text>
            <Text style={styles.subText}>
              Live location sharing and SMS messages are not sent while viewing sample data. Use Exit above to share with real contacts.
            </Text>
          </View>
        ) : authSession.mode !== 'authenticated' ? (
          <View style={styles.infoBox}>
            <Text style={styles.subText}>
              Sign in to share your live location in-app with trusted family members. You can still prepare manual SMS updates below.
            </Text>
            <TouchableOpacity
              style={[styles.primaryBtn, { minHeight: minH }]}
              onPress={() => router.push('/login')}
            >
              <Text style={styles.btnText}>Sign in</Text>
            </TouchableOpacity>
          </View>
        ) : !backendConfigured ? (
          <View style={styles.infoBox}>
            <Text style={styles.subText}>
              In-app live location sharing is unavailable on this build. You can still send manual SMS updates below.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            <Text style={styles.label}>
              1. Choose accepted contacts ({acceptedAppContacts.length} ready)
            </Text>
            {acceptedAppContacts.length === 0 ? (
              <Text style={styles.subText}>
                Invite a family member below. They must sign in with a verified email and accept before live sharing can begin.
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
                      <Text style={[styles.selChipText, on && styles.selChipTextOn]}>
                        {ct.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <Text style={styles.label}>2. Duration</Text>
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
                      durationHours === hrs && styles.selChipTextOn,
                    ]}
                  >
                    {hrs} {hrs === 1 ? 'hour' : 'hours'}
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
                size={22}
                color={COLORS.primary}
              />
              <Text style={styles.consentText}>
                I confirm sharing my live device GPS with the selected contact(s) for {durationHours}{' '}
                {durationHours === 1 ? 'hour' : 'hours'}.
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.primaryBtn,
                { minHeight: minH },
                (!consentChecked ||
                  selectedIds.length === 0 ||
                  currentLocation?.source !== 'gps') && { opacity: 0.5 },
              ]}
              onPress={handleStartLiveShare}
            >
              <Ionicons name="radio-outline" size={18} color="#FFFFFF" />
              <Text style={styles.btnText}>Start live GPS sharing</Text>
            </TouchableOpacity>
          </View>
        )}
      </SectionCard>

      {/* Incoming Invitations & Locations Shared With Me */}
      {authSession.mode === 'authenticated' && (
        <SectionCard accessibilityPrefs={prefs} style={{ gap: 12 }}>
          <View style={styles.rowBetween}>
            <Text style={[styles.cardTitle, { fontSize: scaledFont(16, prefs) }]}>
              Invitations &amp; shared with me
            </Text>
            <TouchableOpacity style={styles.outlineBtn} onPress={refreshSharedWithMe}>
              <Text style={styles.outlineBtnText}>Refresh</Text>
            </TouchableOpacity>
          </View>

          {!authSession.emailVerified && (
            <View style={styles.warnBox}>
              <Text style={styles.warnText}>
                Verify your email ({authSession.email}) before receiving or accepting family invitations.
              </Text>
              <View style={[styles.rowGap, { marginTop: 10 }]}>
                <TouchableOpacity
                  style={styles.primarySmallBtn}
                  onPress={() => {
                    sendVerificationEmail().catch(() => {});
                  }}
                >
                  <Text style={styles.btnText}>Send verification email</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.outlineBtn}
                  onPress={() => {
                    refreshEmailVerification().catch(() => {});
                  }}
                >
                  <Text style={styles.outlineBtnText}>Refresh status</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {incomingInvitations.length === 0 ? (
            <Text style={styles.subText}>No incoming invitations right now.</Text>
          ) : (
            incomingInvitations.map((inv) => (
              <View key={inv.contactId} style={styles.rowCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>
                    {inv.ownerName} ({inv.relationship})
                  </Text>
                  <Text style={styles.subText}>Status: {inv.inviteStatus}</Text>
                </View>
                {inv.inviteStatus === 'pending' && (
                  <View style={styles.rowGap}>
                    <TouchableOpacity
                      style={styles.primarySmallBtn}
                      onPress={() =>
                        respondToIncomingInvitation(inv.contactId, 'accepted').catch((e) =>
                          setShareError(e instanceof Error ? e.message : 'Unable to accept.')
                        )
                      }
                    >
                      <Text style={styles.btnText}>Accept</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.dangerSmallBtn}
                      onPress={() =>
                        respondToIncomingInvitation(inv.contactId, 'declined').catch((e) =>
                          setShareError(e instanceof Error ? e.message : 'Unable to decline.')
                        )
                      }
                    >
                      <Text style={styles.dangerSmallText}>Decline</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ))
          )}

          {sharedWithMe.length > 0 && (
            <View style={{ gap: 8 }}>
              <Text style={styles.label}>Shared with you now</Text>
              {sharedWithMe.map((sh) => (
                <View key={sh.shareId} style={styles.rowCard}>
                  <Ionicons name="navigate-circle-outline" size={22} color={COLORS.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>{sh.ownerName}</Text>
                    <Text style={styles.subText}>
                      {sh.lastSharedPoint
                        ? `GPS: ${sh.lastSharedPoint.lat.toFixed(5)}, ${sh.lastSharedPoint.lng.toFixed(5)}`
                        : 'Waiting for GPS update'}
                      {sh.destinationName ? ` · Destination: ${sh.destinationName}` : ''}
                      {'\n'}Ends at {new Date(sh.expiresAt).toLocaleTimeString()}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </SectionCard>
      )}

      {/* Personal Emergency Contacts + Manual SMS (Split on wide web) */}
      <View style={[styles.twoCol, isWide && styles.twoColWide]}>
        <SectionCard
          accessibilityPrefs={prefs}
          style={isWide ? { flex: 1, gap: 12 } : { gap: 12 }}
        >
          <Text style={[styles.cardTitle, { fontSize: scaledFont(16, prefs) }]}>
            Emergency contacts ({contacts.length})
          </Text>

          {contacts.length === 0 ? (
            <Text style={styles.subText}>
              Add family members or trusted contacts for check-ins and optional location sharing.
            </Text>
          ) : (
            contacts.map((ct) => (
              <View key={ct.id} style={styles.rowCard}>
                <Ionicons
                  name={ct.isAppUser ? 'phone-portrait-outline' : 'chatbubble-outline'}
                  size={19}
                  color={ct.inviteStatus === 'accepted' ? COLORS.primary : COLORS.textSecondary}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>
                    {ct.name} ({ct.relationship})
                  </Text>
                  <Text style={styles.subText}>
                    {ct.phone}
                    {ct.email ? ` · ${ct.email}` : ''} ·{' '}
                    {ct.isAppUser ? `Invite ${ct.inviteStatus}` : 'SMS contact'}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.trashBtn}
                  onPress={() => removeEmergencyContact(ct.id)}
                  accessibilityLabel={`Remove ${ct.name}`}
                >
                  <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                </TouchableOpacity>
              </View>
            ))
          )}

          <View style={styles.addBox}>
            <Text style={styles.label}>Add a contact</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Full name"
              placeholderTextColor={COLORS.textMuted}
            />
            <View style={styles.rowGap}>
              <TextInput
                style={[styles.input, { flex: 1, minWidth: 120 }]}
                value={relationship}
                onChangeText={setRelationship}
                placeholder="Relationship"
                placeholderTextColor={COLORS.textMuted}
              />
              <TextInput
                style={[styles.input, { flex: 1, minWidth: 130 }]}
                value={phone}
                onChangeText={setPhone}
                placeholder="Phone number"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="phone-pad"
              />
            </View>
            <TouchableOpacity
              style={styles.consentRow}
              onPress={() => setIsAppUser((v) => !v)}
            >
              <Ionicons
                name={isAppUser ? 'checkbox' : 'square-outline'}
                size={20}
                color={COLORS.primary}
              />
              <Text style={styles.subText}>
                Invite to e-Likas app (they must accept from their account)
              </Text>
            </TouchableOpacity>
            {isAppUser && (
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="Contact email address"
                placeholderTextColor={COLORS.textMuted}
              />
            )}
            <TouchableOpacity
              style={[styles.primaryBtn, { minHeight: minH }]}
              onPress={handleAddContact}
            >
              <Text style={styles.btnText}>Save contact</Text>
            </TouchableOpacity>
          </View>
        </SectionCard>

        {/* Manual SMS Safety Update */}
        <SectionCard
          accessibilityPrefs={prefs}
          style={isWide ? { flex: 1, gap: 12 } : { gap: 12 }}
        >
          <Text style={[styles.cardTitle, { fontSize: scaledFont(16, prefs) }]}>
            Manual SMS update
          </Text>
          <Text style={styles.subText}>
            Opens your device SMS composer so you choose what to send. Carrier delivery is handled by your mobile network.
          </Text>

          {contacts.length > 0 && (
            <View style={styles.chipWrap}>
              {contacts.map((ct) => {
                const on = smsRecipientIds.includes(ct.id);
                return (
                  <TouchableOpacity
                    key={ct.id}
                    style={[styles.selChip, on && styles.selChipOn]}
                    onPress={() => toggleId(smsRecipientIds, ct.id, setSmsRecipientIds)}
                  >
                    <Text style={[styles.selChipText, on && styles.selChipTextOn]}>
                      {ct.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <TouchableOpacity
            style={styles.consentRow}
            onPress={() => setSmsIncludeCoords((v) => !v)}
          >
            <Ionicons
              name={smsIncludeCoords ? 'checkbox' : 'square-outline'}
              size={20}
              color={COLORS.primary}
            />
            <Text style={styles.subText}>Include current coordinates in SMS draft</Text>
          </TouchableOpacity>

          <TextInput
            style={styles.input}
            value={smsNote}
            onChangeText={setSmsNote}
            placeholder="Optional note (e.g., Heading to Lag-on Hub)"
            placeholderTextColor={COLORS.textMuted}
          />

          <TouchableOpacity
            style={[
              styles.secondaryBtn,
              { minHeight: minH },
              dataSourceMode === 'demo' && { opacity: 0.55 },
            ]}
            onPress={() =>
              composeSmsLocationUpdate({
                recipientIds: smsRecipientIds,
                statusLabel: 'Evacuation update',
                includeCoordinates: smsIncludeCoords,
                note: smsNote,
              })
            }
          >
            <Ionicons name="chatbubble-ellipses-outline" size={18} color={COLORS.textPrimary} />
            <Text style={styles.secondaryBtnText}>Open SMS composer</Text>
          </TouchableOpacity>

          {contactLogs.length > 0 && (
            <View style={styles.logBox}>
              <Text style={styles.label}>Recent activity</Text>
              {contactLogs.slice(0, 4).map((log) => (
                <View key={log.id} style={styles.logRow}>
                  <Text style={styles.logTitle}>
                    {log.contactName} · {log.outcome.replace(/_/g, ' ')}
                  </Text>
                  <Text style={styles.subText}>{log.summary}</Text>
                </View>
              ))}
            </View>
          )}
        </SectionCard>
      </View>

      <SafetyDisclaimerCard accessibilityPrefs={prefs} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.lg, paddingBottom: 36, gap: 14 },
  contentWide: { maxWidth: 1080, width: '100%', alignSelf: 'center', padding: SPACING.xxl },
  twoCol: { gap: 14 },
  twoColWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  cardTitle: { fontWeight: '700', color: COLORS.textPrimary },
  subText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  warnBox: {
    backgroundColor: COLORS.warningBg,
    borderRadius: RADIUS.md,
    padding: 12,
  },
  warnText: { fontSize: 13, color: '#7C2D12', lineHeight: 18 },
  errBox: {
    backgroundColor: COLORS.dangerBg,
    borderRadius: RADIUS.md,
    padding: 12,
  },
  errText: { fontSize: 13, color: COLORS.danger, fontWeight: '600' },
  infoBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 14,
    gap: 10,
  },
  activeShareBox: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: RADIUS.md,
    padding: 14,
    gap: 12,
  },
  activeShareText: { fontSize: 13, color: COLORS.textPrimary, lineHeight: 20 },
  revokeBtn: {
    backgroundColor: COLORS.danger,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  primaryBtn: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  secondaryBtn: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  secondaryBtnText: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '600' },
  primarySmallBtn: {
    minHeight: 38,
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerSmallBtn: {
    minHeight: 38,
    backgroundColor: COLORS.dangerBg,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerSmallText: { color: COLORS.danger, fontSize: 13, fontWeight: '600' },
  btnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  outlineBtn: {
    minHeight: 38,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  outlineBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  selChip: {
    minHeight: 38,
    paddingHorizontal: 13,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
  },
  selChipOn: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  selChipText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  selChipTextOn: { color: '#FFFFFF' },
  consentRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  consentText: { flex: 1, fontSize: 13, color: COLORS.textPrimary, lineHeight: 19 },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surfaceMuted,
    padding: 12,
    borderRadius: RADIUS.md,
  },
  itemTitle: { fontSize: 14, fontWeight: '600', color: COLORS.textPrimary },
  trashBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 14,
    gap: 10,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  logBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 6,
  },
  logRow: { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 6 },
  logTitle: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary },
});
