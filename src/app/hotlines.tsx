import React, { useMemo, useState } from 'react';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge, SafetyDisclaimerCard, SectionCard } from '../components/CommonUI';
import { useELikas } from '../context/ELikasContext';
import { callEmergencyHotline } from '../services/notificationAndSmsService';
import { COLORS, RADIUS, scaledFont, SPACING } from '../theme/tokens';
import type { EmergencyHotline } from '../types/models';

const CATEGORIES: { key: 'all' | EmergencyHotline['category']; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'national', label: '911' },
  { key: 'drrmo', label: 'Disaster Info' },
  { key: 'fire', label: 'Fire' },
  { key: 'hospital', label: 'Hospitals' },
];

/**
 * Screen 12: Emergency Contact & Hotline Directory
 * Strictly verified public listings with source URL, review date, and explicit limits.
 * Available 100% offline. Never fabricates emergency numbers or availability guarantees.
 */
export default function EmergencyDirectoryScreen() {
  const { hotlines, profile } = useELikas();
  const prefs = profile.accessibilityPrefs;

  const [category, setCategory] = useState<'all' | EmergencyHotline['category']>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return hotlines.filter((h) => {
      if (category !== 'all' && h.category !== category) return false;
      if (q) {
        return (
          h.name.toLowerCase().includes(q) ||
          h.municipality.toLowerCase().includes(q) ||
          h.numbers.some((n) => n.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [hotlines, category, search]);

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
        <View style={styles.rowBetween}>
          <Text style={[styles.title, { fontSize: scaledFont(17, prefs) }]}>
            Verified Public Emergency Directory
          </Text>
          <Badge label="OFFLINE READY" color={COLORS.safe} bg={COLORS.safeBg} />
        </View>
        <Text style={styles.subText}>
          Every listing below includes its official source URL, review date, and known limits. A published number is not proof of immediate availability; always verify local barangay hotlines in advance.
        </Text>

        <TextInput
          style={styles.input}
          value={search}
          onChangeText={setSearch}
          placeholder="Search 911, NDRRMC, Daet Fire, Hospital..."
        />

        <View style={styles.rowGap}>
          {CATEGORIES.map((c) => {
            const active = c.key === category;
            return (
              <TouchableOpacity
                key={c.key}
                style={[styles.pill, active && styles.pillOn]}
                onPress={() => setCategory(c.key)}
              >
                <Text style={[styles.pillText, active && { color: '#FFFFFF' }]}>
                  {c.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </SectionCard>

      {filtered.map((hl) => (
        <SectionCard key={hl.id} accessibilityPrefs={prefs} style={{ gap: 8 }}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.hlName, { fontSize: scaledFont(15, prefs) }]}>
                {hl.name}
              </Text>
              <Text style={styles.subText}>
                {hl.municipality}
                {hl.address ? ` • ${hl.address}` : ''}
              </Text>
            </View>
            <View style={{ gap: 6, alignItems: 'flex-end' }}>
              {hl.numbers.map((num) => (
                <TouchableOpacity
                  key={num}
                  style={styles.callBtn}
                  onPress={() => callEmergencyHotline(num)}
                >
                  <Ionicons name="call" size={14} color="#FFFFFF" />
                  <Text style={styles.callBtnText}>{num}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.sourceBox}>
            <Text style={styles.sourceText}>
              Source: {hl.sourceLabel} • Reviewed: {hl.reviewedDate}
            </Text>
            <Text style={styles.limitsText}>Limits: {hl.limits}</Text>
            <TouchableOpacity onPress={() => Linking.openURL(hl.sourceUrl)}>
              <Text style={styles.sourceLink}>Verify official public listing ↗</Text>
            </TouchableOpacity>
          </View>
        </SectionCard>
      ))}

      <SafetyDisclaimerCard accessibilityPrefs={prefs} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.md, paddingBottom: 40, gap: 12, maxWidth: 880, width: '100%', alignSelf: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  title: { fontWeight: '900', color: COLORS.textPrimary },
  subText: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 17 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
  },
  pill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
  },
  pillOn: { backgroundColor: COLORS.navy900, borderColor: COLORS.navy900 },
  pillText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  hlName: { fontWeight: '800', color: COLORS.textPrimary },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.safe,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
  },
  callBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  sourceBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    padding: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 3,
  },
  sourceText: { fontSize: 11, fontWeight: '700', color: COLORS.navy800 },
  limitsText: { fontSize: 11, color: COLORS.textSecondary, lineHeight: 15 },
  sourceLink: { fontSize: 11, fontWeight: '800', color: COLORS.info, marginTop: 2 },
});
