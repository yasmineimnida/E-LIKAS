import React, { useState } from 'react';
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
import { useELikas } from '../context/ELikasContext';
import { CAMARINES_NORTE_MUNICIPALITIES } from '../data/camarinesNorteData';
import { SdgAlignmentStrip, SectionCard } from '../components/CommonUI';
import { COLORS, RADIUS, SPACING, VULNERABILITY_LABELS } from '../theme/tokens';
import { EmergencyContact, VulnerabilityFlag } from '../types/models';

const ALL_VULNERABILITIES: VulnerabilityFlag[] = [
  'pwd_mobility',
  'pwd_visual',
  'pwd_hearing',
  'pregnant',
  'elderly',
  'chronic_illness',
  'infant_care',
  'needs_transport',
];

export const OnboardingScreen: React.FC = () => {
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const {
    profile,
    firebaseReady,
    completeOnboarding,
    startEmergencyGuestBypass,
    enterAdminPortal,
    requestLiveGps,
  } = useELikas();

  const [fullName, setFullName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phone);
  const [municipality, setMunicipality] = useState(profile.municipality);
  const [barangay, setBarangay] = useState(profile.barangay);
  const [homeAddress, setHomeAddress] = useState(profile.homeAddress);
  const [vulnerabilities, setVulnerabilities] = useState<VulnerabilityFlag[]>(
    profile.vulnerabilities
  );
  const [accessibilityMode, setAccessibilityMode] = useState(
    profile.accessibilityMode
  );
  const [gpsGranted, setGpsGranted] = useState(true);
  const [contacts, setContacts] = useState<EmergencyContact[]>(profile.contacts);

  const [newCtName, setNewCtName] = useState('');
  const [newCtRel, setNewCtRel] = useState('');
  const [newCtPhone, setNewCtPhone] = useState('');
  const [newCtAppUser, setNewCtAppUser] = useState(false);

  const barangays = CAMARINES_NORTE_MUNICIPALITIES[municipality] || ['Poblacion'];

  const toggleVuln = (flag: VulnerabilityFlag) => {
    setVulnerabilities((prev) => {
      const next = prev.includes(flag)
        ? prev.filter((f) => f !== flag)
        : [...prev, flag];
      if (next.includes('pwd_visual') || next.includes('elderly')) {
        setAccessibilityMode(true);
      }
      return next;
    });
  };

  const handleAddContact = () => {
    if (!newCtName.trim() || !newCtPhone.trim()) return;
    setContacts((prev) => [
      ...prev,
      {
        id: `ct_onb_${Date.now()}`,
        name: newCtName.trim(),
        relationship: newCtRel.trim() || 'Family',
        phone: newCtPhone.trim(),
        isAppUser: newCtAppUser,
        inviteStatus: newCtAppUser ? 'pending' : 'sms_only',
      },
    ]);
    setNewCtName('');
    setNewCtRel('');
    setNewCtPhone('');
  };

  const handleSubmit = async () => {
    if (gpsGranted) {
      await requestLiveGps();
    }
    await completeOnboarding({
      fullName,
      phone,
      municipality,
      barangay,
      homeAddress,
      vulnerabilities,
      contacts,
      accessibilityMode,
      gpsGranted,
    });
  };

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[
        styles.container,
        isWide && styles.containerWide,
      ]}
    >
      {/* Hero Command Header */}
      <View style={styles.hero}>
        <View style={styles.heroTopRow}>
          <View style={styles.logoBadge}>
            <Ionicons name="navigate-circle" size={30} color="#34D399" />
            <View>
              <Text style={styles.brandName}>e-Likas</Text>
              <Text style={styles.brandSub}>CAMARINES NORTE PILOT</Text>
            </View>
          </View>
          <View style={styles.modePill}>
            <View
              style={[
                styles.dot,
                { backgroundColor: firebaseReady ? COLORS.safeBright : COLORS.warningBright },
              ]}
            />
            <Text style={styles.modePillText}>
              {firebaseReady ? 'Firebase Live' : 'Demo + Offline Sync Ready'}
            </Text>
          </View>
        </View>

        <Text style={styles.heroTitle}>
          AI-Assisted Geo-Mapping for Safer, Guided Evacuation
        </Text>
        <Text style={styles.heroDesc}>
          Real-time PAGASA, PHIVOLCS & NDRRMC hazard routing, live Camarines Norte
          evacuation center availability, dynamic road rerouting, and 100% offline resilience.
        </Text>
        <SdgAlignmentStrip />
      </View>

      {/* Emergency Zero-Barrier Bypass + Admin Portal Row */}
      <View style={[styles.quickRow, isWide && styles.quickRowWide]}>
        <TouchableOpacity
          style={styles.emergencyBypassBtn}
          onPress={startEmergencyGuestBypass}
          activeOpacity={0.85}
        >
          <View style={styles.emergencyIconWrap}>
            <Ionicons name="flash" size={24} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.emergencyTitle}>
              EMERGENCY EVACUATE NOW (No Sign-Up)
            </Text>
            <Text style={styles.emergencySub}>
              Immediate GPS-only AI route to the nearest open safe zone in Camarines Norte.
            </Text>
          </View>
          <Ionicons name="arrow-forward-circle" size={26} color="#FFFFFF" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.adminEntryBtn}
          onPress={() => enterAdminPortal('PDRRMO Ops Officer Cruz')}
          activeOpacity={0.85}
        >
          <View style={styles.adminIconWrap}>
            <Ionicons name="shield-checkmark" size={22} color="#38BDF8" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.adminEntryTitle}>
              LGU / Barangay Admin Portal
            </Text>
            <Text style={styles.adminEntrySub}>
              PDRRMO / MDRRMO Command Center: verify hazards, manage shelters, block roads & confirm arrivals.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color="#BAE6FD" />
        </TouchableOpacity>
      </View>

      {/* Phase 1 Civilian Onboarding Card */}
      <SectionCard style={styles.formCard}>
        <View style={styles.sectionHeader}>
          <Ionicons name="person-add" size={20} color={COLORS.navy800} />
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>
              Phase 1: Civilian Profile & Pre-Disaster Caching
            </Text>
            <Text style={styles.sectionSub}>
              Register once to enable automatic family alerts, vulnerability-prioritized routing, and offline Camarines Norte map caching.
            </Text>
          </View>
        </View>

        <View style={[styles.grid, isWide && styles.gridWide]}>
          <View style={styles.field}>
            <Text style={styles.label}>Full Name</Text>
            <TextInput
              style={styles.input}
              value={fullName}
              onChangeText={setFullName}
              placeholder="e.g., Maria Clara Reyes"
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Mobile Number</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="09XX-XXX-XXXX"
              keyboardType="phone-pad"
            />
          </View>
        </View>

        <Text style={styles.label}>Municipality (Camarines Norte)</Text>
        <View style={styles.chipWrap}>
          {Object.keys(CAMARINES_NORTE_MUNICIPALITIES).map((muni) => {
            const active = muni === municipality;
            return (
              <TouchableOpacity
                key={muni}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => {
                  setMunicipality(muni);
                  setBarangay(CAMARINES_NORTE_MUNICIPALITIES[muni][0]);
                }}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {muni}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.label}>Barangay ({municipality})</Text>
        <View style={styles.chipWrap}>
          {barangays.map((brgy) => {
            const active = brgy === barangay;
            return (
              <TouchableOpacity
                key={brgy}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setBarangay(brgy)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {brgy}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Home Address / Purok</Text>
          <TextInput
            style={styles.input}
            value={homeAddress}
            onChangeText={setHomeAddress}
            placeholder="Street / Purok / Landmark"
          />
        </View>

        {/* Feature 9: Vulnerable Population Profile */}
        <View style={styles.divider} />
        <View style={styles.subHeader}>
          <Ionicons name="heart-circle" size={19} color={COLORS.violet} />
          <Text style={styles.subTitle}>
            Vulnerable Population & Accessibility Profile (Optional)
          </Text>
        </View>
        <Text style={styles.helperText}>
          Helps AI prioritize PWD-accessible/medical shelters, alerts LGU responders to allocate rescue assistance, and adapts text size.
        </Text>
        <View style={styles.chipWrap}>
          {ALL_VULNERABILITIES.map((flag) => {
            const selected = vulnerabilities.includes(flag);
            return (
              <TouchableOpacity
                key={flag}
                style={[styles.vulnChip, selected && styles.vulnChipActive]}
                onPress={() => toggleVuln(flag)}
              >
                <Ionicons
                  name={selected ? 'checkbox' : 'square-outline'}
                  size={15}
                  color={selected ? COLORS.violet : COLORS.textMuted}
                />
                <Text
                  style={[
                    styles.vulnChipText,
                    selected && { color: COLORS.violet, fontWeight: '700' },
                  ]}
                >
                  {VULNERABILITY_LABELS[flag]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.toggleLabel}>
              Large-Text & High-Contrast Accessible Navigation
            </Text>
            <Text style={styles.helperText}>
              Simplifies screen layout and enlarges controls for elderly or visually impaired civilians.
            </Text>
          </View>
          <Switch
            value={accessibilityMode}
            onValueChange={setAccessibilityMode}
            trackColor={{ false: COLORS.borderStrong, true: COLORS.violet }}
          />
        </View>

        {/* Feature 7: Emergency Contacts */}
        <View style={styles.divider} />
        <View style={styles.subHeader}>
          <Ionicons name="people" size={19} color={COLORS.info} />
          <Text style={styles.subTitle}>
            Family & Emergency Contacts (Auto-Notified During Evacuation)
          </Text>
        </View>
        {contacts.map((ct) => (
          <View key={ct.id} style={styles.contactRow}>
            <Ionicons
              name={ct.isAppUser ? 'phone-portrait' : 'chatbox-ellipses'}
              size={18}
              color={ct.isAppUser ? COLORS.safe : COLORS.info}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.contactName}>
                {ct.name} ({ct.relationship})
              </Text>
              <Text style={styles.contactSub}>
                {ct.phone} •{' '}
                {ct.isAppUser
                  ? 'e-Likas App User (Live Map Share)'
                  : 'Non-App Contact (Periodic SMS GPS Updates)'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() =>
                setContacts((prev) => prev.filter((item) => item.id !== ct.id))
              }
            >
              <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
            </TouchableOpacity>
          </View>
        ))}

        <View style={styles.addContactBox}>
          <View style={[styles.grid, isWide && styles.gridWide]}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={newCtName}
              onChangeText={setNewCtName}
              placeholder="Contact name"
            />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={newCtRel}
              onChangeText={setNewCtRel}
              placeholder="Relationship (e.g., Mother)"
            />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={newCtPhone}
              onChangeText={setNewCtPhone}
              placeholder="Phone (09XX...)"
            />
          </View>
          <View style={styles.addContactFooter}>
            <TouchableOpacity
              style={styles.appUserToggle}
              onPress={() => setNewCtAppUser((v) => !v)}
            >
              <Ionicons
                name={newCtAppUser ? 'checkbox' : 'square-outline'}
                size={18}
                color={COLORS.info}
              />
              <Text style={styles.helperText}>
                Existing e-Likas App User (otherwise receives SMS updates)
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.addCtBtn} onPress={handleAddContact}>
              <Ionicons name="add" size={16} color="#FFFFFF" />
              <Text style={styles.addCtBtnText}>Add Contact</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* GPS & Background Offline Cache Consent */}
        <View style={styles.divider} />
        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.toggleLabel}>
              Enable Live GPS & Background Offline Map Caching
            </Text>
            <Text style={styles.helperText}>
              Pre-caches Camarines Norte road graph, evacuation centers, hazard layers, and emergency hotlines for zero-signal emergencies.
            </Text>
          </View>
          <Switch
            value={gpsGranted}
            onValueChange={setGpsGranted}
            trackColor={{ false: COLORS.borderStrong, true: COLORS.safe }}
          />
        </View>

        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={handleSubmit}
          activeOpacity={0.85}
        >
          <Ionicons name="shield-checkmark" size={20} color="#FFFFFF" />
          <Text style={styles.primaryBtnText}>
            Complete Setup & Launch AI Evacuation Map
          </Text>
        </TouchableOpacity>
      </SectionCard>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  container: {
    padding: SPACING.lg,
    paddingBottom: 48,
    gap: 16,
  },
  containerWide: {
    maxWidth: 1080,
    width: '100%',
    alignSelf: 'center',
    paddingVertical: 28,
  },
  hero: {
    backgroundColor: COLORS.navy900,
    borderRadius: RADIUS.xl,
    padding: 22,
    gap: 12,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  logoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandName: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  brandSub: {
    color: '#34D399',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  modePillText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '700',
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
    lineHeight: 31,
  },
  heroDesc: {
    color: '#CBD5E1',
    fontSize: 14,
    lineHeight: 20,
  },
  quickRow: {
    gap: 12,
  },
  quickRowWide: {
    flexDirection: 'row',
  },
  emergencyBypassBtn: {
    flex: 1,
    backgroundColor: COLORS.danger,
    borderRadius: RADIUS.lg,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  emergencyIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emergencyTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  emergencySub: {
    color: '#FEE2E2',
    fontSize: 12,
    marginTop: 2,
    lineHeight: 17,
  },
  adminEntryBtn: {
    flex: 1,
    backgroundColor: COLORS.navy800,
    borderRadius: RADIUS.lg,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#1E4E8C',
  },
  adminIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminEntryTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  adminEntrySub: {
    color: '#BAE6FD',
    fontSize: 12,
    marginTop: 2,
    lineHeight: 17,
  },
  formCard: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  sectionSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
    lineHeight: 18,
  },
  grid: {
    gap: 10,
  },
  gridWide: {
    flexDirection: 'row',
  },
  field: {
    flex: 1,
    gap: 5,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  chipActive: {
    backgroundColor: COLORS.navy900,
    borderColor: COLORS.navy900,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 6,
  },
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  subTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  helperText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  vulnChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  vulnChipActive: {
    backgroundColor: COLORS.violetBg,
    borderColor: COLORS.violet,
  },
  vulnChipText: {
    fontSize: 12,
    color: COLORS.textPrimary,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surfaceMuted,
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  toggleLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  contactName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  contactSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  addContactBox: {
    backgroundColor: COLORS.infoBg,
    borderRadius: RADIUS.md,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.infoBorder,
    gap: 10,
  },
  addContactFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  appUserToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  addCtBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.info,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
  },
  addCtBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  primaryBtn: {
    marginTop: 6,
    backgroundColor: COLORS.safe,
    paddingVertical: 15,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
