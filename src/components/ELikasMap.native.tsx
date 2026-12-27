import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { CAMARINES_NORTE_CENTER } from '../data/camarinesNorteReference';
import {
  COLORS,
  DISASTER_META,
  formatCapacityDisplay,
  ROAD_STATUS_META,
  SHELTER_STATUS_META,
} from '../theme/tokens';
import type { ELikasMapProps } from './mapTypes';

/**
 * Pure offline-first native map renderer with strict HTML/script escaping.
 * - Offline (`isOffline === true`): ZERO remote `<script>` or `<link>` tags;
 *   renders a self-contained interactive pan/zoom/tap SVG vector map.
 * - Online: uses OpenStreetMap tiles via Leaflet with automatic local vector fallback.
 */
export const ELikasMap: React.FC<ELikasMapProps> = ({
  userLocation,
  userLocationLabel,
  roadNodes,
  roadSegments,
  hazards,
  centers,
  calculatedRoute,
  layers,
  isOffline,
  isDemoMode,
  height = 380,
  onSelectCenter,
  onMapClickLocation,
}) => {
  const html = useMemo(() => {
    const safeJson = JSON.stringify({
      center: userLocation ?? CAMARINES_NORTE_CENTER,
      userLocation,
      userLocationLabel: userLocationLabel || 'Your Location',
      roadNodes,
      roadSegments,
      hazards: hazards.map((h) => ({
        ...h,
        color:
          h.severity === 'critical'
            ? COLORS.danger
            : h.severity === 'high'
            ? '#ea580c'
            : DISASTER_META[h.type].color,
      })),
      centers: centers.map((c) => ({
        ...c,
        statusColor: SHELTER_STATUS_META[c.operationalStatus].color,
        statusLabel: SHELTER_STATUS_META[c.operationalStatus].label,
        capacityLine: formatCapacityDisplay(c),
        isRecommended: calculatedRoute?.targetCenter.id === c.id,
      })),
      routePolyline: calculatedRoute?.polyline ?? [],
      layers,
      isOffline,
      roadMeta: ROAD_STATUS_META,
    })
      .replace(/</g, '\\u003c')
      .replace(/>/g, '\\u003e')
      .replace(/&/g, '\\u0026');

    const remoteHead = isOffline
      ? ''
      : `<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />`;
    const remoteScript = isOffline
      ? ''
      : `<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>`;

    return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  ${remoteHead}
  <style>
    html, body, #map { margin:0; padding:0; width:100%; height:100%; background:#0d1b2a; font-family: -apple-system, sans-serif; overflow:hidden; }
    .pin { padding:3px 7px; border-radius:999px; color:#fff; font-size:10px; font-weight:700; border:2px solid #fff; white-space:nowrap; }
    .offline-svg { width:100%; height:100%; display:block; touch-action:manipulation; }
    .zoom-controls { position:absolute; top:10px; right:10px; display:flex; flex-direction:column; gap:6px; z-index:20; }
    .zoom-btn { width:34px; height:34px; border-radius:8px; border:1px solid #334155; background:rgba(15,23,42,0.9); color:#fff; font-size:18px; font-weight:700; }
  </style>
</head>
<body>
  <div id="map"></div>
  ${remoteScript}
  <script>
    const data = ${safeJson};
    const esc = (s) => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
    const post = (msg) => {
      if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(msg));
    };

    function renderSelfContainedVectorMap() {
      const el = document.getElementById('map');
      const minLat = 14.062, maxLat = 14.182, minLng = 122.898, maxLng = 123.022;
      const toX = (lng) => ((lng - minLng) / (maxLng - minLng)) * 1000;
      const toY = (lat) => (1 - (lat - minLat) / (maxLat - minLat)) * 700;
      const nodesById = Object.fromEntries(data.roadNodes.map(n => [n.id, n]));

      let zoom = 1;
      function draw() {
        const vbW = 1000 / zoom;
        const vbH = 700 / zoom;
        const cx = toX(data.center.lng);
        const cy = toY(data.center.lat);
        const vx = Math.max(0, Math.min(1000 - vbW, cx - vbW / 2));
        const vy = Math.max(0, Math.min(700 - vbH, cy - vbH / 2));

        let svg = '<svg id="vecSvg" class="offline-svg" viewBox="'+vx+' '+vy+' '+vbW+' '+vbH+'" xmlns="http://www.w3.org/2000/svg">';
        svg += '<rect x="0" y="0" width="1000" height="700" fill="#0d1b2a"/>';
        for (let x = 0; x <= 1000; x += 100) svg += '<line x1="'+x+'" y1="0" x2="'+x+'" y2="700" stroke="#1e3a5f" stroke-width="1"/>';
        for (let y = 0; y <= 700; y += 100) svg += '<line x1="0" y1="'+y+'" x2="1000" y2="'+y+'" stroke="#1e3a5f" stroke-width="1"/>';

        if (data.layers.hazards) {
          data.hazards.forEach(h => {
            const r = Math.max(20, (h.radiusMeters / 111320) / (maxLat - minLat) * 700);
            svg += '<circle cx="'+toX(h.center.lng)+'" cy="'+toY(h.center.lat)+'" r="'+r+'" fill="'+esc(h.color)+'" fill-opacity="0.25" stroke="'+esc(h.color)+'" stroke-width="2.5"/>';
          });
        }
        if (data.layers.roads) {
          data.roadSegments.forEach(s => {
            const a = nodesById[s.fromNodeId], b = nodesById[s.toNodeId];
            if (!a || !b) return;
            const m = data.roadMeta[s.status] || { passable: true };
            svg += '<line x1="'+toX(a.lng)+'" y1="'+toY(a.lat)+'" x2="'+toX(b.lng)+'" y2="'+toY(b.lat)+'" stroke="'+(m.passable ? '#64748b' : '#dc2626')+'" stroke-width="'+(m.passable ? 3 : 6)+'" stroke-dasharray="'+(m.passable ? '' : '6,6')+'"/>';
          });
        }
        if (data.layers.route && data.routePolyline.length > 1) {
          const pts = data.routePolyline.map(p => toX(p.lng)+','+toY(p.lat)).join(' ');
          svg += '<polyline points="'+pts+'" fill="none" stroke="#10b981" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>';
        }
        if (data.layers.centers) {
          data.centers.forEach(c => {
            const px = toX(c.lng), py = toY(c.lat);
            const col = c.isRecommended ? '#10b981' : esc(c.statusColor);
            svg += '<g data-center="'+esc(c.id)+'" style="cursor:pointer">';
            svg += '<circle cx="'+px+'" cy="'+py+'" r="11" fill="'+col+'" stroke="#fff" stroke-width="2.5"/>';
            svg += '<text x="'+(px+14)+'" y="'+(py+4)+'" fill="#f8fafc" font-size="13" font-weight="bold">'+esc(c.name.slice(0,22))+'</text>';
            svg += '</g>';
          });
        }
        if (data.userLocation) {
          svg += '<circle cx="'+toX(data.userLocation.lng)+'" cy="'+toY(data.userLocation.lat)+'" r="11" fill="#0ea5e9" stroke="#fff" stroke-width="3"/>';
        }
        svg += '</svg>';
        svg += '<div class="zoom-controls"><button class="zoom-btn" id="zIn">+</button><button class="zoom-btn" id="zOut">−</button></div>';
        el.innerHTML = svg;

        document.getElementById('zIn').onclick = () => { zoom = Math.min(3, zoom + 0.4); draw(); };
        document.getElementById('zOut').onclick = () => { zoom = Math.max(1, zoom - 0.4); draw(); };
        el.querySelectorAll('[data-center]').forEach(node => {
          node.addEventListener('click', (e) => {
            e.stopPropagation();
            post({ type: 'selectCenter', id: node.getAttribute('data-center') });
          });
        });
      }
      draw();
    }

    if (data.isOffline || typeof L === 'undefined') {
      renderSelfContainedVectorMap();
    } else {
      const map = L.map('map').setView([data.center.lat, data.center.lng], 13);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(map);
      const nodesById = Object.fromEntries(data.roadNodes.map(n => [n.id, n]));

      map.on('click', (e) => post({ type: 'mapClick', lat: e.latlng.lat, lng: e.latlng.lng }));

      if (data.layers.hazards) {
        data.hazards.forEach(h => {
          L.circle([h.center.lat, h.center.lng], {
            radius: h.radiusMeters, color: h.color, fillColor: h.color, fillOpacity: 0.24, weight: 2
          }).bindPopup('<b>'+esc(h.name)+'</b><br/>'+esc(h.description)).addTo(map);
        });
      }
      if (data.layers.roads) {
        data.roadSegments.forEach(s => {
          const a = nodesById[s.fromNodeId], b = nodesById[s.toNodeId];
          if (!a || !b) return;
          const m = data.roadMeta[s.status] || { passable: true };
          L.polyline([[a.lat, a.lng], [b.lat, b.lng]], {
            color: m.passable ? (s.status === 'congested' ? '#d97706' : '#475569') : '#dc2626',
            weight: m.passable ? 3 : 6,
            dashArray: m.passable ? null : '4,6'
          }).addTo(map);
        });
      }
      if (data.layers.route && data.routePolyline.length > 1) {
        L.polyline(data.routePolyline.map(p => [p.lat, p.lng]), {
          color: '#10b981', weight: 6, opacity: 0.95
        }).addTo(map);
      }
      if (data.layers.centers) {
        data.centers.forEach(c => {
          const icon = L.divIcon({
            className: '',
            html: '<div class="pin" style="background:'+(c.isRecommended ? '#059669' : esc(c.statusColor))+'">'+(c.isRecommended ? '★ ' : '')+esc(c.name.split(' ').slice(0,2).join(' '))+'</div>'
          });
          const mk = L.marker([c.lat, c.lng], { icon })
            .bindPopup('<b>'+esc(c.name)+'</b><br/>'+esc(c.statusLabel)+'<br/>'+esc(c.capacityLine))
            .addTo(map);
          mk.on('click', () => post({ type: 'selectCenter', id: c.id }));
        });
      }
      if (data.userLocation) {
        L.circleMarker([data.userLocation.lat, data.userLocation.lng], {
          radius: 9, color: '#fff', weight: 3, fillColor: '#0284c7', fillOpacity: 1
        }).addTo(map);
      }
    }
  </script>
</body>
</html>`;
  }, [
    userLocation,
    userLocationLabel,
    roadNodes,
    roadSegments,
    hazards,
    centers,
    calculatedRoute,
    layers,
    isOffline,
  ]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const parsed = JSON.parse(event.nativeEvent.data);
      if (parsed.type === 'selectCenter' && onSelectCenter) {
        onSelectCenter(parsed.id);
      } else if (parsed.type === 'mapClick' && onMapClickLocation) {
        onMapClickLocation({ lat: parsed.lat, lng: parsed.lng });
      }
    } catch {
      // Ignore malformed bridge messages
    }
  };

  return (
    <View style={[styles.wrapper, { height }]}>
      <WebView
        originWhitelist={['*']}
        source={{ html }}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled
        style={styles.webview}
      />
      <View style={styles.badge} pointerEvents="none">
        <View
          style={[
            styles.dot,
            {
              backgroundColor: isOffline
                ? COLORS.offlineAccent
                : isDemoMode
                ? COLORS.demoAccent
                : COLORS.safeBright,
            },
          ]}
        />
        <Text style={styles.badgeText}>
          {isOffline
            ? 'OFFLINE VECTOR MAP (NO REMOTE SCRIPTS)'
            : isDemoMode
            ? 'OPENSTREETMAP + DEMO DATA'
            : 'OPENSTREETMAP • CAMARINES NORTE'}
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
  webview: { flex: 1, backgroundColor: '#0d1b2a' },
  badge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(11, 31, 58, 0.9)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 6,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  badgeText: { color: '#F8FAFC', fontSize: 10, fontWeight: '700' },
});
