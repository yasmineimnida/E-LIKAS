import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ELikasMap } from '../../components/ELikasMap';
import { Badge, SectionCard } from '../../components/CommonUI';
import { useELikas } from '../../context/ELikasContext';
import { CAMARINES_NORTE_MUNICIPALITIES } from '../../data/camarinesNorteData';
import { isSegmentPassable } from '../../engine/aiRoutingEngine';
import {
  COLORS,
  DISASTER_META,
  EVAC_STATUS_META,
  RADIUS,
  ROAD_STATUS_META,
  SEVERITY_META,
  SHELTER_STATUS_META,
  SPACING,
  VULNERABILITY_LABELS,
} from '../../theme/tokens';
import {
  AlertCategory,
  AlertSeverity,
  DisasterType,
  RoadStatus,
  ShelterStatus,
} from '../../types/models';

export type AdminTabKey = 'command' | 'feeds' | 'shelters' | 'checkins';

export const AdminDashboard: React.FC<{ activeTab: AdminTabKey }> = ({
  activeTab,
}) => {
  const { width } = useWindowDimensions();
  const isWide = width >= 960;

  const {
    profile,
    roadNodes,
    roadSegments,
    hazards,
    centers,
    agencyFeed,
    checkIns,
    calculatedRoute,
    mapLayers,
    toggleMapLayer,
    isOfflineMode,
    pullLiveAgencyUpdate,
    confirmFeedItemAsAlert,
    dismissFeedItem,
    updateRoadStatus,
    updateShelterProfile,
    issueManualBroadcast,
    adminConfirmSafeArrival,
    adminDispatchSar,
  } = useELikas();

  const [selectedRoadId, setSelectedRoadId] = useState<string | null>(
    'r_gahonon_bridge'
  );
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [broadcastCategory, setBroadcastCategory] =
    useState<AlertCategory>('evacuation_order');
  const [broadcastSeverity, setBroadcastSeverity] =
    useState<AlertSeverity>('critical');
  const [broadcastDisaster, setBroadcastDisaster] =
    useState<DisasterType>('flood');
  const [broadcastMunicipality, setBroadcastMunicipality] = useState('Daet');
  const [broadcastBarangays, setBroadcastBarangays] = useState<string[]>([
    'Bagasbas',
    'Gahonon',
  ]);

  const kpis = useMemo(() => {
    const confirmedSafe = checkIns.filter(
      (c) => c.status === 'admin_confirmed_safe'
    ).length;
    const selfSafe = checkIns.filter(
      (c) => c.status === 'self_reported_safe'
    ).length;
    const sosCount = checkIns.filter(
      (c) => c.status === 'needs_assistance'
    ).length;
    const vulnerableCount = checkIns.filter(
      (c) => c.vulnerabilities.length > 0
    ).length;
    const blockedRoads = roadSegments.filter((r) => !isSegmentPassable(r)).length;
    const pendingFeeds = agencyFeed.filter(
      (f) => f.status === 'pending_review'
    ).length;
    const totalOccupancy = centers.reduce((s, c) => s + c.currentOccupancy, 0);
    const totalCapacity = centers.reduce((s, c) => s + c.capacity, 0);
    return {
      confirmedSafe,
      selfSafe,
      sosCount,
      vulnerableCount,
      blockedRoads,
      pendingFeeds,
      totalOccupancy,
      totalCapacity,
    };
  }, [checkIns, roadSegments, agencyFeed, centers]);

  const vulnerabilityBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    checkIns.forEach((ci) => {
      ci.vulnerabilities.forEach((v) => {
        map[v] = (map[v] || 0) + 1;
      });
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [checkIns]);

  const handleSendBroadcast = () => {
    if (!broadcastTitle.trim() || !broadcastMsg.trim()) return;
    issueManualBroadcast({
      title: broadcastTitle,
      message: broadcastMsg,
      category: broadcastCategory,
      severity: broadcastSeverity,
      disasterType: broadcastDisaster,
      targetMunicipalities: [broadcastMunicipality],
      targetBarangays:
        broadcastBarangays.length > 0 ? broadcastBarangays : ['All Barangays'],
    });
    setBroadcastTitle('');
    setBroadcastMsg('');
  };

  // ================= TAB 1: COMMAND MAP & DYNAMIC ROAD CONTROL =================
  if (activeTab === 'command') {
    const activeRouteSegs = new Set(calculatedRoute?.segmentIds ?? []);
    const sortedRoads = [...roadSegments].sort((a, b) => {
      const aOn = activeRouteSegs.has(a.id) ? 1 : 0;
      const bOn = activeRouteSegs.has(b.id) ? 1 : 0;
      if (aOn !== bOn) return bOn - aOn;
      const aBlocked = !isSegmentPassable(a) ? 1 : 0;
      const bBlocked = !isSegmentPassable(b) ? 1 : 0;
      return bBlocked - aBlocked;
    });

    return (
      <ScrollView
        style={styles.page}
        contentContainerStyle={[styles.content, isWide && styles.contentWide]}
      >
        {/* Top Command KPI Strip */}
        <View style={styles.kpiRow}>
          <View style={[styles.kpiCard, { borderTopColor: COLORS.safe }]}>
            <Text style={styles.kpiLabel}>Verified Safe</Text>
            <Text style={[styles.kpiVal, { color: COLORS.safe }]}>
              {kpis.confirmedSafe}
              <Text style={styles.kpiSub}> (+{kpis.selfSafe} pending)</Text>
            </Text>
          </View>
          <View style={[styles.kpiCard, { borderTopColor: COLORS.danger }]}>
            <Text style={styles.kpiLabel}>Active SOS / Rescue</Text>
            <Text style={[styles.kpiVal, { color: COLORS.danger }]}>
              {kpis.sosCount}
            </Text>
          </View>
          <View style={[styles.kpiCard, { borderTopColor: COLORS.violet }]}>
            <Text style={styles.kpiLabel}>Vulnerable Tracked</Text>
            <Text style={[styles.kpiVal, { color: COLORS.violet }]}>
              {kpis.vulnerableCount}
            </Text>
          </View>
          <View style={[styles.kpiCard, { borderTopColor: COLORS.warning }]}>
            <Text style={styles.kpiLabel}>Impassable Roads</Text>
            <Text style={[styles.kpiVal, { color: COLORS.warning }]}>
              {kpis.blockedRoads}
            </Text>
          </View>
          <View style={[styles.kpiCard, { borderTopColor: COLORS.info }]}>
            <Text style={styles.kpiLabel}>Shelter Occupancy</Text>
            <Text style={[styles.kpiVal, { color: COLORS.info }]}>
              {kpis.totalOccupancy}/{kpis.totalCapacity}
            </Text>
          </View>
        </View>

        <View style={[styles.split, isWide && styles.splitWide]}>
          {/* Left: Live GIS Command Map */}
          <View style={{ flex: isWide ? 1.35 : undefined, gap: 10 }}>
            <SectionCard style={{ padding: 12, gap: 10 }}>
              <View style={styles.rowBetween}>
                <View>
                  <Text style={styles.cardTitle}>
                    Camarines Norte Live Evacuation & Road Command Map
                  </Text>
                  <Text style={styles.subText}>
                    Click any road segment on the map or right console to mark it Flooded / Collapsed and watch AI Dynamic Route Recalculation trigger live.
                  </Text>
                </View>
              </View>

              <View style={styles.chipWrap}>
                {(
                  [
                    ['hazards', 'Hazards'],
                    ['terrain', 'Terrain'],
                    ['roads', 'Road Graph'],
                    ['centers', 'Shelters'],
                    ['route', 'Civilian AI Route'],
                    ['civilians', 'Live Civilians & SOS'],
                  ] as const
                ).map(([k, lbl]) => (
                  <TouchableOpacity
                    key={k}
                    style={[
                      styles.layerChip,
                      mapLayers[k] && styles.layerChipOn,
                    ]}
                    onPress={() => toggleMapLayer(k)}
                  >
                    <Text
                      style={[
                        styles.layerText,
                        mapLayers[k] && { color: '#FFFFFF' },
                      ]}
                    >
                      {lbl}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <ELikasMap
                role="admin"
                userLocation={profile.lastLocation}
                roadNodes={roadNodes}
                roadSegments={roadSegments}
                hazards={hazards}
                centers={centers}
                calculatedRoute={calculatedRoute}
                checkIns={checkIns}
                layers={mapLayers}
                isOfflineMode={isOfflineMode}
                height={isWide ? 520 : 350}
                onSelectRoad={(segId) => setSelectedRoadId(segId)}
              />
            </SectionCard>
          </View>

          {/* Right: Feature 4 Dynamic Road Closure Control Console */}
          <View style={{ flex: isWide ? 1 : undefined, gap: 12 }}>
            <SectionCard style={{ gap: 10 }}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>
                    Road Passability & Dynamic Route Recalculation
                  </Text>
                  <Text style={styles.subText}>
                    Segments highlighted in green are actively used by evacuees. Blocking one triggers instant AI rerouting + push alert.
                  </Text>
                </View>
              </View>

              <ScrollView style={{ maxHeight: isWide ? 510 : 420 }} nestedScrollEnabled>
                <View style={{ gap: 8 }}>
                  {sortedRoads.map((seg) => {
                    const meta = ROAD_STATUS_META[seg.status];
                    const onActive = activeRouteSegs.has(seg.id);
                    const isSel = selectedRoadId === seg.id;
                    return (
                      <TouchableOpacity
                        key={seg.id}
                        onPress={() => setSelectedRoadId(seg.id)}
                        style={[
                          styles.roadCard,
                          onActive && styles.roadCardActiveRoute,
                          isSel && { borderColor: COLORS.navy900, borderWidth: 2 },
                        ]}
                      >
                        <View style={styles.rowBetween}>
                          <Text style={styles.roadName}>{seg.name}</Text>
                          <Badge
                            label={meta.label}
                            color={meta.color}
                            bg={meta.bg}
                          />
                        </View>
                        <View style={styles.rowGap}>
                          <Text style={styles.roadMeta}>
                            {seg.distanceKm} km{seg.isBridge ? ' • Bridge' : ''}
                            {seg.isElevated ? ' • Elevated' : ''}
                          </Text>
                          {onActive && (
                            <Badge
                              label="ON ACTIVE CIVILIAN ROUTE"
                              color={COLORS.safe}
                              bg={COLORS.safeBg}
                            />
                          )}
                        </View>

                        <View style={styles.roadActions}>
                          {(
                            [
                              ['passable', 'Passable', COLORS.safe],
                              ['congested', 'Congested', COLORS.warning],
                              ['flooded', 'Mark Flooded', COLORS.danger],
                              ['collapsed', 'Collapsed', '#991B1B'],
                              ['debris_blocked', 'Debris', '#B91C1C'],
                            ] as Array<[RoadStatus, string, string]>
                          ).map(([st, lbl, col]) => {
                            const current = seg.status === st;
                            return (
                              <TouchableOpacity
                                key={st}
                                style={[
                                  styles.roadStatusBtn,
                                  current && {
                                    backgroundColor: col,
                                    borderColor: col,
                                  },
                                ]}
                                onPress={() => updateRoadStatus(seg.id, st)}
                              >
                                <Text
                                  style={[
                                    styles.roadStatusBtnText,
                                    current && { color: '#FFFFFF' },
                                  ]}
                                >
                                  {lbl}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            </SectionCard>
          </View>
        </View>
      </ScrollView>
    );
  }

  // ================= TAB 2: PAGASA / PHIVOLCS / NDRRMC FEEDS & BROADCASTS =================
  if (activeTab === 'feeds') {
    const muniBarangays =
      CAMARINES_NORTE_MUNICIPALITIES[broadcastMunicipality] || ['Poblacion'];

    return (
      <ScrollView
        style={styles.page}
        contentContainerStyle={[styles.content, isWide && styles.contentWide]}
      >
        <View style={[styles.split, isWide && styles.splitWide]}>
          {/* Left: Official Agency Feed Verification Queue */}
          <View style={{ flex: 1.15, gap: 12 }}>
            <SectionCard style={{ gap: 10 }}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>
                    PAGASA • PHIVOLCS • NDRRMC Live Hazard Feed
                  </Text>
                  <Text style={styles.subText}>
                    Raw telemetry is automatically flagged here for LGU verification before escalating to civilian push notifications or evacuation orders.
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.syncFeedBtn}
                  onPress={pullLiveAgencyUpdate}
                >
                  <Ionicons name="sync" size={15} color="#FFFFFF" />
                  <Text style={styles.syncFeedText}>Pull Live Feed</Text>
                </TouchableOpacity>
              </View>

              {agencyFeed.map((item) => {
                const sev = SEVERITY_META[item.severity];
                const dis = DISASTER_META[item.disasterType];
                const isPending = item.status === 'pending_review';
                return (
                  <View
                    key={item.id}
                    style={[
                      styles.feedItem,
                      { borderLeftColor: sev.color },
                    ]}
                  >
                    <View style={styles.rowBetween}>
                      <View style={styles.rowGap}>
                        <Badge
                          label={item.source}
                          color="#FFFFFF"
                          bg={COLORS.navy900}
                        />
                        <Badge label={dis.label} color={dis.color} bg={dis.bg} />
                        {item.exceedsAutoThreshold && (
                          <Badge
                            label="⚡ THRESHOLD CROSSED"
                            color={COLORS.danger}
                            bg={COLORS.dangerBg}
                          />
                        )}
                      </View>
                      <Text style={styles.roadMeta}>{item.advisoryRef}</Text>
                    </View>

                    <Text style={styles.feedTitle}>{item.title}</Text>
                    <Text style={styles.feedMetric}>{item.metricLabel}</Text>
                    <Text style={styles.subText}>{item.summary}</Text>
                    <Text style={styles.roadMeta}>
                      Scope: {item.municipality} ({item.affectedBarangays.join(', ')}) • Radius {(item.radiusMeters / 1000).toFixed(1)} km
                    </Text>

                    {isPending ? (
                      <View style={styles.feedActions}>
                        <TouchableOpacity
                          style={[styles.feedBtn, { backgroundColor: COLORS.warning }]}
                          onPress={() => confirmFeedItemAsAlert(item.id, false)}
                        >
                          <Ionicons name="checkmark-circle" size={15} color="#FFFFFF" />
                          <Text style={styles.feedBtnText}>Confirm Early Warning</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.feedBtn, { backgroundColor: COLORS.danger }]}
                          onPress={() => confirmFeedItemAsAlert(item.id, true)}
                        >
                          <Ionicons name="megaphone" size={15} color="#FFFFFF" />
                          <Text style={styles.feedBtnText}>
                            Issue Evacuation Order
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.feedBtnOutline]}
                          onPress={() => dismissFeedItem(item.id)}
                        >
                          <Text style={styles.feedBtnOutlineText}>Dismiss</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <Badge
                        label={`Status: ${item.status.replace(/_/g, ' ').toUpperCase()}`}
                        color={
                          item.status === 'dismissed' ? COLORS.textMuted : COLORS.safe
                        }
                        bg={
                          item.status === 'dismissed'
                            ? COLORS.surfaceMuted
                            : COLORS.safeBg
                        }
                      />
                    )}
                  </View>
                );
              })}
            </SectionCard>
          </View>

          {/* Right: Manual Geo-Targeted Emergency Broadcast Composer */}
          <View style={{ flex: 0.9, gap: 12 }}>
            <SectionCard style={{ gap: 10 }}>
              <Text style={styles.cardTitle}>
                Manual Geo-Targeted Emergency Broadcast
              </Text>
              <Text style={styles.subText}>
                Send targeted push alerts only to civilians in affected Camarines Norte municipalities & barangays.
              </Text>

              <Text style={styles.fieldLabel}>Alert Category</Text>
              <View style={styles.chipWrap}>
                {(
                  [
                    ['evacuation_order', 'Evacuation Order'],
                    ['early_warning', 'Early Warning'],
                    ['shelter_update', 'Shelter Update'],
                    ['all_clear', 'All-Clear'],
                  ] as Array<[AlertCategory, string]>
                ).map(([cat, lbl]) => (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.layerChip,
                      broadcastCategory === cat && styles.layerChipOn,
                    ]}
                    onPress={() => {
                      setBroadcastCategory(cat);
                      setBroadcastSeverity(
                        cat === 'evacuation_order'
                          ? 'critical'
                          : cat === 'all_clear'
                          ? 'info'
                          : 'warning'
                      );
                    }}
                  >
                    <Text
                      style={[
                        styles.layerText,
                        broadcastCategory === cat && { color: '#FFFFFF' },
                      ]}
                    >
                      {lbl}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.fieldLabel}>Disaster Type</Text>
              <View style={styles.chipWrap}>
                {(
                  ['flood', 'typhoon', 'storm_surge', 'earthquake', 'fire', 'heat'] as DisasterType[]
                ).map((d) => (
                  <TouchableOpacity
                    key={d}
                    style={[
                      styles.layerChip,
                      broadcastDisaster === d && {
                        backgroundColor: DISASTER_META[d].color,
                        borderColor: DISASTER_META[d].color,
                      },
                    ]}
                    onPress={() => setBroadcastDisaster(d)}
                  >
                    <Text
                      style={[
                        styles.layerText,
                        broadcastDisaster === d && { color: '#FFFFFF' },
                      ]}
                    >
                      {DISASTER_META[d].label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.fieldLabel}>Target Municipality</Text>
              <View style={styles.chipWrap}>
                {Object.keys(CAMARINES_NORTE_MUNICIPALITIES).map((muni) => (
                  <TouchableOpacity
                    key={muni}
                    style={[
                      styles.layerChip,
                      broadcastMunicipality === muni && styles.layerChipOn,
                    ]}
                    onPress={() => {
                      setBroadcastMunicipality(muni);
                      setBroadcastBarangays([
                        CAMARINES_NORTE_MUNICIPALITIES[muni][0],
                      ]);
                    }}
                  >
                    <Text
                      style={[
                        styles.layerText,
                        broadcastMunicipality === muni && { color: '#FFFFFF' },
                      ]}
                    >
                      {muni}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.fieldLabel}>
                Geo-Targeted Barangays ({broadcastMunicipality})
              </Text>
              <View style={styles.chipWrap}>
                {muniBarangays.map((brgy) => {
                  const sel = broadcastBarangays.includes(brgy);
                  return (
                    <TouchableOpacity
                      key={brgy}
                      style={[styles.layerChip, sel && styles.layerChipOn]}
                      onPress={() =>
                        setBroadcastBarangays((prev) =>
                          sel ? prev.filter((b) => b !== brgy) : [...prev, brgy]
                        )
                      }
                    >
                      <Text
                        style={[styles.layerText, sel && { color: '#FFFFFF' }]}
                      >
                        {brgy}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TextInput
                style={styles.input}
                value={broadcastTitle}
                onChangeText={setBroadcastTitle}
                placeholder="Alert Headline (e.g., Mandatory Evacuation — Brgy. Bagasbas)"
              />
              <TextInput
                style={[styles.input, { minHeight: 84, textAlignVertical: 'top' }]}
                value={broadcastMsg}
                onChangeText={setBroadcastMsg}
                multiline
                placeholder="Detailed LGU instructions, recommended evacuation centers, and safety guidance..."
              />

              <TouchableOpacity
                style={styles.broadcastBtn}
                onPress={handleSendBroadcast}
              >
                <Ionicons name="radio" size={18} color="#FFFFFF" />
                <Text style={styles.broadcastBtnText}>
                  Dispatch Geo-Targeted Push Broadcast
                </Text>
              </TouchableOpacity>
            </SectionCard>
          </View>
        </View>
      </ScrollView>
    );
  }

  // ================= TAB 3: EVACUATION CENTERS MANAGEMENT =================
  if (activeTab === 'shelters') {
    return (
      <ScrollView
        style={styles.page}
        contentContainerStyle={[styles.content, isWide && styles.contentWide]}
      >
        <SectionCard style={{ gap: 6 }}>
          <Text style={styles.cardTitle}>
            Camarines Norte Evacuation Center Live Profiles
          </Text>
          <Text style={styles.subText}>
            Update shelter operational status or live headcount. Marking a shelter FULL, CLOSED, or DAMAGED immediately removes it from AI Geo-Mapping and redirects evacuees.
          </Text>
        </SectionCard>

        <View style={[styles.gridCards, isWide && styles.gridCardsWide]}>
          {centers.map((center) => {
            const stMeta = SHELTER_STATUS_META[center.status];
            const pct = Math.round((center.currentOccupancy / center.capacity) * 100);
            const isActiveTarget = calculatedRoute?.targetCenter.id === center.id;
            return (
              <SectionCard
                key={center.id}
                style={{
                  ...(isWide ? { width: '48.8%' } : {}),
                  gap: 10,
                  borderColor: isActiveTarget ? COLORS.safe : COLORS.border,
                  borderWidth: isActiveTarget ? 2 : 1,
                }}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.rowGap}>
                    <Badge
                      label={stMeta.label}
                      color={stMeta.color}
                      bg={stMeta.bg}
                    />
                    {isActiveTarget && (
                      <Badge
                        label="ACTIVE AI TARGET"
                        color="#FFFFFF"
                        bg={COLORS.safe}
                      />
                    )}
                  </View>
                  <Text style={styles.roadMeta}>
                    {center.municipality} • {center.elevationMeters}m elev
                  </Text>
                </View>

                <Text style={styles.feedTitle}>{center.name}</Text>

                {/* Occupancy Controls */}
                <View style={{ gap: 6 }}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.fieldLabel}>
                      Live Occupancy: {center.currentOccupancy} / {center.capacity} (
                      {pct}%)
                    </Text>
                  </View>
                  <View style={styles.track}>
                    <View
                      style={[
                        styles.fill,
                        {
                          width: `${Math.min(100, pct)}%`,
                          backgroundColor:
                            pct >= 95
                              ? COLORS.danger
                              : pct >= 75
                              ? COLORS.warning
                              : COLORS.safe,
                        },
                      ]}
                    />
                  </View>
                  <View style={styles.rowGap}>
                    {[-25, -5, 5, 25].map((delta) => (
                      <TouchableOpacity
                        key={delta}
                        style={styles.occBtn}
                        onPress={() =>
                          updateShelterProfile(center.id, {
                            currentOccupancy: center.currentOccupancy + delta,
                          })
                        }
                      >
                        <Text style={styles.occBtnText}>
                          {delta > 0 ? `+${delta}` : delta}
                        </Text>
                      </TouchableOpacity>
                    ))}
                    <TouchableOpacity
                      style={[styles.occBtn, { backgroundColor: COLORS.warningBg }]}
                      onPress={() =>
                        updateShelterProfile(center.id, {
                          currentOccupancy: center.capacity,
                          status: 'full',
                        })
                      }
                    >
                      <Text style={[styles.occBtnText, { color: COLORS.warning }]}>
                        Set Full
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Operational Status Toggles */}
                <View style={styles.rowGap}>
                  {(['open', 'full', 'closed', 'damaged'] as ShelterStatus[]).map(
                    (st) => {
                      const active = center.status === st;
                      const m = SHELTER_STATUS_META[st];
                      return (
                        <TouchableOpacity
                          key={st}
                          style={[
                            styles.roadStatusBtn,
                            active && {
                              backgroundColor: m.color,
                              borderColor: m.color,
                            },
                          ]}
                          onPress={() =>
                            updateShelterProfile(center.id, { status: st })
                          }
                        >
                          <Text
                            style={[
                              styles.roadStatusBtnText,
                              active && { color: '#FFFFFF' },
                            ]}
                          >
                            {m.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    }
                  )}
                </View>
              </SectionCard>
            );
          })}
        </View>
      </ScrollView>
    );
  }

  // ================= TAB 4: POST-DISASTER CHECK-INS, VULNERABILITIES & SAR =================
  const sortedCheckIns = [...checkIns].sort((a, b) => {
    const rank = (s: string) =>
      s === 'needs_assistance'
        ? 0
        : s === 'self_reported_safe'
        ? 1
        : s === 'evacuating'
        ? 2
        : 3;
    return rank(a.status) - rank(b.status);
  });

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[styles.content, isWide && styles.contentWide]}
    >
      {/* Aggregate Vulnerability Allocation Panel */}
      <SectionCard style={{ gap: 10 }}>
        <View style={styles.rowBetween}>
          <View>
            <Text style={styles.cardTitle}>
              Phase 3: Post-Disaster Check-In Verification & SAR Prioritization
            </Text>
            <Text style={styles.subText}>
              Confirm civilian arrivals at Camarines Norte evacuation centers (instantly relaying verified safety to linked family contacts) and dispatch rescue teams to vulnerable / SOS residents.
            </Text>
          </View>
        </View>

        <View style={styles.vulnSummaryRow}>
          {vulnerabilityBreakdown.map(([flag, count]) => (
            <View key={flag} style={styles.vulnStatPill}>
              <Text style={styles.vulnStatCount}>{count}</Text>
              <Text style={styles.vulnStatLabel}>
                {VULNERABILITY_LABELS[flag as keyof typeof VULNERABILITY_LABELS] ?? flag}
              </Text>
            </View>
          ))}
        </View>
      </SectionCard>

      {/* Check-In & SAR Action Queue */}
      <View style={{ gap: 10 }}>
        {sortedCheckIns.map((ci) => {
          const stMeta = EVAC_STATUS_META[ci.status];
          const isSos = ci.status === 'needs_assistance';
          const canConfirm = ci.status !== 'admin_confirmed_safe';

          return (
            <SectionCard
              key={ci.id}
              style={{
                borderLeftWidth: 5,
                borderLeftColor: stMeta.color,
                gap: 8,
              }}
            >
              <View style={styles.rowBetween}>
                <View style={styles.rowGap}>
                  <Text style={styles.feedTitle}>{ci.civilianName}</Text>
                  <Badge
                    label={stMeta.label}
                    color={stMeta.color}
                    bg={stMeta.bg}
                  />
                </View>
                <Text style={styles.roadMeta}>
                  {ci.barangay}, {ci.municipality} • {ci.phone}
                </Text>
              </View>

              {ci.vulnerabilities.length > 0 && (
                <View style={styles.chipWrap}>
                  {ci.vulnerabilities.map((v) => (
                    <Badge
                      key={v}
                      label={VULNERABILITY_LABELS[v]}
                      color={COLORS.violet}
                      bg={COLORS.violetBg}
                    />
                  ))}
                </View>
              )}

              <Text style={styles.subText}>{ci.note}</Text>
              <Text style={styles.roadMeta}>
                GPS: {ci.lat.toFixed(4)}, {ci.lng.toFixed(4)}
                {ci.centerName ? ` • Shelter: ${ci.centerName}` : ''}
                {ci.sarTeamAssigned ? ` • Assigned SAR: ${ci.sarTeamAssigned}` : ''}
              </Text>

              <View style={styles.feedActions}>
                {canConfirm && (
                  <TouchableOpacity
                    style={[styles.feedBtn, { backgroundColor: COLORS.safe }]}
                    onPress={() =>
                      adminConfirmSafeArrival(
                        ci.id,
                        ci.centerId ?? 'ec_agro_sports'
                      )
                    }
                  >
                    <Ionicons name="shield-checkmark" size={15} color="#FFFFFF" />
                    <Text style={styles.feedBtnText}>
                      Confirm Arrived Safe at Center
                    </Text>
                  </TouchableOpacity>
                )}

                {isSos && !ci.sarDispatched && (
                  <TouchableOpacity
                    style={[styles.feedBtn, { backgroundColor: COLORS.danger }]}
                    onPress={() =>
                      adminDispatchSar(ci.id, 'PDRRMO Rescue Alpha-1 (4x4 + Medic)')
                    }
                  >
                    <Ionicons name="boat" size={15} color="#FFFFFF" />
                    <Text style={styles.feedBtnText}>
                      Dispatch SAR Rescue Unit
                    </Text>
                  </TouchableOpacity>
                )}

                {ci.sarDispatched && ci.status !== 'admin_confirmed_safe' && (
                  <Badge
                    label={`SAR EN ROUTE: ${ci.sarTeamAssigned}`}
                    color={COLORS.warning}
                    bg={COLORS.warningBg}
                  />
                )}
              </View>
            </SectionCard>
          );
        })}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.md, paddingBottom: 36, gap: 12 },
  contentWide: {
    maxWidth: 1440,
    width: '100%',
    alignSelf: 'center',
    padding: SPACING.lg,
  },
  kpiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    minWidth: 145,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderTopWidth: 4,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
  },
  kpiVal: {
    fontSize: 22,
    fontWeight: '900',
    marginTop: 4,
  },
  kpiSub: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  split: { gap: 14 },
  splitWide: { flexDirection: 'row', alignItems: 'flex-start' },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  cardTitle: { fontSize: 16, fontWeight: '900', color: COLORS.textPrimary },
  subText: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 18 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  layerChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  layerChipOn: {
    backgroundColor: COLORS.navy900,
    borderColor: COLORS.navy900,
  },
  layerText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  roadCard: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  roadCardActiveRoute: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  roadName: { fontSize: 13, fontWeight: '800', color: COLORS.textPrimary },
  roadMeta: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600' },
  roadActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 2 },
  roadStatusBtn: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  roadStatusBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  syncFeedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.info,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
  },
  syncFeedText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  feedItem: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderLeftWidth: 5,
    gap: 6,
  },
  feedTitle: { fontSize: 14, fontWeight: '800', color: COLORS.textPrimary },
  feedMetric: { fontSize: 12, fontWeight: '800', color: COLORS.navy800 },
  feedActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  feedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
  },
  feedBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  feedBtnOutline: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  feedBtnOutlineText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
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
  broadcastBtn: {
    backgroundColor: COLORS.danger,
    paddingVertical: 13,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  broadcastBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  gridCards: { gap: 12 },
  gridCardsWide: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  track: {
    height: 8,
    backgroundColor: COLORS.border,
    borderRadius: RADIUS.pill,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: RADIUS.pill },
  occBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.navy100,
  },
  occBtnText: { fontSize: 12, fontWeight: '800', color: COLORS.navy900 },
  vulnSummaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  vulnStatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.violetBg,
    borderWidth: 1,
    borderColor: COLORS.violetBorder,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  vulnStatCount: { fontSize: 13, fontWeight: '900', color: COLORS.violet },
  vulnStatLabel: { fontSize: 11, fontWeight: '700', color: COLORS.textPrimary },
});
