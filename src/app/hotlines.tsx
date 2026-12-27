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
import { SafetyDisclaimerCard, SectionCard } from '../components/CommonUI';
import { useELikas } from '../context/ELikasContext';
import { callEmergencyHotline } from '../services/notificationAndSmsService';
import { COLORS, RADIUS, scaledFont, SPACING, touchMinHeight } from '../theme/tokens';
import type { EmergencyHotline } from '../types/models';

const CATEGORIES: { key: 'all' | EmergencyHotline['category']; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'national', label: '911' },
  { key: 'drrmo', label: 'Disaster info' },
  { key: 'fire', label: 'Fire' },
  { key: 'hospital', label: 'Hospitals' },
];

/**
 * Screen 12: Emergency Hotlines Directory
 * Strictly verified public listings with source URL, review date, and explicit limits.
 * Available 100% offline.
 */
export default function EmergencyDirectoryScreen() {
  const { hotlines, profile } = useELikas();
  const prefs = profile.accessibilityPrefs;
  const minH = touchMinHeight(prefs);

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
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 12, padding: 16 }}>
        <View style={styles.rowBetween}>
          <Text style={[styles.subLead, { fontSize: scaledFont(13, prefs) }]}>
            Saved on this device for offline access. Verify local barangay numbers in advance—a published number does not guarantee immediate line availability.
          </Text>
        </View>

        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={18} color={COLORS.textMuted} />
          <TextInput
            style={styles.input}
            value={search}
            onChangeText={setSearch}
            placeholder="Search 911, NDRRMC, Daet Fire, hospital"
            placeholderTextColor={COLORS.textMuted}
          />
        </View>

        <View style={styles.rowGap}>
          {CATEGORIES.map((c) => {
            const active = c.key === category;
            return (
              <TouchableOpacity
                key={c.key}
                style={[styles.pill, active && styles.pillOn]}
                onPress={() => setCategory(c.key)}
              >
                <Text style={[styles.pillText, active && styles.pillTextOn]}>
                  {c.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </SectionCard>

      {filtered.map((hl) => (
        <SectionCard key={hl.id} accessibilityPrefs={prefs} style={{ gap: 12 }}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.hlName, { fontSize: scaledFont(16, prefs) }]}>
                {hl.name}
              </Text>
              <Text style={styles.subText}>
                {hl.municipality}
                {hl.address ? ` · ${hl.address}` : ''}
              </Text>
            </View>
            <View style={{ gap: 6, alignItems: 'flex-end' }}>
              {hl.numbers.map((num) => (
                <TouchableOpacity
                  key={num}
                  style={[styles.callBtn, { minHeight: minH }]}
                  onPress={() => callEmergencyHotline(num)}
                >
                  <Ionicons name="call-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.callBtnText}>{num}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.sourceRow}>
            <Text style={styles.sourceText}>
              {hl.sourceLabel} · Reviewed {hl.reviewedDate} · {hl.limits}
            </Text>
            <TouchableOpacity
              style={styles.sourceLinkBtn}
              onPress={() => Linking.openURL(hl.sourceUrl)}
            >
              <Text style={styles.sourceLink}>Verify listing</Text>
              <Ionicons name="open-outline" size={13} color={COLORS.primary} />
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
  content: {
    padding: SPACING.lg,
    paddingBottom: 40,
    gap: 12,
    maxWidth: 840,
    width: '100%',
    alignSelf: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
  },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  subLead: { color: COLORS.textSecondary, lineHeight: 19 },
  subText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 18 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 14,
  },
  input: { flex: 1, fontSize: 15, color: COLORS.textPrimary, paddingVertical: 10 },
  pill: {
    minHeight: 36,
    paddingHorizontal: 13,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
  },
  pillOn: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  pillText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  pillTextOn: { color: '#FFFFFF' },
  hlName: { fontWeight: '700', color: COLORS.textPrimary },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 16,
    borderRadius: RADIUS.md,
  },
  callBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  sourceRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
    gap: 6,
  },
  sourceText: { fontSize: 12, color: COLORS.textMuted, lineHeight: 17 },
  sourceLinkBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  sourceLink: { fontSize: 12, fontWeight: '600', color: COLORS.primary },
});
