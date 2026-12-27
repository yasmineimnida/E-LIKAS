import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../theme/tokens';
import type { ELikasMap3DProps } from './mapTypes';
import {
  buildNative3DWebViewHtml,
  serializeSafeInlineJson,
} from './map3d/native3dHtml';
import { buildPrepared3DScene } from './map3d/scene3dEngine';

const PITCH_PRESETS = [34, 50, 64] as const;

/**
 * Interactive Native 3D Relief & Hazard Map rendered 100% offline inside react-native-webview
 * using the bundled static `SHARED_3D_CANVAS_RUNTIME_JS` (zero CDN, zero Function.toString).
 */
export const ELikasMap3D: React.FC<ELikasMap3DProps> = ({
  userLocation,
  userLocationLabel,
  roadNodes,
  roadSegments,
  hazards,
  centers,
  calculatedRoute,
  layers,
  height = 380,
  selectedHazardId = null,
  onSelectCenter,
  onSelectHazard,
  preparedScene,
}) => {
  const scene = useMemo(
    () =>
      preparedScene ??
      buildPrepared3DScene({
        userLocation,
        userLocationLabel,
        roadNodes,
        roadSegments,
        hazards,
        centers,
        calculatedRoute,
        layers,
      }),
    [
      preparedScene,
      userLocation,
      userLocationLabel,
      roadNodes,
      roadSegments,
      hazards,
      centers,
      calculatedRoute,
      layers,
    ]
  );

  const webViewRef = useRef<WebView<unknown> | null>(null);
  const [interactionMode, setInteractionMode] = useState<'orbit' | 'pan'>('orbit');
  const [hudCamera, setHudCamera] = useState({
    yawDeg: scene.defaultCamera.yawDeg,
    pitchDeg: scene.defaultCamera.pitchDeg,
  });

  // Build self-contained offline HTML once on mount; subsequent updates stream smoothly via JS bridge
  const [initialHtml] = useState(() =>
    buildNative3DWebViewHtml(
      scene,
      scene.defaultCamera,
      selectedHazardId,
      'orbit'
    )
  );

  const lastOriginKeyRef = useRef<string>(
    `${scene.originLat.toFixed(3)}_${scene.originLng.toFixed(3)}`
  );
  const mountedRef = useRef(false);

  const sendCmd = (payload: Record<string, unknown>) => {
    const js = `if(window.__ELIKAS_3D_CMD){window.__ELIKAS_3D_CMD(${serializeSafeInlineJson(
      payload
    )});}true;`;
    webViewRef.current?.injectJavaScript(js);
  };

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    const nextKey = `${scene.originLat.toFixed(3)}_${scene.originLng.toFixed(3)}`;
    const resetCamera = nextKey !== lastOriginKeyRef.current;
    if (resetCamera) {
      lastOriginKeyRef.current = nextKey;
    }
    sendCmd({ type: 'setScene', scene, resetCamera });
  }, [scene]);

  useEffect(() => {
    sendCmd({ type: 'setSelectedHazard', id: selectedHazardId });
  }, [selectedHazardId]);

  useEffect(() => {
    sendCmd({ type: 'setMode', mode: interactionMode });
  }, [interactionMode]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const parsed: unknown = JSON.parse(event.nativeEvent.data);
      if (!parsed || typeof parsed !== 'object') return;
      const msg = parsed as Record<string, unknown>;

      if (msg.type === 'selectHazard' && typeof msg.id === 'string') {
        if (scene.hazardVolumes.some((h) => h.id === msg.id)) {
          onSelectHazard?.(msg.id);
        }
        return;
      }

      if (msg.type === 'selectCenter' && typeof msg.id === 'string') {
        if (scene.shelters.some((s) => s.id === msg.id)) {
          onSelectCenter?.(msg.id);
        }
        return;
      }

      if (
        msg.type === 'cameraSync' &&
        typeof msg.yawDeg === 'number' &&
        Number.isFinite(msg.yawDeg) &&
        typeof msg.pitchDeg === 'number' &&
        Number.isFinite(msg.pitchDeg)
      ) {
        setHudCamera({ yawDeg: msg.yawDeg, pitchDeg: msg.pitchDeg });
      }
    } catch {
      // Ignore malformed bridge payloads
    }
  };

  const cyclePitch = () => {
    const next =
      PITCH_PRESETS.find((p) => p > hudCamera.pitchDeg + 3) ?? PITCH_PRESETS[0];
    sendCmd({ type: 'setPitch', pitchDeg: next });
  };

  return (
    <View style={[styles.wrap, { height }]}>
      <WebView<unknown>
        ref={webViewRef}
        originWhitelist={['about:blank', 'data:*']}
        source={{ html: initialHtml }}
        javaScriptEnabled
        domStorageEnabled={false}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        onMessage={handleMessage}
        style={styles.webView}
      />

      {/* Right Floating 3D Controls */}
      <View style={styles.controlsCol} pointerEvents="box-none">
        <TouchableOpacity
          style={styles.ctrlBtn}
          onPress={() => sendCmd({ type: 'resetNorth' })}
          accessibilityRole="button"
          accessibilityLabel="Reset map north orientation"
        >
          <View
            style={[
              styles.compassDial,
              { transform: [{ rotate: `${-hudCamera.yawDeg}deg` }] },
            ]}
          >
            <Text style={styles.compassNorth}>N</Text>
            <View style={styles.compassNeedle} />
          </View>
        </TouchableOpacity>

        <View style={styles.ctrlGroup}>
          <TouchableOpacity
            style={styles.ctrlGroupBtn}
            onPress={() => sendCmd({ type: 'zoomBy', delta: 0.24 })}
            accessibilityRole="button"
            accessibilityLabel="Zoom in 3D map"
          >
            <Ionicons name="add" size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <View style={styles.ctrlDivider} />
          <TouchableOpacity
            style={styles.ctrlGroupBtn}
            onPress={() => sendCmd({ type: 'zoomBy', delta: -0.24 })}
            accessibilityRole="button"
            accessibilityLabel="Zoom out 3D map"
          >
            <Ionicons name="remove" size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.ctrlBtn}
          onPress={cyclePitch}
          accessibilityRole="button"
          accessibilityLabel="Adjust 3D tilt angle"
        >
          <Text style={styles.tiltText}>{Math.round(hudCamera.pitchDeg)}°</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.ctrlBtn,
            interactionMode === 'pan' && styles.ctrlBtnActive,
          ]}
          onPress={() =>
            setInteractionMode((m) => (m === 'orbit' ? 'pan' : 'orbit'))
          }
          accessibilityRole="button"
          accessibilityLabel={
            interactionMode === 'orbit'
              ? 'Switch drag gesture to pan'
              : 'Switch drag gesture to rotate 3D'
          }
        >
          <Ionicons
            name={interactionMode === 'pan' ? 'hand-left-outline' : 'sync-outline'}
            size={18}
            color={interactionMode === 'pan' ? '#FFFFFF' : COLORS.textPrimary}
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.ctrlBtn}
          onPress={() => sendCmd({ type: 'resetFit' })}
          accessibilityRole="button"
          accessibilityLabel="Reset and fit 3D map view"
        >
          <Ionicons name="scan-outline" size={18} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    position: 'relative',
    backgroundColor: '#E9F4F6',
    overflow: 'hidden',
  },
  webView: {
    flex: 1,
    backgroundColor: '#E9F4F6',
  },
  controlsCol: {
    position: 'absolute',
    top: 10,
    right: 10,
    gap: 7,
    alignItems: 'center',
  },
  ctrlBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F1B2D',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  ctrlBtnActive: {
    backgroundColor: COLORS.primaryDark,
    borderColor: COLORS.primaryDark,
  },
  ctrlGroup: {
    width: 40,
    borderRadius: RADIUS.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    overflow: 'hidden',
    shadowColor: '#0F1B2D',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  ctrlGroupBtn: {
    width: 38,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlDivider: {
    height: 1,
    backgroundColor: COLORS.border,
  },
  compassDial: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  compassNorth: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.danger,
    lineHeight: 11,
  },
  compassNeedle: {
    width: 3,
    height: 8,
    borderRadius: 2,
    backgroundColor: COLORS.textPrimary,
    marginTop: 1,
  },
  tiltText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
});
