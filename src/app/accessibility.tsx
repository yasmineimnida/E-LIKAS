import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SectionCard } from '../components/CommonUI';
import { useELikas } from '../context/ELikasContext';
import {
  ACCESSIBILITY_NEED_LABELS,
  COLORS,
  RADIUS,
  scaledFont,
  SPACING,
} from '../theme/tokens';
import type { AccessibilityNeed, AccessibilityPreferences } from '../types/models';

const ALL_NEEDS: AccessibilityNeed[] = [
  'pwd_mobility',
  'pwd_visual',
  'pwd_hearing',
  'elderly',
  'pregnant',
  'chronic_illness',
  'mobility_assistance',
  'other',
];

/**
 * Screen 15: Accessibility Settings
 */
export default function AccessibilitySettingsScreen() {
  const { profile, updateCivilianProfile } = useELikas();
  const prefs = profile.accessibilityPrefs;

  const setPref = (key: keyof AccessibilityPreferences, val: boolean) => {
    updateCivilianProfile({
      accessibilityPrefs: { ...prefs, [key]: val },
    });
  };

  const toggleNeed = (flag: AccessibilityNeed) => {
    const next = profile.accessibilityNeeds.includes(flag)
      ? profile.accessibilityNeeds.filter((n) => n !== flag)
      : [...profile.accessibilityNeeds, flag];
    updateCivilianProfile({ accessibilityNeeds: next });
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 12 }}>
        <Text style={[styles.title, { fontSize: scaledFont(18, prefs) }]}>
          Display &amp; readability
        </Text>
        <Text style={[styles.subText, { fontSize: scaledFont(13, prefs) }]}>
          Changes apply right away across routes, alerts, and quick actions.
        </Text>

        {(
          [
            ['largeText', 'Larger text', 'Increases text size by 22% across headings and directions.'],
            ['highContrast', 'High-contrast borders', 'Strengthens card outlines for outdoor sunlight readability.'],
            ['largeTouchTargets', 'Extra-large buttons', 'Increases primary button height for easier tapping.'],
            ['simplifiedNavigation', 'Simplified route layout', 'Keeps turn-by-turn steps concise and easy to scan.'],
          ] as [keyof AccessibilityPreferences, string, string][]
        ).map(([key, title, desc]) => (
          <View key={key} style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { fontSize: scaledFont(15, prefs) }]}>
                {title}
              </Text>
              <Text style={[styles.subText, { fontSize: scaledFont(13, prefs) }]}>
                {desc}
              </Text>
            </View>
            <Switch
              value={prefs[key]}
              onValueChange={(v) => setPref(key, v)}
              trackColor={{ false: COLORS.borderStrong, true: COLORS.primary }}
            />
          </View>
        ))}
      </SectionCard>

      <SectionCard accessibilityPrefs={prefs} style={{ gap: 12 }}>
        <Text style={[styles.title, { fontSize: scaledFont(17, prefs) }]}>
          Shelter accessibility preferences
        </Text>
        <Text style={styles.subText}>
          Selected needs help prioritize shelters with ramps, medical areas, prenatal support, and paved corridors.
        </Text>
        <View style={styles.chipWrap}>
          {ALL_NEEDS.map((flag) => {
            const on = profile.accessibilityNeeds.includes(flag);
            return (
              <TouchableOpacity
                key={flag}
                style={[styles.chip, on && styles.chipOn]}
                onPress={() => toggleNeed(flag)}
              >
                <Text style={[styles.chipText, on && styles.chipTextOn]}>
                  {ACCESSIBILITY_NEED_LABELS[flag]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: {
    padding: SPACING.lg,
    paddingBottom: 40,
    gap: 14,
    maxWidth: 740,
    width: '100%',
    alignSelf: 'center',
  },
  title: { fontWeight: '700', color: COLORS.textPrimary },
  subText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surfaceMuted,
    padding: 14,
    borderRadius: RADIUS.md,
  },
  rowTitle: { fontWeight: '600', color: COLORS.textPrimary },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 38,
    paddingHorizontal: 13,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primary },
  chipText: { fontSize: 13, color: COLORS.textPrimary },
  chipTextOn: { color: COLORS.primaryDark, fontWeight: '600' },
});
