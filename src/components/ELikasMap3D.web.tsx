import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../theme/tokens';
import type { ELikasMap3DProps } from './mapTypes';
import {
  paintPrepared3DScene,
  projectPoint3DInline,
  resolve3DHitTarget,
  type Scene3DTargets,
} from './map3d/canvas3dPainter';
import {
  buildPrepared3DScene,
  type Camera3DState,
} from './map3d/scene3dEngine';

const PITCH_PRESETS = [34, 50, 64] as const;

function clampCamera(cam: Camera3DState, worldRadiusMeters: number, basePanX: number, basePanY: number): Camera3DState {
  const maxPan = Math.max(2200, worldRadiusMeters * 1.45);
  let yaw = ((cam.yawDeg % 360) + 360) % 360;
  if (yaw > 180) yaw -= 360;
  return {
    yawDeg: yaw,
    pitchDeg: Math.max(20, Math.min(75, cam.pitchDeg)),
    zoom: Math.max(0.65, Math.min(3.2, cam.zoom)),
    panX: Math.max(basePanX - maxPan, Math.min(basePanX + maxPan, cam.panX)),
    panY: Math.max(basePanY - maxPan, Math.min(basePanY + maxPan, cam.panY)),
  };
}

/**
 * Interactive Web 3D Relief & Hazard Map (pure local Canvas 2D projection — zero CDN, zero WebGL failures).
 * Supports drag-to-orbit, drag-to-pan (or Shift/right-drag), scroll/pinch zoom, compass reset,
 * tilt angle steps, and accurate 3-tier tap hit-testing on all hazard zones and shelters.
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

  const [camera, setCamera] = useState<Camera3DState>(() => ({ ...scene.defaultCamera }));
  const [interactionMode, setInteractionMode] = useState<'orbit' | 'pan'>('orbit');
  const [isDragging, setIsDragging] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetsRef = useRef<Scene3DTargets>({ hazardTargets: [], shelterTargets: [] });
  const cameraRef = useRef<Camera3DState>(camera);
  const lastOriginKeyRef = useRef<string>(
    `${scene.originLat.toFixed(3)}_${scene.originLng.toFixed(3)}`
  );

  // Drag / multi-touch gesture refs (mutated ONLY in event handlers & effects)
  const dragStateRef = useRef<{
    active: boolean;
    mode: 'orbit' | 'pan';
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: number;
    pointers: Map<number, { x: number; y: number }>;
    lastPinchDist: number;
    lastMidX: number;
    lastMidY: number;
  }>({
    active: false,
    mode: 'orbit',
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: 0,
    pointers: new Map(),
    lastPinchDist: 0,
    lastMidX: 0,
    lastMidY: 0,
  });

  useEffect(() => {
    cameraRef.current = camera;
  }, [camera]);

  // Refit camera smoothly if the map's geographic focus shifts substantially (e.g. entering/leaving demo)
  useEffect(() => {
    const nextKey = `${scene.originLat.toFixed(3)}_${scene.originLng.toFixed(3)}`;
    if (nextKey !== lastOriginKeyRef.current) {
      lastOriginKeyRef.current = nextKey;
      setCamera({ ...scene.defaultCamera });
    }
  }, [scene.originLat, scene.originLng, scene.defaultCamera]);

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    targetsRef.current = paintPrepared3DScene(
      ctx,
      w,
      h,
      scene,
      camera,
      selectedHazardId,
      projectPoint3DInline
    );
  }, [scene, camera, selectedHazardId]);

  useEffect(() => {
    drawCanvas();
  }, [drawCanvas]);

  // Resize listener so HiDPI canvas stays crisp when viewport resizes or rotates
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => {
        drawCanvas();
      });
      ro.observe(el);
      return () => ro.disconnect();
    }
    const onResize = () => drawCanvas();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [drawCanvas]);

  // Non-passive wheel zoom listener so wheel zooms smoothly without scrolling page
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      const delta = ev.deltaY < 0 ? 0.14 : -0.14;
      setCamera((prev) =>
        clampCamera(
          { ...prev, zoom: prev.zoom + delta },
          scene.worldRadiusMeters,
          scene.defaultCamera.panX,
          scene.defaultCamera.panY
        )
      );
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [scene.worldRadiusMeters, scene.defaultCamera.panX, scene.defaultCamera.panY]);

  const handlePointerDown = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const st = dragStateRef.current;
    try {
      ev.currentTarget.setPointerCapture(ev.pointerId);
    } catch {
      // ignore if capture unavailable
    }
    st.pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });

    if (st.pointers.size === 1) {
      st.active = true;
      st.mode =
        interactionMode === 'pan' || ev.shiftKey || ev.button === 2 ? 'pan' : 'orbit';
      st.startX = ev.clientX;
      st.startY = ev.clientY;
      st.lastX = ev.clientX;
      st.lastY = ev.clientY;
      st.moved = 0;
      setIsDragging(true);
    } else if (st.pointers.size === 2) {
      const pts = Array.from(st.pointers.values());
      st.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      st.lastMidX = (pts[0].x + pts[1].x) * 0.5;
      st.lastMidY = (pts[0].y + pts[1].y) * 0.5;
      st.moved = 999;
    }
  };

  const handlePointerMove = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const st = dragStateRef.current;
    if (!st.pointers.has(ev.pointerId)) return;
    st.pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });

    const canvasW = Math.max(240, canvasRef.current?.clientWidth || 360);

    if (st.pointers.size === 2) {
      const pts = Array.from(st.pointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) * 0.5;
      const midY = (pts[0].y + pts[1].y) * 0.5;
      const zoomFactor = st.lastPinchDist > 10 ? dist / st.lastPinchDist : 1;
      const mdx = midX - st.lastMidX;
      const mdy = midY - st.lastMidY;
      st.lastPinchDist = dist;
      st.lastMidX = midX;
      st.lastMidY = midY;

      setCamera((prev) => {
        const nextZoom = prev.zoom * zoomFactor;
        const scale = (scene.worldRadiusMeters * 2.0) / (canvasW * Math.max(0.65, nextZoom));
        const yawRad = (prev.yawDeg * Math.PI) / 180;
        const wx = -mdx * scale;
        const wy = mdy * scale;
        return clampCamera(
          {
            ...prev,
            zoom: nextZoom,
            panX: prev.panX + wx * Math.cos(yawRad) + wy * Math.sin(yawRad),
            panY: prev.panY - wx * Math.sin(yawRad) + wy * Math.cos(yawRad),
          },
          scene.worldRadiusMeters,
          scene.defaultCamera.panX,
          scene.defaultCamera.panY
        );
      });
      return;
    }

    if (!st.active) return;
    const dx = ev.clientX - st.lastX;
    const dy = ev.clientY - st.lastY;
    st.moved += Math.hypot(dx, dy);
    st.lastX = ev.clientX;
    st.lastY = ev.clientY;

    if (st.mode === 'pan') {
      setCamera((prev) => {
        const scale = (scene.worldRadiusMeters * 2.1) / (canvasW * prev.zoom);
        const yawRad = (prev.yawDeg * Math.PI) / 180;
        const wx = -dx * scale;
        const wy = dy * scale;
        return clampCamera(
          {
            ...prev,
            panX: prev.panX + wx * Math.cos(yawRad) + wy * Math.sin(yawRad),
            panY: prev.panY - wx * Math.sin(yawRad) + wy * Math.cos(yawRad),
          },
          scene.worldRadiusMeters,
          scene.defaultCamera.panX,
          scene.defaultCamera.panY
        );
      });
    } else {
      setCamera((prev) =>
        clampCamera(
          {
            ...prev,
            yawDeg: prev.yawDeg + dx * 0.42,
            pitchDeg: prev.pitchDeg + dy * 0.28,
          },
          scene.worldRadiusMeters,
          scene.defaultCamera.panX,
          scene.defaultCamera.panY
        )
      );
    }
  };

  const handlePointerEnd = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const st = dragStateRef.current;
    const wasSingleTap = st.active && st.pointers.size === 1 && st.moved < 8;
    st.pointers.delete(ev.pointerId);

    if (wasSingleTap && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const localX = ev.clientX - rect.left;
      const localY = ev.clientY - rect.top;
      const hit = resolve3DHitTarget(localX, localY, targetsRef.current);
      if (hit) {
        if (hit.type === 'hazard') {
          onSelectHazard?.(hit.id);
        } else if (hit.type === 'shelter') {
          onSelectCenter?.(hit.id);
        }
      }
    }

    if (st.pointers.size === 0) {
      st.active = false;
      setIsDragging(false);
    }
  };

  const stepZoom = (delta: number) => {
    setCamera((prev) =>
      clampCamera(
        { ...prev, zoom: prev.zoom + delta },
        scene.worldRadiusMeters,
        scene.defaultCamera.panX,
        scene.defaultCamera.panY
      )
    );
  };

  const cyclePitch = () => {
    setCamera((prev) => {
      const next =
        PITCH_PRESETS.find((p) => p > prev.pitchDeg + 3) ?? PITCH_PRESETS[0];
      return { ...prev, pitchDeg: next };
    });
  };

  const resetNorth = () => {
    setCamera((prev) => ({ ...prev, yawDeg: 0 }));
  };

  const resetFit = () => {
    setCamera({ ...scene.defaultCamera });
  };

  return (
    <View style={[styles.wrap, { height }]}>
      <div
        ref={containerRef}
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          overflow: 'hidden',
          background: '#E9F4F6',
        }}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onContextMenu={(e) => e.preventDefault()}
          aria-label="Interactive 3D hazard and elevation map"
          style={{
            display: 'block',
            width: '100%',
            height: '100%',
            touchAction: 'none',
            cursor: isDragging
              ? 'grabbing'
              : interactionMode === 'pan'
              ? 'move'
              : 'grab',
          }}
        />
      </div>

      {/* Right Floating 3D Controls (Compass, Zoom, Tilt, Orbit/Pan, Fit) */}
      <View style={styles.controlsCol} pointerEvents="box-none">
        <TouchableOpacity
          style={styles.ctrlBtn}
          onPress={resetNorth}
          accessibilityRole="button"
          accessibilityLabel="Reset map north orientation"
        >
          <View
            style={[
              styles.compassDial,
              { transform: [{ rotate: `${-camera.yawDeg}deg` }] },
            ]}
          >
            <Text style={styles.compassNorth}>N</Text>
            <View style={styles.compassNeedle} />
          </View>
        </TouchableOpacity>

        <View style={styles.ctrlGroup}>
          <TouchableOpacity
            style={[styles.ctrlGroupBtn, styles.ctrlGroupTop]}
            onPress={() => stepZoom(0.24)}
            accessibilityRole="button"
            accessibilityLabel="Zoom in 3D map"
          >
            <Ionicons name="add" size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <View style={styles.ctrlDivider} />
          <TouchableOpacity
            style={styles.ctrlGroupBtn}
            onPress={() => stepZoom(-0.24)}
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
          <Text style={styles.tiltText}>{Math.round(camera.pitchDeg)}°</Text>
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
          onPress={resetFit}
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
  ctrlGroupTop: {},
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
