import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge, SectionCard } from '../../components/CommonUI';
import { useELikas } from '../../context/ELikasContext';
import { callEmergencyNumber } from '../../services/notificationAndSmsService';
import {
  COLORS,
  EVAC_STATUS_META,
  fontSize,
  RADIUS,
  SPACING,
  VULNERABILITY_LABELS,
} from '../../theme/tokens';
import { EmergencyHotline, VulnerabilityFlag } from '../../types/models';

const HOTLINE_CATS: Array<{ key: 'all' | EmergencyHotline['category']; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'drrmo', label: 'DRRMO' },
  { key: 'hospital', label: 'Hospitals' },
  { key: 'fire', label: 'Fire (BFP)' },
  { key: 'police', label: 'Police (PNP)' },
  { key: 'barangay', label: 'Barangay' },
  { key: 'national', label: '911' },
];

const ALL_VULNS: VulnerabilityFlag[] = [
  'pwd_mobility',
  'pwd_visual',
  'pwd_hearing',
  'pregnant',
  'elderly',
  'chronic_illness',
  'infant_care',
  'needs_transport',
];

export const CivilianSafetyTab: React.FC = () => {
  const { width } = useWindowDimensions();
  const isWide = width >= 960;
  const {
    profile,
    hotlines,
    smsLogs,
    centers,
    calculatedRoute,
    isOfflineMode,
    offlineCachedAt,
    syncQueue,
    toggleOfflineMode,
    refreshOfflineCache,
    toggleAccessibilityMode,
    updateVulnerabilities,
    addEmergencyContact,
    removeEmergencyContact,
    toggleLocationSharing,
    broadcastLocationToFamily,
    markCivilianSafe,
    sendSosNeedAssistance,
    reopenOnboarding,
  } = useELikas();

  const acc = profile.accessibilityMode;
  const statusMeta = EVAC_STATUS_META[profile.evacuationStatus];

  const [hotlineFilter, setHotlineFilter] = useState<'all' | EmergencyHotline['category']>('all');
  const [hotlineSearch, setHotlineSearch] = useState('');
  const [sosNote, setSosNote] = useState('');
  const [newName, setNewName] = useState('');
  const [newRel, setNewRel] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newIsApp, setNewIsApp] = useState(false);

  const filteredHotlines = useMemo(() => {
    return hotlines.filter((h) => {
      if (hotlineFilter !== 'all' && h.category !== hotlineFilter) return false;
      if (hotlineSearch.trim()) {
        const q = hotlineSearch.toLowerCase();
        return (
          h.name.toLowerCase().includes(q) ||
          h.municipality.toLowerCase().includes(q) ||
          (h.barangay?.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [hotlines, hotlineFilter, hotlineSearch]);

  const checkedCenter = centers.find((c) => c.id === profile.checkedInCenterId);

  const handleAddContact = () => {
    if (!newName.trim() || !newPhone.trim()) return;
    addEmergencyContact({
      name: newName.trim(),
      relationship: newRel.trim() || 'Family',
      phone: newPhone.trim(),
      isAppUser: newIsApp,
      inviteStatus: newIsApp ? 'pending' : 'sms_only',
    });
    setNewName('');
    setNewRel('');
    setNewPhone('');
  };

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[styles.content, isWide && styles.contentWide]}
    >
      <View style={[styles.twoCol, isWide && styles.twoColWide]}>
        {/* Left Column: Check-In + Family Location Sharing + Profile & Offline */}
        <View style={{ flex: 1, gap: 12 }}>
          {/* Feature 10 & Phase 3: Post-Disaster Check-In */}
          <SectionCard accessibilityMode={acc} style={{ gap: 10 }}>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { fontSize: fontSize(16, acc) }]}>
                Post-Disaster Check-In & Status
              </Text>
              <Badge
                label={statusMeta.label}
                color={statusMeta.color}
                bg={statusMeta.bg}
                large={acc}
              />
            </View>
            <Text style={[styles.subText, { fontSize: fontSize(12, acc) }]}>
              {profile.evacuationStatus === 'admin_confirmed_safe'
                ? `Verified SAFE by ${profile.adminVerifiedBy ?? 'LGU Admin'} at ${checkedCenter?.name ?? 'Evacuation Center'}. Emergency contacts have received official confirmation.`
                : profile.evacuationStatus === 'self_reported_safe'
                ? `Self-reported SAFE at ${checkedCenter?.name ?? 'Safe Zone'}. Linked family contacts notified — awaiting on-site LGU Admin confirmation.`
                : 'Once you arrive at a safe zone, tap "Mark as Safe" to notify family and update Camarines Norte LGU check-in counts.'}
            </Text>

            <TouchableOpacity
              style={[styles.safeBtn, acc && { paddingVertical: 18 }]}
              onPress={() =>
                markCivilianSafe(calculatedRoute?.targetCenter.id ?? null)
              }
            >
              <Ionicons name="checkmark-done-circle" size={20} color="#FFFFFF" />
              <Text style={[styles.btnText, { fontSize: fontSize(14, acc) }]}>
                Mark as Safe at{' '}
                {calculatedRoute?.targetCenter.name.split(' ').slice(0, 3).join(' ') ??
                  'Safe Zone'}
              </Text>
            </TouchableOpacity>

            <View style={styles.sosBox}>
              <TextInput
                style={styles.input}
                value={sosNote}
                onChangeText={setSosNote}
                placeholder="Optional note (e.g., wheelchair needed, rising floodwater...)"
              />
              <TouchableOpacity
                style={styles.sosBtn}
                onPress={() => {
                  sendSosNeedAssistance(sosNote);
                  setSosNote('');
                }}
              >
                <Ionicons name="medkit" size={18} color="#FFFFFF" />
                <Text style={styles.btnText}>Send SOS / Request Rescue</Text>
              </TouchableOpacity>
            </View>
          </SectionCard>

          {/* Feature 7: Family / Emergency Contact Location Sharing */}
          <SectionCard accessibilityMode={acc} style={{ gap: 10 }}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.cardTitle, { fontSize: fontSize(16, acc) }]}>
                  Family Live Location & SMS Updates
                </Text>
                <Text style={[styles.subText, { fontSize: fontSize(12, acc) }]}>
                  Auto-activates on Evacuation Order. App users view live map; non-app users receive periodic SMS GPS links.
                </Text>
              </View>
              <Switch
                value={profile.locationSharingEnabled}
                onValueChange={toggleLocationSharing}
                trackColor={{ false: COLORS.borderStrong, true: COLORS.safe }}
              />
            </View>

            {profile.contacts.map((ct) => (
              <View key={ct.id} style={styles.contactRow}>
                <Ionicons
                  name={ct.isAppUser ? 'phone-portrait' : 'chatbubble-ellipses'}
                  size={18}
                  color={ct.isAppUser ? COLORS.safe : COLORS.info}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.contactName}>
                    {ct.name} ({ct.relationship})
                  </Text>
                  <Text style={styles.contactSub}>
                    {ct.phone} • {ct.isAppUser ? 'In-App Live Map' : 'SMS GPS Updates'}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => removeEmergencyContact(ct.id)}>
                  <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                </TouchableOpacity>
              </View>
            ))}

            <View style={styles.addRow}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={newName}
                onChangeText={setNewName}
                placeholder="Name"
              />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={newPhone}
                onChangeText={setNewPhone}
                placeholder="09XX-XXX-XXXX"
              />
            </View>
            <View style={styles.rowBetween}>
              <TouchableOpacity
                style={styles.rowGap}
                onPress={() => setNewIsApp((v) => !v)}
              >
                <Ionicons
                  name={newIsApp ? 'checkbox' : 'square-outline'}
                  size={18}
                  color={COLORS.info}
                />
                <Text style={styles.subText}>App User (unchecked = SMS)</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.smallPrimaryBtn} onPress={handleAddContact}>
                <Text style={styles.smallPrimaryText}>+ Add Contact</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.shareNowBtn}
              onPress={() => broadcastLocationToFamily()}
            >
              <Ionicons name="paper-plane" size={16} color="#FFFFFF" />
              <Text style={styles.btnText}>
                Send Live GPS & Shelter ETA Now ({profile.contacts.length} contacts)
              </Text>
            </TouchableOpacity>

            {/* Recent Dispatch Log */}
            {smsLogs.length > 0 && (
              <View style={styles.logBox}>
                <Text style={styles.logHeading}>Recent Family Location Dispatches</Text>
                {smsLogs.slice(0, 3).map((log) => (
                  <View key={log.id} style={styles.logItem}>
                    <Text style={styles.logMeta}>
                      {log.channel === 'sms' ? 'SMS' : 'IN-APP LIVE'} → {log.contactName} (
                      {log.phone}) •{' '}
                      {new Date(log.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                    <Text style={styles.logMsg}>{log.message}</Text>
                  </View>
                ))}
              </View>
            )}
          </SectionCard>

          {/* Features 5 & 9: Offline Mode + Vulnerability & Accessibility */}
          <SectionCard accessibilityMode={acc} style={{ gap: 10 }}>
            <Text style={[styles.cardTitle, { fontSize: fontSize(16, acc) }]}>
              Offline Resilience & Vulnerable Profile
            </Text>

            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>Simulate Offline / No-Signal Mode</Text>
                <Text style={styles.subText}>
                  Cached: {offlineCachedAt ? new Date(offlineCachedAt).toLocaleTimeString() : 'Never'} • Queued events: {syncQueue.length}
                </Text>
              </View>
              <Switch
                value={isOfflineMode}
                onValueChange={toggleOfflineMode}
                trackColor={{ false: COLORS.borderStrong, true: COLORS.warning }}
              />
            </View>

            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>
                  Accessible Large-Text & High-Contrast UI
                </Text>
                <Text style={styles.subText}>
                  Designed for elderly & visually impaired civilians during emergencies.
                </Text>
              </View>
              <Switch
                value={profile.accessibilityMode}
                onValueChange={toggleAccessibilityMode}
                trackColor={{ false: COLORS.borderStrong, true: COLORS.violet }}
              />
            </View>

            <View style={styles.chipWrap}>
              {ALL_VULNS.map((flag) => {
                const selected = profile.vulnerabilities.includes(flag);
                return (
                  <TouchableOpacity
                    key={flag}
                    style={[styles.vulnChip, selected && styles.vulnChipOn]}
                    onPress={() => {
                      const next = selected
                        ? profile.vulnerabilities.filter((f) => f !== flag)
                        : [...profile.vulnerabilities, flag];
                      updateVulnerabilities(next);
                    }}
                  >
                    <Text
                      style={[
                        styles.vulnText,
                        selected && { color: COLORS.violet, fontWeight: '800' },
                      ]}
                    >
                      {selected ? '✓ ' : ''}
                      {VULNERABILITY_LABELS[flag]}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.rowGap}>
              <TouchableOpacity
                style={[styles.outlineBtn, { flex: 1 }]}
                onPress={refreshOfflineCache}
              >
                <Ionicons name="download" size={16} color={COLORS.navy900} />
                <Text style={styles.outlineBtnText}>Refresh Offline Map Cache</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.outlineBtn, { flex: 1 }]}
                onPress={reopenOnboarding}
              >
                <Ionicons name="create" size={16} color={COLORS.navy900} />
                <Text style={styles.outlineBtnText}>Edit Onboarding Profile</Text>
              </TouchableOpacity>
            </View>
          </SectionCard>
        </View>

        {/* Right Column: Feature 8 Pre-Loaded Offline Camarines Norte Hotline Directory */}
        <View style={{ flex: 1, gap: 12 }}>
          <SectionCard accessibilityMode={acc} style={{ gap: 10 }}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.cardTitle, { fontSize: fontSize(16, acc) }]}>
                  Camarines Norte Emergency Hotlines
                </Text>
                <Text style={[styles.subText, { fontSize: fontSize(12, acc) }]}>
                  Pre-loaded locally on device — 100% accessible offline with one-tap call.
                </Text>
              </View>
              <Badge label="OFFLINE READY" color={COLORS.safe} bg={COLORS.safeBg} />
            </View>

            <TextInput
              style={styles.input}
              value={hotlineSearch}
              onChangeText={setHotlineSearch}
              placeholder="Search hospital, PDRRMO, barangay, fire, police..."
            />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6 }}
            >
              {HOTLINE_CATS.map((cat) => {
                const active = cat.key === hotlineFilter;
                return (
                  <TouchableOpacity
                    key={cat.key}
                    style={[styles.filterPill, active && styles.filterPillActive]}
                    onPress={() => setHotlineFilter(cat.key)}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        active && { color: '#FFFFFF' },
                      ]}
                    >
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={{ gap: 8 }}>
              {filteredHotlines.map((hl) => (
                <View key={hl.id} style={styles.hotlineCard}>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.hlName,
                        { fontSize: fontSize(13, acc) },
                      ]}
                    >
                      {hl.name}
                    </Text>
                    <Text style={styles.hlMeta}>
                      {hl.municipality}
                      {hl.barangay ? ` • Brgy. ${hl.barangay}` : ''}
                      {hl.radioFreq ? ` • Radio: ${hl.radioFreq}` : ''}
                    </Text>
                  </View>
                  <View style={{ gap: 4, alignItems: 'flex-end' }}>
                    {hl.numbers.map((num) => (
                      <TouchableOpacity
                        key={num}
                        style={styles.callPill}
                        onPress={() => callEmergencyNumber(num)}
                      >
                        <Ionicons name="call" size={13} color="#FFFFFF" />
                        <Text style={styles.callPillText}>{num}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              ))}
            </View>
          </SectionCard>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.md, paddingBottom: 32, gap: 12 },
  contentWide: {
    maxWidth: 1360,
    width: '100%',
    alignSelf: 'center',
    padding: SPACING.lg,
  },
  twoCol: { gap: 12 },
  twoColWide: { flexDirection: 'row', alignItems: 'flex-start' },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontWeight: '900', color: COLORS.textPrimary },
  subText: { color: COLORS.textSecondary, lineHeight: 17 },
  safeBtn: {
    backgroundColor: COLORS.safe,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sosBox: { gap: 8, marginTop: 2 },
  sosBtn: {
    backgroundColor: COLORS.danger,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  shareNowBtn: {
    backgroundColor: COLORS.info,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  btnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surfaceMuted,
    padding: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  contactName: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  contactSub: { fontSize: 11, color: COLORS.textSecondary },
  addRow: { flexDirection: 'row', gap: 8 },
  smallPrimaryBtn: {
    backgroundColor: COLORS.navy900,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
  },
  smallPrimaryText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  logBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  logHeading: { fontSize: 11, fontWeight: '800', color: COLORS.navy900 },
  logItem: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 6,
    gap: 2,
  },
  logMeta: { fontSize: 11, fontWeight: '700', color: COLORS.info },
  logMsg: { fontSize: 11, color: COLORS.textSecondary, lineHeight: 16 },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surfaceMuted,
    padding: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  settingTitle: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  vulnChip: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  vulnChipOn: {
    backgroundColor: COLORS.violetBg,
    borderColor: COLORS.violet,
  },
  vulnText: { fontSize: 11, color: COLORS.textPrimary },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  outlineBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.navy900 },
  filterPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  filterPillActive: {
    backgroundColor: COLORS.navy900,
    borderColor: COLORS.navy900,
  },
  filterPillText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  hotlineCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  hlName: { fontWeight: '800', color: COLORS.textPrimary },
  hlMeta: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  callPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.safe,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  callPillText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
});
