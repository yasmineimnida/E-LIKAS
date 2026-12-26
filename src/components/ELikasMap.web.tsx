import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { COLORS, DISASTER_META, ROAD_STATUS_META, SHELTER_STATUS_META } from '../theme/tokens';
import { ELikasMapProps } from './mapTypes';

const DAET_RIVER_COORDS: [number, number][] = [
  [14.139, 122.978],
  [14.1305, 122.9705],
  [14.124, 122.9655],
  [14.1188, 122.9612],
  [14.1145, 122.965],
  [14.1105, 122.974],
  [14.107, 122.989],
];

const BAGASBAS_COAST_COORDS: [number, number][] = [
  [14.178, 122.912],
  [14.156, 122.952],
  [14.1395, 122.9855],
  [14.128, 122.996],
  [14.111, 123.016],
];

// Inject crisp custom map styles once for pulsing beacons & clean tooltips
let styleInjected = false;
function ensureCustomLeafletStyles() {
  if (styleInjected || typeof document === 'undefined') return;
  styleInjected = true;
  const style = document.createElement('style');
  style.textContent = `
    .elikas-map-root .leaflet-container {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #dbeafe;
    }
    .elikas-offline .leaflet-container {
      background: #0d1b2a !important;
    }
    @keyframes elikasPulse {
      0% { transform: scale(0.9); opacity: 0.95; }
      70% { transform: scale(1.75); opacity: 0; }
      100% { transform: scale(1.75); opacity: 0; }
    }
    .elikas-gps-wrap {
      position: relative;
      width: 24px;
      height: 24px;
    }
    .elikas-gps-ring {
      position: absolute;
      inset: 0;
      border-radius: 999px;
      background: rgba(14, 165, 233, 0.45);
      animation: elikasPulse 1.9s infinite;
    }
    .elikas-gps-dot {
      position: absolute;
      top: 4px;
      left: 4px;
      width: 16px;
      height: 16px;
      border-radius: 999px;
      background: #0284c7;
      border: 3px solid #ffffff;
      box-shadow: 0 2px 8px rgba(2,132,199,0.65);
    }
    .elikas-sos-ring {
      position: absolute;
      inset: -4px;
      border-radius: 999px;
      background: rgba(220, 38, 38, 0.55);
      animation: elikasPulse 1.3s infinite;
    }
    .elikas-center-pin {
      display: flex;
      align-items: center;
      gap: 5px;
      padding: 4px 8px;
      border-radius: 999px;
      color: #ffffff;
      font-size: 11px;
      font-weight: 700;
      white-space: nowrap;
      border: 2px solid #ffffff;
      box-shadow: 0 3px 10px rgba(15, 23, 42, 0.35);
      cursor: pointer;
    }
    .elikas-elev-tag {
      background: rgba(15, 23, 42, 0.82);
      color: #e2e8f0;
      font-size: 10px;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 6px;
      border: 1px solid rgba(148, 163, 184, 0.45);
      white-space: nowrap;
    }
    .elikas-blocked-badge {
      background: #dc2626;
      color: #ffffff;
      font-size: 10px;
      font-weight: 800;
      padding: 2px 6px;
      border-radius: 6px;
      border: 1.5px solid #ffffff;
      box-shadow: 0 2px 6px rgba(220,38,38,0.5);
      white-space: nowrap;
    }
  `;
  document.head.appendChild(style);
}

export const ELikasMap: React.FC<ELikasMapProps> = ({
  role,
  userLocation,
  roadNodes,
  roadSegments,
  hazards,
  centers,
  calculatedRoute,
  checkIns,
  layers,
  isOfflineMode,
  height = 420,
  onSelectCenter,
  onSelectRoad,
  onMapClickLocation,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.Layer | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);
  const callbacksRef = useRef({ onSelectCenter, onSelectRoad, onMapClickLocation });
  callbacksRef.current = { onSelectCenter, onSelectRoad, onMapClickLocation };

  // Initialize Leaflet map once
  useEffect(() => {
    ensureCustomLeafletStyles();
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [14.1155, 122.9585],
      zoom: 13,
      zoomControl: true,
      attributionControl: true,
    });

    const overlayGroup = L.layerGroup().addTo(map);
    overlayGroupRef.current = overlayGroup;
    mapRef.current = map;

    map.on('click', (ev: L.LeafletMouseEvent) => {
      if (callbacksRef.current.onMapClickLocation) {
        callbacksRef.current.onMapClickLocation({
          lat: Number(ev.latlng.lat.toFixed(5)),
          lng: Number(ev.latlng.lng.toFixed(5)),
        });
      }
    });

    setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      map.remove();
      mapRef.current = null;
      overlayGroupRef.current = null;
      tileLayerRef.current = null;
    };
  }, []);

  // Switch between Live OpenStreetMap Tiles & Local Offline Vector Grid Layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    if (isOfflineMode) {
      const OfflineGridLayer = L.GridLayer.extend({
        createTile: function (coords: L.Coords) {
          const tile = document.createElement('canvas');
          const size = this.getTileSize();
          tile.width = size.x;
          tile.height = size.y;
          const ctx = tile.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#0d1b2a';
            ctx.fillRect(0, 0, size.x, size.y);
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
            ctx.lineWidth = 1;
            ctx.strokeRect(0, 0, size.x, size.y);
            ctx.beginPath();
            ctx.moveTo(size.x / 2, 0);
            ctx.lineTo(size.x / 2, size.y);
            ctx.moveTo(0, size.y / 2);
            ctx.lineTo(size.x, size.y / 2);
            ctx.stroke();
            ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
            ctx.font = '10px monospace';
            ctx.fillText(`OFFLINE CACHE ${coords.z}/${coords.x}/${coords.y}`, 8, 18);
          }
          return tile;
        },
      });
      const offlineLayer = new (OfflineGridLayer as unknown as new () => L.GridLayer)();
      offlineLayer.addTo(map);
      tileLayerRef.current = offlineLayer;
    } else {
      const osmLayer = L.tileLayer(
        'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        {
          attribution: '&copy; OpenStreetMap contributors | e-Likas Camarines Norte',
          maxZoom: 18,
        }
      );
      osmLayer.addTo(map);
      tileLayerRef.current = osmLayer;
    }
  }, [isOfflineMode]);

  // Redraw GIS layers reactively
  useEffect(() => {
    const map = mapRef.current;
    const group = overlayGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const nodesById = new Map(roadNodes.map((n) => [n.id, n]));

    // 1. Terrain Layer (Daet River, Coastline, Elevation Contours/Markers)
    if (layers.terrain) {
      L.polyline(DAET_RIVER_COORDS, {
        color: '#0284c7',
        weight: 5,
        opacity: isOfflineMode ? 0.85 : 0.55,
      })
        .bindTooltip('Daet River Waterway (Flood Channel)', { sticky: true })
        .addTo(group);

      L.polyline(BAGASBAS_COAST_COORDS, {
        color: '#06b6d4',
        weight: 3,
        dashArray: '6, 6',
        opacity: 0.75,
      })
        .bindTooltip('Camarines Norte Pacific Coastline (Storm Surge Exposure)', {
          sticky: true,
        })
        .addTo(group);

      roadNodes.forEach((node) => {
        if (node.elevationMeters >= 24 || node.elevationMeters <= 5) {
          const isHigh = node.elevationMeters >= 24;
          const tag = L.divIcon({
            className: '',
            html: `<div class="elikas-elev-tag" style="border-color:${
              isHigh ? '#10b981' : '#38bdf8'
            };color:${isHigh ? '#a7f3d0' : '#bae6fd'}">${
              isHigh ? '▲' : '▼'
            } ${node.elevationMeters}m ${node.barangay}</div>`,
            iconSize: [110, 20],
            iconAnchor: [55, 10],
          });
          L.marker([node.lat, node.lng], { icon: tag, interactive: false }).addTo(group);
        }
      });
    }

    // 2. Confirmed Hazard Zones Layer
    if (layers.hazards) {
      hazards
        .filter((h) => h.verificationStatus === 'confirmed')
        .forEach((hz) => {
          const meta = DISASTER_META[hz.type];
          const color =
            hz.severity === 'critical'
              ? COLORS.danger
              : hz.severity === 'high'
              ? '#ea580c'
              : meta.color;

          L.circle([hz.center.lat, hz.center.lng], {
            radius: hz.radiusMeters,
            color,
            weight: 2,
            dashArray: hz.severity === 'critical' ? undefined : '6, 4',
            fillColor: color,
            fillOpacity: hz.severity === 'critical' ? 0.25 : 0.16,
          })
            .bindPopup(
              `<div style="min-width:190px">
                <strong style="color:${color}">${hz.name}</strong><br/>
                <span style="font-size:11px;color:#475569">${hz.source} • ${hz.advisoryRef}</span><br/>
                <p style="margin:6px 0 2px;font-size:12px">${hz.description}</p>
                <span style="font-size:11px">Affected: ${hz.affectedBarangays.join(', ')}</span>
              </div>`
            )
            .addTo(group);
        });
    }

    // 3. Road Network Layer (with live passable / congested / blocked states)
    if (layers.roads) {
      roadSegments.forEach((seg) => {
        const from = nodesById.get(seg.fromNodeId);
        const to = nodesById.get(seg.toNodeId);
        if (!from || !to) return;
        const meta = ROAD_STATUS_META[seg.status];
        const blocked = !meta.passable;

        const poly = L.polyline(
          [
            [from.lat, from.lng],
            [to.lat, to.lng],
          ],
          {
            color: blocked
              ? COLORS.danger
              : seg.status === 'congested'
              ? COLORS.warning
              : isOfflineMode
              ? '#64748b'
              : '#475569',
            weight: blocked ? 6 : seg.status === 'congested' ? 4 : 2.8,
            opacity: blocked ? 0.95 : 0.65,
            dashArray: blocked
              ? '3, 7'
              : seg.status === 'congested'
              ? '8, 6'
              : undefined,
          }
        );

        poly.bindTooltip(
          `${seg.name} — ${meta.label} (${seg.distanceKm} km)${
            role === 'admin' ? ' [Click to manage]' : ''
          }`,
          { sticky: true }
        );

        if (callbacksRef.current.onSelectRoad) {
          poly.on('click', (e) => {
            L.DomEvent.stopPropagation(e);
            callbacksRef.current.onSelectRoad?.(seg.id);
          });
        }
        poly.addTo(group);

        if (blocked) {
          const midLat = (from.lat + to.lat) / 2;
          const midLng = (from.lng + to.lng) / 2;
          const badge = L.divIcon({
            className: '',
            html: `<div class="elikas-blocked-badge">✕ ${seg.status.replace('_', ' ').toUpperCase()}</div>`,
            iconSize: [110, 22],
            iconAnchor: [55, 11],
          });
          const m = L.marker([midLat, midLng], { icon: badge });
          if (callbacksRef.current.onSelectRoad) {
            m.on('click', (e) => {
              L.DomEvent.stopPropagation(e);
              callbacksRef.current.onSelectRoad?.(seg.id);
            });
          }
          m.addTo(group);
        }
      });
    }

    // 4. AI-Calculated Safest Evacuation Route Polyline
    if (layers.route && calculatedRoute && calculatedRoute.polyline.length >= 2) {
      const coords = calculatedRoute.polyline.map(
        (p) => [p.lat, p.lng] as [number, number]
      );
      // Halo glow
      L.polyline(coords, {
        color: '#064e3b',
        weight: 9,
        opacity: 0.4,
      }).addTo(group);

      // Primary bright emerald path
      L.polyline(coords, {
        color: '#10b981',
        weight: 5,
        opacity: 0.98,
      })
        .bindTooltip(
          `AI Safe Route → ${calculatedRoute.targetCenter.name} (${calculatedRoute.totalDistanceKm} km • Safety ${calculatedRoute.safetyScore}/100)`,
          { sticky: true }
        )
        .addTo(group);
    }

    // 5. Verified Evacuation Centers Layer
    if (layers.centers) {
      centers.forEach((center) => {
        const statusMeta = SHELTER_STATUS_META[center.status];
        const isRecommended = calculatedRoute?.targetCenter.id === center.id;
        const bg = isRecommended ? '#059669' : statusMeta.color;
        const pct = Math.round((center.currentOccupancy / center.capacity) * 100);

        const icon = L.divIcon({
          className: '',
          html: `<div class="elikas-center-pin" style="background:${bg};${
            isRecommended ? 'transform:scale(1.08);box-shadow:0 0 0 3px rgba(16,185,129,0.4);' : ''
          }">
            <span>${isRecommended ? '★' : '⌂'}</span>
            <span>${center.name.split(' ').slice(0, 3).join(' ')} (${pct}%)</span>
          </div>`,
          iconSize: [165, 28],
          iconAnchor: [82, 14],
        });

        const marker = L.marker([center.lat, center.lng], { icon });
        marker.bindPopup(
          `<div style="min-width:210px">
            <strong>${center.name}</strong><br/>
            <span style="color:${statusMeta.color};font-weight:700">${statusMeta.label}</span>
            • Occupancy: ${center.currentOccupancy}/${center.capacity} (${pct}%)<br/>
            <span style="font-size:11px;color:#475569">Elevation: ${center.elevationMeters}m • ${center.municipality}</span><br/>
            <span style="font-size:11px">Equipped: ${center.equippedFor.join(', ')}</span><br/>
            <span style="font-size:11px">PWD Ramp: ${center.accessibility.pwdRamp ? 'Yes' : 'No'} • Medical: ${center.accessibility.medicalStation ? 'Yes' : 'No'}</span>
          </div>`
        );
        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          callbacksRef.current.onSelectCenter?.(center.id);
        });
        marker.addTo(group);
      });
    }

    // 6. Live Civilians & SOS Beacons (Admin View)
    if (role === 'admin' && layers.civilians) {
      checkIns.forEach((ci) => {
        const isSos = ci.status === 'needs_assistance';
        const dotColor = isSos
          ? COLORS.danger
          : ci.status === 'admin_confirmed_safe'
          ? '#047857'
          : ci.status === 'self_reported_safe'
          ? COLORS.safe
          : '#ea580c';

        const icon = L.divIcon({
          className: '',
          html: `<div style="position:relative;width:18px;height:18px">
            ${isSos ? '<div class="elikas-sos-ring"></div>' : ''}
            <div style="width:14px;height:14px;border-radius:999px;background:${dotColor};border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.4)"></div>
          </div>`,
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        });

        L.marker([ci.lat, ci.lng], { icon })
          .bindPopup(
            `<div style="min-width:180px">
              <strong>${ci.civilianName}</strong> (${ci.barangay})<br/>
              <span style="color:${dotColor};font-weight:700">${ci.status.replace(/_/g, ' ').toUpperCase()}</span><br/>
              ${
                ci.vulnerabilities.length > 0
                  ? `<span style="font-size:11px;color:#7c3aed">Vulnerable: ${ci.vulnerabilities.join(', ')}</span><br/>`
                  : ''
              }
              <span style="font-size:11px">${ci.note}</span>
            </div>`
          )
          .addTo(group);
      });
    }

    // 7. Current Civilian GPS Marker
    const gpsIcon = L.divIcon({
      className: '',
      html: `<div class="elikas-gps-wrap"><div class="elikas-gps-ring"></div><div class="elikas-gps-dot"></div></div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });
    L.marker([userLocation.lat, userLocation.lng], { icon: gpsIcon })
      .bindPopup(
        `<strong>${role === 'admin' ? 'Tracked Civilian GPS' : 'Your Live GPS Position'}</strong><br/>
         Lat: ${userLocation.lat.toFixed(5)}, Lng: ${userLocation.lng.toFixed(5)}`
      )
      .addTo(group);
  }, [
    role,
    userLocation,
    roadNodes,
    roadSegments,
    hazards,
    centers,
    calculatedRoute,
    checkIns,
    layers,
    isOfflineMode,
  ]);

  return (
    <View style={[styles.wrapper, { height }]}>
      <div
        ref={containerRef}
        className={`elikas-map-root ${isOfflineMode ? 'elikas-offline' : ''}`}
        style={{ width: '100%', height: '100%', borderRadius: 14, overflow: 'hidden' }}
      />
      <View style={styles.legendBadge} pointerEvents="none">
        <View
          style={[
            styles.statusDot,
            { backgroundColor: isOfflineMode ? COLORS.offlineAccent : COLORS.safeBright },
          ]}
        />
        <Text style={styles.legendText}>
          {isOfflineMode
            ? 'OFFLINE CACHED GIS VECTOR MAP (ON-DEVICE AI)'
            : 'OPENSTREETMAP + LEAFLET LIVE GIS • CAMARINES NORTE'}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
    position: 'relative',
    backgroundColor: '#0d1b2a',
  },
  legendBadge: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    zIndex: 999,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(11, 31, 58, 0.88)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    color: '#F8FAFC',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
});
