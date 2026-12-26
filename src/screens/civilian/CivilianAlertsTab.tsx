import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge, SectionCard } from '../../components/CommonUI';
import { useELikas } from '../../context/ELikasContext';
import {
  COLORS,
  DISASTER_META,
  fontSize,
  RADIUS,
  SEVERITY_META,
  SPACING,
} from '../../theme/tokens';

export const CivilianAlertsTab: React.FC = () => {
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const { profile, alerts, hazards, markAlertRead } = useELikas();
  const acc = profile.accessibilityMode;
  const confirmedHazards = hazards.filter(
    (h) => h.verificationStatus === 'confirmed'
  );

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[styles.content, isWide && styles.contentWide]}
    >
      <SectionCard accessibilityMode={acc} style={{ gap: 6 }}>
        <Text style={[styles.title, { fontSize: fontSize(17, acc) }]}>
          Geo-Targeted Alerts & Verified Agency Hazards
        </Text>
        <Text style={[styles.sub, { fontSize: fontSize(12, acc) }]}>
          Hybrid Alert Pipeline: Automatic alerts trigger instantly on critical PAGASA/PHIVOLCS thresholds; localized evacuation orders are verified by Camarines Norte LGU Admins.
        </Text>
      </SectionCard>

      {/* Emergency Broadcasts */}
      <Text style={styles.sectionHeading}>
        Active Geo-Targeted Broadcasts ({alerts.length})
      </Text>
      {alerts.map((alert) => {
        const sevMeta = SEVERITY_META[alert.severity];
        const disMeta = DISASTER_META[alert.disasterType];
        const time = new Date(alert.createdAt).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });

        return (
          <TouchableOpacity
            key={alert.id}
            activeOpacity={0.9}
            onPress={() => markAlertRead(alert.id)}
          >
            <SectionCard
              accessibilityMode={acc}
              style={{
                borderLeftWidth: 5,
                borderLeftColor: sevMeta.color,
                gap: 8,
              }}
            >
              <View style={styles.rowBetween}>
                <View style={styles.rowGap}>
                  <Badge
                    label={
                      alert.triggerType === 'automatic'
                        ? '⚡ AUTO-THRESHOLD'
                        : '✓ LGU ADMIN VERIFIED'
                    }
                    color={
                      alert.triggerType === 'automatic'
                        ? COLORS.danger
                        : COLORS.navy900
                    }
                    bg={
                      alert.triggerType === 'automatic'
                        ? COLORS.dangerBg
                        : COLORS.navy100
                    }
                  />
                  <Badge
                    label={disMeta.label}
                    color={disMeta.color}
                    bg={disMeta.bg}
                  />
                </View>
                <Text style={styles.timeText}>{time}</Text>
              </View>

              <Text style={[styles.alertTitle, { fontSize: fontSize(15, acc) }]}>
                {alert.title}
              </Text>
              <Text style={[styles.alertBody, { fontSize: fontSize(13, acc) }]}>
                {alert.message}
              </Text>

              <View style={styles.metaFooter}>
                <Ionicons name="location" size={14} color={COLORS.textMuted} />
                <Text style={styles.metaText}>
                  Geo-Target: {alert.targetBarangays.join(', ')} (
                  {alert.targetMunicipalities.join(', ')}) • Source: {alert.issuedBy}
                </Text>
              </View>
            </SectionCard>
          </TouchableOpacity>
        );
      })}

      {/* Confirmed Active Hazard Zones */}
      <Text style={styles.sectionHeading}>
        Confirmed Camarines Norte Hazard Layers ({confirmedHazards.length})
      </Text>
      <View style={[styles.hzGrid, isWide && styles.hzGridWide]}>
        {confirmedHazards.map((hz) => {
          const sev = SEVERITY_META[hz.severity];
          return (
            <SectionCard
              key={hz.id}
              accessibilityMode={acc}
              style={{
                ...(isWide ? { width: '48.8%' } : {}),
                gap: 6,
              }}
            >
              <View style={styles.rowBetween}>
                <Badge
                  label={`${hz.source} • ${sev.label}`}
                  color={sev.color}
                  bg={sev.bg}
                />
                <Text style={styles.refCode}>{hz.advisoryRef}</Text>
              </View>
              <Text style={[styles.alertTitle, { fontSize: fontSize(14, acc) }]}>
                {hz.name}
              </Text>
              <Text style={[styles.alertBody, { fontSize: fontSize(12, acc) }]}>
                {hz.description}
              </Text>
              <Text style={styles.metaText}>
                Radius: {(hz.radiusMeters / 1000).toFixed(2)} km • Affected:{' '}
                {hz.affectedBarangays.join(', ')}
              </Text>
            </SectionCard>
          );
        })}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.md, paddingBottom: 32, gap: 12 },
  contentWide: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    padding: SPACING.lg,
  },
  title: { fontWeight: '900', color: COLORS.textPrimary },
  sub: { color: COLORS.textSecondary, lineHeight: 18 },
  sectionHeading: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy900,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 6,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  timeText: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted },
  alertTitle: { fontWeight: '800', color: COLORS.textPrimary },
  alertBody: { color: COLORS.textSecondary, lineHeight: 19 },
  metaFooter: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  metaText: { fontSize: 11, color: COLORS.textMuted, flex: 1 },
  refCode: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  hzGrid: { gap: 10 },
  hzGridWide: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
