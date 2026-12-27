import type {
  Camera3DState,
  Prepared3DScene,
  ProjectedPoint2D,
  Vec3,
} from './scene3dEngine';

export interface HazardHitTarget3D {
  id: string;
  /** Screen position of the tappable crown medallion (decluttered so closely packed zones stay independently tappable). */
  mx: number;
  my: number;
  mr: number;
  /** Screen position of the actual 3D volume top center & footprint radius. */
  cx: number;
  cy: number;
  footprintR: number;
  radiusMeters: number;
}

export interface ShelterHitTarget3D {
  id: string;
  x: number;
  y: number;
  r: number;
}

export interface Scene3DTargets {
  hazardTargets: HazardHitTarget3D[];
  shelterTargets: ShelterHitTarget3D[];
}

export interface HitTest3DResult {
  type: 'hazard' | 'shelter';
  id: string;
}

export interface MedallionObstacle {
  x: number;
  y: number;
  minDist: number;
}

/**
 * Pure 3D perspective projection matching `projectWorldPoint3D` and the bundled
 * native WebView runtime (`SHARED_3D_CANVAS_RUNTIME_JS`).
 */
export function projectPoint3DInline(
  world: Vec3,
  camera: Camera3DState,
  viewportWidth: number,
  viewportHeight: number,
  worldRadiusMeters: number
): ProjectedPoint2D {
  if (
    !world ||
    !camera ||
    !Number.isFinite(world.x) ||
    !Number.isFinite(world.y) ||
    !Number.isFinite(world.z) ||
    !Number.isFinite(camera.yawDeg) ||
    !Number.isFinite(camera.pitchDeg) ||
    !Number.isFinite(camera.zoom) ||
    !Number.isFinite(camera.panX) ||
    !Number.isFinite(camera.panY) ||
    !Number.isFinite(viewportWidth) ||
    !Number.isFinite(viewportHeight) ||
    viewportWidth <= 0 ||
    viewportHeight <= 0 ||
    !Number.isFinite(worldRadiusMeters) ||
    worldRadiusMeters <= 0
  ) {
    return { x: 0, y: 0, depth: 0, scale: 0, valid: false };
  }

  const yaw = (camera.yawDeg * Math.PI) / 180;
  const clampedPitchDeg = Math.max(18, Math.min(78, camera.pitchDeg));
  const pitch = (clampedPitchDeg * Math.PI) / 180;
  const clampedZoom = Math.max(0.5, Math.min(4.0, camera.zoom));

  const dx = world.x - camera.panX;
  const dy = world.y - camera.panY;
  const dz = world.z;

  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const rx = dx * cosY - dy * sinY;
  const ry = dx * sinY + dy * cosY;

  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  const camY = ry * sinP + dz * cosP;
  const camDepth = ry * cosP - dz * sinP;

  const focal = Math.max(1200, worldRadiusMeters * 2.8);
  const denom = focal + camDepth;
  if (!Number.isFinite(denom) || denom <= focal * 0.15) {
    return { x: 0, y: 0, depth: camDepth, scale: 0, valid: false };
  }

  const persp = focal / denom;
  const fitDim = Math.min(viewportWidth * 0.96, viewportHeight * 1.18);
  const basePxPerMeter = (fitDim * 0.49) / worldRadiusMeters;
  const pxScale = basePxPerMeter * clampedZoom * persp;

  return {
    x: viewportWidth * 0.5 + rx * pxScale,
    y: viewportHeight * 0.55 - camY * pxScale,
    depth: camDepth,
    scale: persp,
    valid: true,
  };
}

/**
 * Computes non-overlapping screen positions for hazard crown medallions, keeping
 * them separated from each other, from Start/Destination pins, and clear of UI controls.
 */
export function declusterMedallions(
  items: { id: string; x: number; y: number }[],
  width: number,
  height: number,
  minDistance = 36,
  obstacles: MedallionObstacle[] = []
): { id: string; x: number; y: number }[] {
  const pts = items.map((it) => ({ id: it.id, x: it.x, y: it.y }));
  const padLeft = 24;
  const padRight = 60;
  const padTop = 58;
  const padBottom = 26;
  const maxX = Math.max(padLeft, width - padRight);
  const maxY = Math.max(padTop, height - padBottom);

  for (let iter = 0; iter < 18; iter++) {
    let movedAny = false;

    // 1. Push away from Start / Destination obstacles so medallions never sit under pins
    for (let i = 0; i < pts.length; i++) {
      for (let oi = 0; oi < obstacles.length; oi++) {
        const ob = obstacles[oi];
        let dx = pts[i].x - ob.x;
        let dy = pts[i].y - ob.y;
        let dist = Math.hypot(dx, dy);
        if (dist < ob.minDist) {
          movedAny = true;
          if (dist < 0.01) {
            dx = 0.7;
            dy = 0.75;
            dist = Math.hypot(dx, dy);
          }
          const push = (ob.minDist - dist) * 0.78;
          pts[i].x += (dx / dist) * push;
          pts[i].y += (dy / dist) * push;
        }
      }
    }

    // 2. Pairwise separation between all hazard medallions
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        let dx = pts[j].x - pts[i].x;
        let dy = pts[j].y - pts[i].y;
        let dist = Math.hypot(dx, dy);
        if (dist < minDistance) {
          movedAny = true;
          if (dist < 0.01) {
            dx = (j % 2 === 0 ? 1 : -1) * 0.9;
            dy = -0.55;
            dist = Math.hypot(dx, dy);
          }
          const push = (minDistance - dist) * 0.56;
          const ux = dx / dist;
          const uy = dy / dist;
          pts[i].x -= ux * push;
          pts[i].y -= uy * push;
          pts[j].x += ux * push;
          pts[j].y += uy * push;
        }
      }
    }

    // 3. Clamp inside safe viewport bounds clear of floating controls
    for (let i = 0; i < pts.length; i++) {
      pts[i].x = Math.max(padLeft, Math.min(maxX, pts[i].x));
      pts[i].y = Math.max(padTop, Math.min(maxY, pts[i].y));
    }
    if (!movedAny) break;
  }
  return pts;
}

/**
 * Web Canvas 2D 3D scene painter (kept strictly in lockstep with `SHARED_3D_CANVAS_RUNTIME_JS`
 * via automated parity tests).
 */
export function paintPrepared3DScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scene: Prepared3DScene,
  camera: Camera3DState,
  selectedHazardId: string | null,
  projectFn: typeof projectPoint3DInline = projectPoint3DInline
): Scene3DTargets {
  const hazardTargets: HazardHitTarget3D[] = [];
  const shelterTargets: ShelterHitTarget3D[] = [];

  const proj = (pt: Vec3) =>
    projectFn(pt, camera, width, height, scene.worldRadiusMeters);

  const drawRoundRect = (x: number, y: number, w: number, h: number, r: number) => {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  };

  // 1. Calm atmospheric horizon gradient background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#D7ECEF');
  bgGrad.addColorStop(0.45, '#E9F4F6');
  bgGrad.addColorStop(1, '#F3F8FA');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Ambient drop shadow beneath the 3D relief slab
  if (scene.skirtQuads.length > 0) {
    let minSx = width;
    let maxSx = 0;
    let minSy = height;
    let maxSy = 0;
    let validFloor = 0;
    for (let i = 0; i < scene.skirtQuads.length; i += 2) {
      const p = proj(scene.skirtQuads[i].botA);
      if (!p.valid) continue;
      validFloor++;
      if (p.x < minSx) minSx = p.x;
      if (p.x > maxSx) maxSx = p.x;
      if (p.y < minSy) minSy = p.y;
      if (p.y > maxSy) maxSy = p.y;
    }
    if (validFloor >= 4) {
      const cx = (minSx + maxSx) * 0.5;
      const cy = (minSy + maxSy) * 0.5 + 10;
      const rx = Math.max(40, (maxSx - minSx) * 0.48);
      const ry = Math.max(20, (maxSy - minSy) * 0.45);
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(15, 27, 45, 0.08)';
      ctx.fill();
      ctx.restore();
    }
  }

  // 2. Dimensional outer terrain slab skirt (depth-sorted)
  const projectedSkirts: {
    pts: ProjectedPoint2D[];
    depth: number;
    shade: number;
  }[] = [];
  for (let i = 0; i < scene.skirtQuads.length; i++) {
    const q = scene.skirtQuads[i];
    const p1 = proj(q.topA);
    const p2 = proj(q.topB);
    const p3 = proj(q.botB);
    const p4 = proj(q.botA);
    if (!p1.valid || !p2.valid || !p3.valid || !p4.valid) continue;
    projectedSkirts.push({
      pts: [p1, p2, p3, p4],
      depth: (p1.depth + p2.depth + p3.depth + p4.depth) * 0.25,
      shade: q.shade,
    });
  }
  projectedSkirts.sort((a, b) => b.depth - a.depth);

  for (let i = 0; i < projectedSkirts.length; i++) {
    const s = projectedSkirts[i];
    const rCh = Math.round(146 * s.shade);
    const gCh = Math.round(170 * s.shade);
    const bCh = Math.round(166 * s.shade);
    ctx.beginPath();
    ctx.moveTo(s.pts[0].x, s.pts[0].y);
    ctx.lineTo(s.pts[1].x, s.pts[1].y);
    ctx.lineTo(s.pts[2].x, s.pts[2].y);
    ctx.lineTo(s.pts[3].x, s.pts[3].y);
    ctx.closePath();
    ctx.fillStyle = `rgb(${rCh},${gCh},${bCh})`;
    ctx.fill();
  }

  // 3. Shaded low-poly XYZ elevation terrain mesh
  const projectedTris: {
    pa: ProjectedPoint2D;
    pb: ProjectedPoint2D;
    pc: ProjectedPoint2D;
    depth: number;
    fill: string;
    stroke: string;
  }[] = [];

  for (let i = 0; i < scene.terrainTriangles.length; i++) {
    const t = scene.terrainTriangles[i];
    const pa = proj(t.a);
    const pb = proj(t.b);
    const pc = proj(t.c);
    if (!pa.valid || !pb.valid || !pc.valid) continue;

    let baseR: number;
    let baseG: number;
    let baseB: number;
    if (t.isWater) {
      baseR = 112;
      baseG = 191;
      baseB = 200;
    } else if (t.isBeach) {
      baseR = 232;
      baseG = 225;
      baseB = 201;
    } else {
      const elevNorm = Math.max(0, Math.min(1, t.avgZ / 680));
      baseR = 210 - elevNorm * 62;
      baseG = 232 - elevNorm * 36;
      baseB = 216 - elevNorm * 52;
    }

    const sh = scene.layers.terrain ? t.shade : 0.94;
    const r = Math.min(255, Math.max(40, Math.round(baseR * sh)));
    const g = Math.min(255, Math.max(60, Math.round(baseG * sh)));
    const b = Math.min(255, Math.max(60, Math.round(baseB * sh)));

    projectedTris.push({
      pa,
      pb,
      pc,
      depth: (pa.depth + pb.depth + pc.depth) / 3,
      fill: `rgb(${r},${g},${b})`,
      stroke: scene.layers.terrain
        ? `rgba(${Math.max(20, r - 14)},${Math.max(30, g - 14)},${Math.max(30, b - 12)},0.42)`
        : `rgb(${r},${g},${b})`,
    });
  }

  projectedTris.sort((a, b) => b.depth - a.depth);
  ctx.lineWidth = 0.7;
  for (let i = 0; i < projectedTris.length; i++) {
    const tri = projectedTris[i];
    ctx.beginPath();
    ctx.moveTo(tri.pa.x, tri.pa.y);
    ctx.lineTo(tri.pb.x, tri.pb.y);
    ctx.lineTo(tri.pc.x, tri.pc.y);
    ctx.closePath();
    ctx.fillStyle = tri.fill;
    ctx.fill();
    ctx.strokeStyle = tri.stroke;
    ctx.stroke();
  }

  const strokePolyline = (
    pts: Vec3[],
    strokeStyle: string,
    lineWidth: number,
    dash?: number[]
  ) => {
    const projected: ProjectedPoint2D[] = [];
    for (let i = 0; i < pts.length; i++) {
      const p = proj(pts[i]);
      if (p.valid) projected.push(p);
    }
    if (projected.length < 2) return;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(projected[0].x, projected[0].y);
    for (let i = 1; i < projected.length; i++) {
      ctx.lineTo(projected[i].x, projected[i].y);
    }
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (dash && dash.length > 0) ctx.setLineDash(dash);
    ctx.stroke();
    ctx.restore();
  };

  // 4. White-cased slate road network
  if (scene.layers.roads) {
    for (let i = 0; i < scene.normalRoads.length; i++) {
      const rd = scene.normalRoads[i];
      strokePolyline(rd.points, 'rgba(255,255,255,0.92)', rd.blocked ? 6.0 : 4.5);
      if (rd.blocked) {
        strokePolyline(rd.points, '#C81E1E', 3.2, [6, 5]);
      } else if (rd.status === 'congested') {
        strokePolyline(rd.points, '#D97706', 2.6);
      } else {
        strokePolyline(rd.points, '#52657A', 2.2);
      }
    }
  }

  // 5. Distinct highlighted road segments inside hazard circles
  if (scene.layers.roads && scene.layers.hazards) {
    for (let i = 0; i < scene.hazardRoads.length; i++) {
      const rd = scene.hazardRoads[i];
      const accent =
        rd.hazardSeverity === 'critical'
          ? '#DC2626'
          : rd.hazardSeverity === 'high'
          ? '#EA580C'
          : rd.hazardSeverity === 'moderate'
          ? '#D97706'
          : '#CA8A04';
      strokePolyline(rd.points, 'rgba(255,255,255,0.95)', 7.0);
      strokePolyline(rd.points, accent, 4.2);
      strokePolyline(rd.points, '#FFF7ED', 1.5, [4, 6]);
    }
  }

  // 6. Ground pass for planned evacuation route
  if (scene.layers.route) {
    for (let i = 0; i < scene.normalRoute.length; i++) {
      const seg = scene.normalRoute[i];
      strokePolyline(seg, 'rgba(15, 27, 45, 0.20)', 10.2);
      strokePolyline(seg, '#FFFFFF', 8.2);
      strokePolyline(seg, '#0F766E', 5.0);
    }
  }

  // 7. Terrain-aligned raised 3D translucent hazard volumes (sorted back-to-front)
  const pendingCrowns: {
    hz: Prepared3DScene['hazardVolumes'][number];
    crown: ProjectedPoint2D;
    groundCenter: ProjectedPoint2D;
    footprintR: number;
  }[] = [];

  if (scene.layers.hazards) {
    const sortedHazards = scene.hazardVolumes
      .map((hz) => ({ hz, cProj: proj(hz.center) }))
      .filter((item) => item.cProj.valid)
      .sort((a, b) => b.cProj.depth - a.cProj.depth);

    for (let hIdx = 0; hIdx < sortedHazards.length; hIdx++) {
      const { hz, cProj } = sortedHazards[hIdx];
      const isSelected = hz.id === selectedHazardId;
      const basePts = hz.baseRing.map(proj);
      const topPts = hz.topRing.map(proj);
      if (basePts.some((p) => !p.valid) || topPts.some((p) => !p.valid)) continue;

      // Ground footprint outline
      ctx.beginPath();
      ctx.moveTo(basePts[0].x, basePts[0].y);
      for (let i = 1; i < basePts.length; i++) ctx.lineTo(basePts[i].x, basePts[i].y);
      ctx.closePath();
      ctx.fillStyle = hz.wallColor;
      ctx.fill();
      ctx.strokeStyle = hz.strokeColor;
      ctx.lineWidth = isSelected ? 2.4 : 1.3;
      ctx.stroke();

      // Depth-sorted translucent side walls
      const walls: { pts: ProjectedPoint2D[]; depth: number }[] = [];
      const count = basePts.length;
      for (let i = 0; i < count; i++) {
        const next = (i + 1) % count;
        walls.push({
          pts: [basePts[i], basePts[next], topPts[next], topPts[i]],
          depth:
            (basePts[i].depth +
              basePts[next].depth +
              topPts[next].depth +
              topPts[i].depth) *
            0.25,
        });
      }
      walls.sort((a, b) => b.depth - a.depth);
      for (let i = 0; i < walls.length; i++) {
        const w = walls[i];
        ctx.beginPath();
        ctx.moveTo(w.pts[0].x, w.pts[0].y);
        ctx.lineTo(w.pts[1].x, w.pts[1].y);
        ctx.lineTo(w.pts[2].x, w.pts[2].y);
        ctx.lineTo(w.pts[3].x, w.pts[3].y);
        ctx.closePath();
        ctx.fillStyle = hz.wallColor;
        ctx.fill();
      }

      // Raised top translucent cap
      ctx.beginPath();
      ctx.moveTo(topPts[0].x, topPts[0].y);
      for (let i = 1; i < topPts.length; i++) ctx.lineTo(topPts[i].x, topPts[i].y);
      ctx.closePath();
      ctx.fillStyle = hz.fillColor;
      ctx.fill();
      if (isSelected) {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 5;
        ctx.stroke();
      }
      ctx.strokeStyle = isSelected ? '#0F1B2D' : hz.strokeColor;
      ctx.lineWidth = isSelected ? 2.6 : 1.8;
      ctx.stroke();

      const crown = proj(hz.topCenter);
      if (crown.valid) {
        let maxFootprintR = 18;
        for (let i = 0; i < topPts.length; i++) {
          const d = Math.hypot(topPts[i].x - crown.x, topPts[i].y - crown.y);
          if (d > maxFootprintR) maxFootprintR = d;
        }
        pendingCrowns.push({
          hz,
          crown,
          groundCenter: cProj,
          footprintR: Math.min(72, Math.max(18, maxFootprintR * 0.85)),
        });
      }
    }
  }

  // 8. Bright foreground pass for planned route OVER hazard fills so crossings stay unmistakable!
  if (scene.layers.route) {
    for (let i = 0; i < scene.normalRoute.length; i++) {
      const seg = scene.normalRoute[i];
      strokePolyline(seg, 'rgba(255, 255, 255, 0.88)', 7.6);
      strokePolyline(seg, '#0F766E', 4.8);
    }
    for (let i = 0; i < scene.hazardRoute.length; i++) {
      const seg = scene.hazardRoute[i];
      if (scene.layers.hazards) {
        strokePolyline(seg, 'rgba(15, 27, 45, 0.35)', 11.2);
        strokePolyline(seg, '#FFFFFF', 9.2);
        strokePolyline(seg, '#EF4444', 5.6);
        strokePolyline(seg, '#FEF3C7', 2.4, [6, 5]);
      } else {
        strokePolyline(seg, 'rgba(255, 255, 255, 0.88)', 7.6);
        strokePolyline(seg, '#0F766E', 4.8);
      }
    }
  }

  // Track reserved screen boxes (UI overlays, Start, Destination, Medallions) for label collision avoidance
  const usedLabelBoxes: { x1: number; y1: number; x2: number; y2: number }[] = [
    { x1: 0, y1: 0, x2: 112, y2: 54 }, // Top-left 3D | 2D switch
    { x1: width - 56, y1: 0, x2: width, y2: 252 }, // Right floating controls column
  ];
  const medallionObstacles: MedallionObstacle[] = [];
  const suppressedPlaceTokens: string[] = [];

  const collectTokens = (raw: string | undefined) => {
    if (!raw) return;
    const parts = raw
      .toLowerCase()
      .replace(/[^a-z0-9\-\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4);
    for (let i = 0; i < parts.length; i++) {
      suppressedPlaceTokens.push(parts[i]);
    }
  };

  // Pre-project Start pin so secondary shelters and hazard callouts avoid overlapping it
  const userProj = scene.userPin ? proj(scene.userPin.position) : null;
  if (scene.userPin && userProj && userProj.valid) {
    collectTokens(scene.userPin.label);
    medallionObstacles.push({ x: userProj.x, y: userProj.y, minDist: 40 });
    medallionObstacles.push({ x: userProj.x, y: userProj.y - 22, minDist: 36 });
  }

  // 9. Evacuation shelter pins (recommended prominent + clamped; secondary shelters suppressed over central hazards)
  let recShelterScreen: { x: number; y: number } | null = null;
  if (scene.layers.centers) {
    const sortedShelters = scene.shelters
      .map((s) => ({ s, p: proj(s.position) }))
      .filter((item) => item.p.valid)
      .sort((a, b) => (a.s.isRecommended ? 1 : b.s.isRecommended ? -1 : b.p.depth - a.p.depth));

    for (let i = 0; i < sortedShelters.length; i++) {
      const { s, p } = sortedShelters[i];
      if (s.isRecommended) {
        collectTokens(s.name);
        collectTokens(s.shortLabel);
        recShelterScreen = { x: p.x, y: p.y };
        const stemTopY = p.y - 24;

        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x, stemTopY);
        ctx.strokeStyle = '#0F1B2D';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = s.color;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(p.x, stemTopY, 12.5, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(p.x, stemTopY, 10.2, 0, Math.PI * 2);
        ctx.fillStyle = s.color;
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⌂', p.x, stemTopY + 0.5);

        // Clamped destination pill label (always fully inside viewport & clear of controls)
        const lbl = s.shortLabel;
        ctx.font = '700 11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        const lw = ctx.measureText(lbl).width + 16;
        const clampedBx = Math.max(
          10,
          Math.min(Math.max(10, width - 58 - lw), p.x - lw / 2)
        );
        const clampedBy = Math.max(
          52,
          Math.min(Math.max(52, height - 30), stemTopY - 30)
        );
        ctx.fillStyle = '#0F1B2D';
        drawRoundRect(clampedBx, clampedBy, lw, 22, 11);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lbl, clampedBx + lw / 2, clampedBy + 11);

        usedLabelBoxes.push({
          x1: clampedBx - 8,
          y1: clampedBy - 8,
          x2: clampedBx + lw + 8,
          y2: p.y + 10,
        });
        medallionObstacles.push({ x: p.x, y: stemTopY, minDist: 36 });
        medallionObstacles.push({
          x: clampedBx + lw / 2,
          y: clampedBy + 11,
          minDist: 34,
        });

        shelterTargets.push({
          id: s.id,
          x: p.x,
          y: stemTopY,
          r: 20,
        });
        continue;
      }

      // Suppress crowded secondary shelter pins sitting on top of hazards, Start, or Destination
      let crowded = false;
      if (userProj && userProj.valid && Math.hypot(p.x - userProj.x, p.y - userProj.y) < 26) {
        crowded = true;
      }
      if (!crowded && recShelterScreen && Math.hypot(p.x - recShelterScreen.x, p.y - recShelterScreen.y) < 28) {
        crowded = true;
      }
      if (!crowded) {
        for (let hi = 0; hi < pendingCrowns.length; hi++) {
          const hc = pendingCrowns[hi];
          const dTop = Math.hypot(p.x - hc.crown.x, p.y - hc.crown.y);
          const dBase = Math.hypot(p.x - hc.groundCenter.x, p.y - hc.groundCenter.y);
          if (dTop < 26 || dBase < Math.max(22, hc.footprintR * 0.85)) {
            crowded = true;
            break;
          }
        }
      }
      if (crowded) continue;

      const stemTopY = p.y - 10;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, stemTopY);
      ctx.strokeStyle = 'rgba(15,27,45,0.35)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(p.x, stemTopY, 7, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(p.x, stemTopY, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = s.color;
      ctx.fill();

      shelterTargets.push({
        id: s.id,
        x: p.x,
        y: stemTopY,
        r: 13,
      });
    }
  }

  // 10. Start / Origin pin (clamped pill label inside bounds)
  if (scene.userPin && userProj && userProj.valid) {
    ctx.beginPath();
    ctx.arc(userProj.x, userProj.y, 13, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(2, 132, 199, 0.22)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(userProj.x, userProj.y, 7.2, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(userProj.x, userProj.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#0284C7';
    ctx.fill();

    ctx.font = '700 11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const lbl =
      scene.userPin.label.length > 16
        ? scene.userPin.label.slice(0, 15) + '…'
        : scene.userPin.label;
    const lw = ctx.measureText(lbl).width + 14;
    const clampedBx = Math.max(
      10,
      Math.min(Math.max(10, width - 58 - lw), userProj.x - lw / 2)
    );
    const clampedBy = Math.max(
      52,
      Math.min(Math.max(52, height - 28), userProj.y - 30)
    );

    ctx.fillStyle = '#FFFFFF';
    drawRoundRect(clampedBx, clampedBy, lw, 20, 10);
    ctx.fill();
    ctx.strokeStyle = '#BAE6FD';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#0F1B2D';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lbl, clampedBx + lw / 2, clampedBy + 10);

    usedLabelBoxes.push({
      x1: clampedBx - 8,
      y1: clampedBy - 8,
      x2: clampedBx + lw + 8,
      y2: userProj.y + 14,
    });
  }

  // 11. Decluttered Offset Hazard Callout Medallions with Crisp Leader Lines (ALWAYS legible & tappable!)
  if (pendingCrowns.length > 0) {
    const separated = declusterMedallions(
      pendingCrowns.map((c) => ({ id: c.hz.id, x: c.crown.x, y: c.crown.y })),
      width,
      height,
      36,
      medallionObstacles
    );

    for (let i = 0; i < pendingCrowns.length; i++) {
      const { hz, crown, footprintR } = pendingCrowns[i];
      const pos = separated[i];
      const isSelected = hz.id === selectedHazardId;
      const medR = isSelected ? 14 : 12.5;

      // Crisp white-cased leader line back to volume crown when offset
      const offsetDist = Math.hypot(pos.x - crown.x, pos.y - crown.y);
      if (offsetDist > 4) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(crown.x, crown.y);
        ctx.lineTo(pos.x, pos.y);
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.lineWidth = 3.6;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(crown.x, crown.y);
        ctx.lineTo(pos.x, pos.y);
        ctx.strokeStyle = hz.strokeColor;
        ctx.lineWidth = 1.7;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(crown.x, crown.y, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(crown.x, crown.y, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = hz.strokeColor;
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, medR + 2.5, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? '#0F1B2D' : '#FFFFFF';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(pos.x, pos.y, medR, 0, Math.PI * 2);
      ctx.fillStyle = hz.strokeColor;
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(hz.symbol, pos.x, pos.y + 0.5);
      ctx.restore();

      usedLabelBoxes.push({
        x1: pos.x - 20,
        y1: pos.y - 20,
        x2: pos.x + 20,
        y2: pos.y + 20,
      });
      usedLabelBoxes.push({
        x1: crown.x - 8,
        y1: crown.y - 8,
        x2: crown.x + 8,
        y2: crown.y + 8,
      });

      hazardTargets.push({
        id: hz.id,
        mx: pos.x,
        my: pos.y,
        mr: 17,
        cx: crown.x,
        cy: crown.y,
        footprintR,
        radiusMeters: hz.radiusMeters,
      });
    }
  }

  // 12. Sparse readable place labels drawn ONLY in clear open space (suppressing duplicates, overlaps & edge exits)
  const overlapsBox = (x1: number, y1: number, x2: number, y2: number) => {
    for (let i = 0; i < usedLabelBoxes.length; i++) {
      const b = usedLabelBoxes[i];
      if (x1 < b.x2 && x2 > b.x1 && y1 < b.y2 && y2 > b.y1) return true;
    }
    return false;
  };

  ctx.save();
  ctx.font = '600 11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const sortedPlaces = [...scene.placeLabels].sort((a, b) => a.priority - b.priority);
  for (let i = 0; i < sortedPlaces.length; i++) {
    const pl = sortedPlaces[i];
    const normLabel = pl.label.toLowerCase().trim();
    let isDuplicate = false;
    for (let t = 0; t < suppressedPlaceTokens.length; t++) {
      if (
        normLabel === suppressedPlaceTokens[t] ||
        suppressedPlaceTokens[t].includes(normLabel) ||
        normLabel.includes(suppressedPlaceTokens[t])
      ) {
        isDuplicate = true;
        break;
      }
    }
    if (isDuplicate) continue;

    const p = proj(pl.position);
    if (!p.valid) continue;
    const tw = ctx.measureText(pl.label).width + 12;
    const x1 = p.x - tw / 2;
    const y1 = p.y - 9;
    const x2 = p.x + tw / 2;
    const y2 = p.y + 9;

    // Suppress labels exiting safe bounds or overlapping pins/medallions/controls
    if (x1 < 12 || x2 > width - 58 || y1 < 54 || y2 > height - 16) continue;
    if (overlapsBox(x1, y1, x2, y2)) continue;
    usedLabelBoxes.push({ x1: x1 - 4, y1: y1 - 4, x2: x2 + 4, y2: y2 + 4 });

    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.strokeText(pl.label, p.x, p.y);
    ctx.fillStyle = '#1E293B';
    ctx.fillText(pl.label, p.x, p.y);
  }
  ctx.restore();

  return { hazardTargets, shelterTargets };
}

/**
 * 3-tier priority tap hit-tester:
 * 1. Exact tap on any decluttered hazard crown medallion (closest medallion wins).
 * 2. Direct tap on an evacuation shelter pin head.
 * 3. Tap inside a hazard volume footprint (smallest radiusMeters wins when zones overlap).
 */
export function resolve3DHitTarget(
  px: number,
  py: number,
  targets: Scene3DTargets
): HitTest3DResult | null {
  if (!Number.isFinite(px) || !Number.isFinite(py) || !targets) return null;

  // Tier 1: Direct tap on a decluttered hazard crown medallion
  let bestMedallion: { id: string; dist: number } | null = null;
  for (let i = 0; i < targets.hazardTargets.length; i++) {
    const h = targets.hazardTargets[i];
    const d = Math.hypot(px - h.mx, py - h.my);
    if (d <= h.mr && (!bestMedallion || d < bestMedallion.dist)) {
      bestMedallion = { id: h.id, dist: d };
    }
  }
  if (bestMedallion) {
    return { type: 'hazard', id: bestMedallion.id };
  }

  // Tier 2: Direct tap on a shelter pin head
  let bestShelter: { id: string; dist: number } | null = null;
  for (let i = 0; i < targets.shelterTargets.length; i++) {
    const s = targets.shelterTargets[i];
    const d = Math.hypot(px - s.x, py - s.y);
    if (d <= s.r && (!bestShelter || d < bestShelter.dist)) {
      bestShelter = { id: s.id, dist: d };
    }
  }
  if (bestShelter) {
    return { type: 'shelter', id: bestShelter.id };
  }

  // Tier 3: Tap inside a hazard volume footprint (smallest radiusMeters prioritized when overlapping)
  let bestFootprint: { id: string; radiusMeters: number; dist: number } | null = null;
  for (let i = 0; i < targets.hazardTargets.length; i++) {
    const h = targets.hazardTargets[i];
    const d = Math.hypot(px - h.cx, py - h.cy);
    if (
      d <= h.footprintR &&
      (!bestFootprint ||
        h.radiusMeters < bestFootprint.radiusMeters ||
        (h.radiusMeters === bestFootprint.radiusMeters && d < bestFootprint.dist))
    ) {
      bestFootprint = { id: h.id, radiusMeters: h.radiusMeters, dist: d };
    }
  }
  if (bestFootprint) {
    return { type: 'hazard', id: bestFootprint.id };
  }

  return null;
}
