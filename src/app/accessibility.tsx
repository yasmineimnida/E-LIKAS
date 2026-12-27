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
 * Adapts typography, high contrast borders, large touch targets, and shelter
 * accessibility ranking for elderly users and persons with disabilities.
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
          Interface Accessibility Controls
        </Text>
        <Text style={[styles.subText, { fontSize: scaledFont(13, prefs) }]}>
          Changes apply immediately across dashboards, evacuation directions, and emergency buttons.
        </Text>

        {(
          [
            ['largeText', 'Large Emergency Text (+22%)', 'Enlarges headlines, directions, and status indicators.'],
            ['highContrast', 'High-Contrast Card Outlines', 'Adds strong high-contrast navy borders for outdoor visibility.'],
            ['largeTouchTargets', 'Extra-Large Touch Buttons', 'Increases primary action button height for easier tapping.'],
            ['simplifiedNavigation', 'Simplified Evacuation Guidance', 'Highlights core turn-by-turn directions cleanly.'],
          ] as [keyof AccessibilityPreferences, string, string][]
        ).map(([key, title, desc]) => (
          <View key={key} style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { fontSize: scaledFont(14, prefs) }]}>
                {title}
              </Text>
              <Text style={[styles.subText, { fontSize: scaledFont(12, prefs) }]}>
                {desc}
              </Text>
            </View>
            <Switch
              value={prefs[key]}
              onValueChange={(v) => setPref(key, v)}
              trackColor={{ false: COLORS.borderStrong, true: COLORS.violet }}
            />
          </View>
        ))}
      </SectionCard>

      <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
        <Text style={[styles.title, { fontSize: scaledFont(16, prefs) }]}>
          Evacuation Routing Accessibility Profile
        </Text>
        <Text style={styles.subText}>
          Selected categories prioritize evacuation centers with ramps, medical desks, prenatal support, and paved accessible roads.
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
                <Text
                  style={[
                    styles.chipText,
                    on && { color: COLORS.violet, fontWeight: '800' },
                  ]}
                >
                  {on ? '✓ ' : ''}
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
  content: { padding: SPACING.md, paddingBottom: 40, gap: 12, maxWidth: 740, width: '100%', alignSelf: 'center' },
  title: { fontWeight: '900', color: COLORS.textPrimary },
  subText: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 17 },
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
  rowTitle: { fontWeight: '800', color: COLORS.textPrimary },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  chipOn: { backgroundColor: COLORS.violetBg, borderColor: COLORS.violet },
  chipText: { fontSize: 12, color: COLORS.textPrimary },
});
