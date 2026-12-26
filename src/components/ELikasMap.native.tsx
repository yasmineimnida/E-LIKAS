import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { COLORS, DISASTER_META, ROAD_STATUS_META, SHELTER_STATUS_META } from '../theme/tokens';
import { ELikasMapProps } from './mapTypes';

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
  height = 380,
  onSelectCenter,
  onSelectRoad,
  onMapClickLocation,
}) => {
  const html = useMemo(() => {
    const payload = JSON.stringify({
      role,
      userLocation,
      roadNodes,
      roadSegments,
      hazards: hazards
        .filter((h) => h.verificationStatus === 'confirmed')
        .map((h) => ({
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
        statusColor: SHELTER_STATUS_META[c.status].color,
        statusLabel: SHELTER_STATUS_META[c.status].label,
        isRecommended: calculatedRoute?.targetCenter.id === c.id,
      })),
      routePolyline: calculatedRoute?.polyline ?? [],
      routeTitle: calculatedRoute
        ? `${calculatedRoute.targetCenter.name} (${calculatedRoute.totalDistanceKm} km)`
        : '',
      checkIns,
      layers,
      isOfflineMode,
      roadMeta: ROAD_STATUS_META,
    });

    return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { margin:0; padding:0; width:100%; height:100%; background:#0d1b2a; font-family: -apple-system, sans-serif; }
    .pin { padding:3px 7px; border-radius:999px; color:#fff; font-size:10px; font-weight:700; border:2px solid #fff; white-space:nowrap; }
    .offline-svg { width:100%; height:100%; display:block; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const data = ${payload};
    const post = (msg) => {
      if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(msg));
    };

    if (typeof L === 'undefined' || data.isOfflineMode) {
      // Pure on-device offline vector map fallback (zero network dependency!)
      const el = document.getElementById('map');
      const minLat = 14.065, maxLat = 14.18, minLng = 122.90, maxLng = 123.02;
      const toX = (lng) => ((lng - minLng) / (maxLng - minLng)) * 1000;
      const toY = (lat) => (1 - (lat - minLat) / (maxLat - minLat)) * 700;
      const nodesById = Object.fromEntries(data.roadNodes.map(n => [n.id, n]));

      let svg = '<svg class="offline-svg" viewBox="0 0 1000 700" xmlns="http://www.w3.org/2000/svg">';
      svg += '<rect width="1000" height="700" fill="#0d1b2a"/>';
      for (let x = 0; x <= 1000; x += 100) svg += '<line x1="'+x+'" y1="0" x2="'+x+'" y2="700" stroke="#1e3a5f" stroke-width="1"/>';
      for (let y = 0; y <= 700; y += 100) svg += '<line x1="0" y1="'+y+'" x2="1000" y2="'+y+'" stroke="#1e3a5f" stroke-width="1"/>';

      if (data.layers.hazards) {
        data.hazards.forEach(h => {
          const r = Math.max(22, (h.radiusMeters / 111320) / (maxLat - minLat) * 700);
          svg += '<circle cx="'+toX(h.center.lng)+'" cy="'+toY(h.center.lat)+'" r="'+r+'" fill="'+h.color+'" fill-opacity="0.25" stroke="'+h.color+'" stroke-width="2"/>';
        });
      }
      if (data.layers.roads) {
        data.roadSegments.forEach(s => {
          const a = nodesById[s.fromNodeId], b = nodesById[s.toNodeId];
          if (!a || !b) return;
          const m = data.roadMeta[s.status];
          svg += '<line x1="'+toX(a.lng)+'" y1="'+toY(a.lat)+'" x2="'+toX(b.lng)+'" y2="'+toY(b.lat)+'" stroke="'+(m.passable ? '#64748b' : '#dc2626')+'" stroke-width="'+(m.passable ? 3 : 6)+'" stroke-dasharray="'+(m.passable ? '' : '6,6')+'"/>';
        });
      }
      if (data.layers.route && data.routePolyline.length > 1) {
        const pts = data.routePolyline.map(p => toX(p.lng)+','+toY(p.lat)).join(' ');
        svg += '<polyline points="'+pts+'" fill="none" stroke="#10b981" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>';
      }
      if (data.layers.centers) {
        data.centers.forEach(c => {
          const cx = toX(c.lng), cy = toY(c.lat);
          const col = c.isRecommended ? '#10b981' : c.statusColor;
          svg += '<circle cx="'+cx+'" cy="'+cy+'" r="10" fill="'+col+'" stroke="#fff" stroke-width="2.5"/>';
          svg += '<text x="'+(cx+14)+'" y="'+(cy+4)+'" fill="#f8fafc" font-size="14" font-weight="bold">'+c.name.slice(0,22)+'</text>';
        });
      }
      svg += '<circle cx="'+toX(data.userLocation.lng)+'" cy="'+toY(data.userLocation.lat)+'" r="11" fill="#0ea5e9" stroke="#fff" stroke-width="3"/>';
      svg += '</svg>';
      el.innerHTML = svg;
    } else {
      const map = L.map('map').setView([data.userLocation.lat, data.userLocation.lng], 13);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(map);
      const nodesById = Object.fromEntries(data.roadNodes.map(n => [n.id, n]));

      map.on('click', (e) => post({ type: 'mapClick', lat: e.latlng.lat, lng: e.latlng.lng }));

      if (data.layers.hazards) {
        data.hazards.forEach(h => {
          L.circle([h.center.lat, h.center.lng], {
            radius: h.radiusMeters, color: h.color, fillColor: h.color, fillOpacity: 0.24, weight: 2
          }).bindPopup('<b>'+h.name+'</b><br/>'+h.description).addTo(map);
        });
      }
      if (data.layers.roads) {
        data.roadSegments.forEach(s => {
          const a = nodesById[s.fromNodeId], b = nodesById[s.toNodeId];
          if (!a || !b) return;
          const m = data.roadMeta[s.status];
          const p = L.polyline([[a.lat, a.lng], [b.lat, b.lng]], {
            color: m.passable ? (s.status === 'congested' ? '#d97706' : '#475569') : '#dc2626',
            weight: m.passable ? 3 : 6,
            dashArray: m.passable ? null : '4,6'
          }).addTo(map);
          p.on('click', () => post({ type: 'selectRoad', id: s.id }));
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
            html: '<div class="pin" style="background:'+(c.isRecommended ? '#059669' : c.statusColor)+'">'+(c.isRecommended ? '★ ' : '')+c.name.split(' ').slice(0,2).join(' ')+'</div>'
          });
          const mk = L.marker([c.lat, c.lng], { icon }).addTo(map);
          mk.on('click', () => post({ type: 'selectCenter', id: c.id }));
        });
      }
      L.circleMarker([data.userLocation.lat, data.userLocation.lng], {
        radius: 9, color: '#fff', weight: 3, fillColor: '#0284c7', fillOpacity: 1
      }).addTo(map);
    }
  </script>
</body>
</html>`;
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

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const parsed = JSON.parse(event.nativeEvent.data);
      if (parsed.type === 'selectCenter' && onSelectCenter) {
        onSelectCenter(parsed.id);
      } else if (parsed.type === 'selectRoad' && onSelectRoad) {
        onSelectRoad(parsed.id);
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
            { backgroundColor: isOfflineMode ? COLORS.offlineAccent : COLORS.safeBright },
          ]}
        />
        <Text style={styles.badgeText}>
          {isOfflineMode
            ? 'OFFLINE VECTOR MAP • ON-DEVICE AI'
            : 'OPENSTREETMAP + LEAFLET • CAMARINES NORTE'}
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
  webview: {
    flex: 1,
    backgroundColor: '#0d1b2a',
  },
  badge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(11, 31, 58, 0.88)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  badgeText: {
    color: '#F8FAFC',
    fontSize: 10,
    fontWeight: '700',
  },
});
