import type { Camera3DState, Prepared3DScene } from './scene3dEngine';

/**
 * Bundled static self-contained ES5-safe Canvas 3D renderer runtime for Native WebView.
 *
 * Uses a static string bundle instead of dynamic runtime function serialization so
 * Hermes release bytecode builds render identically across Android and iOS with
 * zero network requests and zero CDNs. Automated parity tests in
 * `scripts/runAllTests.mts` execute both `canvas3dPainter.ts` and this bundle
 * side-by-side to ensure exact visual and hit-testing lockstep.
 */
export const SHARED_3D_CANVAS_RUNTIME_JS = `
function projectPoint3D(world, camera, viewportWidth, viewportHeight, worldRadiusMeters) {
  if (
    !world || !camera ||
    !Number.isFinite(world.x) || !Number.isFinite(world.y) || !Number.isFinite(world.z) ||
    !Number.isFinite(camera.yawDeg) || !Number.isFinite(camera.pitchDeg) ||
    !Number.isFinite(camera.zoom) || !Number.isFinite(camera.panX) || !Number.isFinite(camera.panY) ||
    !Number.isFinite(viewportWidth) || !Number.isFinite(viewportHeight) ||
    viewportWidth <= 0 || viewportHeight <= 0 ||
    !Number.isFinite(worldRadiusMeters) || worldRadiusMeters <= 0
  ) {
    return { x: 0, y: 0, depth: 0, scale: 0, valid: false };
  }

  var yaw = (camera.yawDeg * Math.PI) / 180;
  var clampedPitchDeg = Math.max(18, Math.min(78, camera.pitchDeg));
  var pitch = (clampedPitchDeg * Math.PI) / 180;
  var clampedZoom = Math.max(0.5, Math.min(4.0, camera.zoom));

  var dx = world.x - camera.panX;
  var dy = world.y - camera.panY;
  var dz = world.z;

  var cosY = Math.cos(yaw);
  var sinY = Math.sin(yaw);
  var rx = dx * cosY - dy * sinY;
  var ry = dx * sinY + dy * cosY;

  var cosP = Math.cos(pitch);
  var sinP = Math.sin(pitch);

  var camY = ry * sinP + dz * cosP;
  var camDepth = ry * cosP - dz * sinP;

  var focal = Math.max(1200, worldRadiusMeters * 2.8);
  var denom = focal + camDepth;
  if (!Number.isFinite(denom) || denom <= focal * 0.15) {
    return { x: 0, y: 0, depth: camDepth, scale: 0, valid: false };
  }

  var persp = focal / denom;
  var fitDim = Math.min(viewportWidth * 0.96, viewportHeight * 1.18);
  var basePxPerMeter = (fitDim * 0.49) / worldRadiusMeters;
  var pxScale = basePxPerMeter * clampedZoom * persp;

  return {
    x: viewportWidth * 0.5 + rx * pxScale,
    y: viewportHeight * 0.55 - camY * pxScale,
    depth: camDepth,
    scale: persp,
    valid: true
  };
}

function declusterMedallions(items, width, height, minDistance, obstacles) {
  var minD = typeof minDistance === 'number' ? minDistance : 36;
  var obs = obstacles || [];
  var pts = [];
  for (var k = 0; k < items.length; k++) {
    pts.push({ id: items[k].id, x: items[k].x, y: items[k].y });
  }
  var padLeft = 24;
  var padRight = 60;
  var padTop = 58;
  var padBottom = 26;
  var maxX = Math.max(padLeft, width - padRight);
  var maxY = Math.max(padTop, height - padBottom);

  for (var iter = 0; iter < 18; iter++) {
    var movedAny = false;

    for (var i0 = 0; i0 < pts.length; i0++) {
      for (var oi = 0; oi < obs.length; oi++) {
        var ob = obs[oi];
        var odx = pts[i0].x - ob.x;
        var ody = pts[i0].y - ob.y;
        var odist = Math.hypot(odx, ody);
        if (odist < ob.minDist) {
          movedAny = true;
          if (odist < 0.01) {
            odx = 0.7;
            ody = 0.75;
            odist = Math.hypot(odx, ody);
          }
          var opush = (ob.minDist - odist) * 0.78;
          pts[i0].x += (odx / odist) * opush;
          pts[i0].y += (ody / odist) * opush;
        }
      }
    }

    for (var i = 0; i < pts.length; i++) {
      for (var j = i + 1; j < pts.length; j++) {
        var dx = pts[j].x - pts[i].x;
        var dy = pts[j].y - pts[i].y;
        var dist = Math.hypot(dx, dy);
        if (dist < minD) {
          movedAny = true;
          if (dist < 0.01) {
            dx = (j % 2 === 0 ? 1 : -1) * 0.9;
            dy = -0.55;
            dist = Math.hypot(dx, dy);
          }
          var push = (minD - dist) * 0.56;
          var ux = dx / dist;
          var uy = dy / dist;
          pts[i].x -= ux * push;
          pts[i].y -= uy * push;
          pts[j].x += ux * push;
          pts[j].y += uy * push;
        }
      }
    }

    for (var m = 0; m < pts.length; m++) {
      pts[m].x = Math.max(padLeft, Math.min(maxX, pts[m].x));
      pts[m].y = Math.max(padTop, Math.min(maxY, pts[m].y));
    }
    if (!movedAny) break;
  }
  return pts;
}

function paintPrepared3DScene(ctx, width, height, scene, camera, selectedHazardId) {
  var hazardTargets = [];
  var shelterTargets = [];

  function proj(pt) {
    return projectPoint3D(pt, camera, width, height, scene.worldRadiusMeters);
  }

  function drawRoundRect(x, y, w, h, r) {
    var rad = Math.min(r, w * 0.5, h * 0.5);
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
  }

  var bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#D7ECEF');
  bgGrad.addColorStop(0.45, '#E9F4F6');
  bgGrad.addColorStop(1, '#F3F8FA');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  if (scene.skirtQuads && scene.skirtQuads.length > 0) {
    var minSx = width, maxSx = 0, minSy = height, maxSy = 0, validFloor = 0;
    for (var sf = 0; sf < scene.skirtQuads.length; sf += 2) {
      var fp = proj(scene.skirtQuads[sf].botA);
      if (!fp.valid) continue;
      validFloor++;
      if (fp.x < minSx) minSx = fp.x;
      if (fp.x > maxSx) maxSx = fp.x;
      if (fp.y < minSy) minSy = fp.y;
      if (fp.y > maxSy) maxSy = fp.y;
    }
    if (validFloor >= 4) {
      var scx = (minSx + maxSx) * 0.5;
      var scy = (minSy + maxSy) * 0.5 + 10;
      var srx = Math.max(40, (maxSx - minSx) * 0.48);
      var sry = Math.max(20, (maxSy - minSy) * 0.45);
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(scx, scy, srx, sry, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(15, 27, 45, 0.08)';
      ctx.fill();
      ctx.restore();
    }
  }

  var projectedSkirts = [];
  for (var si = 0; si < scene.skirtQuads.length; si++) {
    var q = scene.skirtQuads[si];
    var p1 = proj(q.topA);
    var p2 = proj(q.topB);
    var p3 = proj(q.botB);
    var p4 = proj(q.botA);
    if (!p1.valid || !p2.valid || !p3.valid || !p4.valid) continue;
    projectedSkirts.push({
      pts: [p1, p2, p3, p4],
      depth: (p1.depth + p2.depth + p3.depth + p4.depth) * 0.25,
      shade: q.shade
    });
  }
  projectedSkirts.sort(function (a, b) { return b.depth - a.depth; });

  for (var sj = 0; sj < projectedSkirts.length; sj++) {
    var sk = projectedSkirts[sj];
    var rCh = Math.round(146 * sk.shade);
    var gCh = Math.round(170 * sk.shade);
    var bCh = Math.round(166 * sk.shade);
    ctx.beginPath();
    ctx.moveTo(sk.pts[0].x, sk.pts[0].y);
    ctx.lineTo(sk.pts[1].x, sk.pts[1].y);
    ctx.lineTo(sk.pts[2].x, sk.pts[2].y);
    ctx.lineTo(sk.pts[3].x, sk.pts[3].y);
    ctx.closePath();
    ctx.fillStyle = 'rgb(' + rCh + ',' + gCh + ',' + bCh + ')';
    ctx.fill();
  }

  var projectedTris = [];
  for (var ti = 0; ti < scene.terrainTriangles.length; ti++) {
    var t = scene.terrainTriangles[ti];
    var pa = proj(t.a);
    var pb = proj(t.b);
    var pc = proj(t.c);
    if (!pa.valid || !pb.valid || !pc.valid) continue;

    var baseR, baseG, baseB;
    if (t.isWater) {
      baseR = 112; baseG = 191; baseB = 200;
    } else if (t.isBeach) {
      baseR = 232; baseG = 225; baseB = 201;
    } else {
      var elevNorm = Math.max(0, Math.min(1, t.avgZ / 680));
      baseR = 210 - elevNorm * 62;
      baseG = 232 - elevNorm * 36;
      baseB = 216 - elevNorm * 52;
    }

    var sh = scene.layers.terrain ? t.shade : 0.94;
    var r = Math.min(255, Math.max(40, Math.round(baseR * sh)));
    var g = Math.min(255, Math.max(60, Math.round(baseG * sh)));
    var b = Math.min(255, Math.max(60, Math.round(baseB * sh)));

    projectedTris.push({
      pa: pa, pb: pb, pc: pc,
      depth: (pa.depth + pb.depth + pc.depth) / 3,
      fill: 'rgb(' + r + ',' + g + ',' + b + ')',
      stroke: scene.layers.terrain
        ? 'rgba(' + Math.max(20, r - 14) + ',' + Math.max(30, g - 14) + ',' + Math.max(30, b - 12) + ',0.42)'
        : 'rgb(' + r + ',' + g + ',' + b + ')'
    });
  }

  projectedTris.sort(function (a, b) { return b.depth - a.depth; });
  ctx.lineWidth = 0.7;
  for (var tj = 0; tj < projectedTris.length; tj++) {
    var tri = projectedTris[tj];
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

  function strokePolyline(pts, strokeStyle, lineWidth, dash) {
    var projected = [];
    for (var k = 0; k < pts.length; k++) {
      var pp = proj(pts[k]);
      if (pp.valid) projected.push(pp);
    }
    if (projected.length < 2) return;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(projected[0].x, projected[0].y);
    for (var k2 = 1; k2 < projected.length; k2++) {
      ctx.lineTo(projected[k2].x, projected[k2].y);
    }
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (dash && dash.length > 0 && ctx.setLineDash) ctx.setLineDash(dash);
    ctx.stroke();
    ctx.restore();
  }

  if (scene.layers.roads) {
    for (var ri = 0; ri < scene.normalRoads.length; ri++) {
      var rd = scene.normalRoads[ri];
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

  if (scene.layers.roads && scene.layers.hazards) {
    for (var hri = 0; hri < scene.hazardRoads.length; hri++) {
      var hrd = scene.hazardRoads[hri];
      var accent =
        hrd.hazardSeverity === 'critical'
          ? '#DC2626'
          : hrd.hazardSeverity === 'high'
          ? '#EA580C'
          : hrd.hazardSeverity === 'moderate'
          ? '#D97706'
          : '#CA8A04';
      strokePolyline(hrd.points, 'rgba(255,255,255,0.95)', 7.0);
      strokePolyline(hrd.points, accent, 4.2);
      strokePolyline(hrd.points, '#FFF7ED', 1.5, [4, 6]);
    }
  }

  if (scene.layers.route) {
    for (var nri = 0; nri < scene.normalRoute.length; nri++) {
      var nseg = scene.normalRoute[nri];
      strokePolyline(nseg, 'rgba(15, 27, 45, 0.20)', 10.2);
      strokePolyline(nseg, '#FFFFFF', 8.2);
      strokePolyline(nseg, '#0F766E', 5.0);
    }
  }

  var pendingCrowns = [];
  if (scene.layers.hazards) {
    var sortedHazards = [];
    for (var hi = 0; hi < scene.hazardVolumes.length; hi++) {
      var hzItem = scene.hazardVolumes[hi];
      var cp = proj(hzItem.center);
      if (cp.valid) sortedHazards.push({ hz: hzItem, cProj: cp });
    }
    sortedHazards.sort(function (a, b) { return b.cProj.depth - a.cProj.depth; });

    for (var hIdx = 0; hIdx < sortedHazards.length; hIdx++) {
      var hz = sortedHazards[hIdx].hz;
      var cProj = sortedHazards[hIdx].cProj;
      var isSelected = hz.id === selectedHazardId;
      var basePts = [];
      var topPts = [];
      var ringOk = true;
      for (var bi = 0; bi < hz.baseRing.length; bi++) {
        var bp = proj(hz.baseRing[bi]);
        var tp = proj(hz.topRing[bi]);
        if (!bp.valid || !tp.valid) { ringOk = false; break; }
        basePts.push(bp);
        topPts.push(tp);
      }
      if (!ringOk || basePts.length < 3) continue;

      ctx.beginPath();
      ctx.moveTo(basePts[0].x, basePts[0].y);
      for (var bi2 = 1; bi2 < basePts.length; bi2++) ctx.lineTo(basePts[bi2].x, basePts[bi2].y);
      ctx.closePath();
      ctx.fillStyle = hz.wallColor;
      ctx.fill();
      ctx.strokeStyle = hz.strokeColor;
      ctx.lineWidth = isSelected ? 2.4 : 1.3;
      ctx.stroke();

      var walls = [];
      var count = basePts.length;
      for (var wi = 0; wi < count; wi++) {
        var next = (wi + 1) % count;
        walls.push({
          pts: [basePts[wi], basePts[next], topPts[next], topPts[wi]],
          depth: (basePts[wi].depth + basePts[next].depth + topPts[next].depth + topPts[wi].depth) * 0.25
        });
      }
      walls.sort(function (a, b) { return b.depth - a.depth; });
      for (var wj = 0; wj < walls.length; wj++) {
        var wq = walls[wj];
        ctx.beginPath();
        ctx.moveTo(wq.pts[0].x, wq.pts[0].y);
        ctx.lineTo(wq.pts[1].x, wq.pts[1].y);
        ctx.lineTo(wq.pts[2].x, wq.pts[2].y);
        ctx.lineTo(wq.pts[3].x, wq.pts[3].y);
        ctx.closePath();
        ctx.fillStyle = hz.wallColor;
        ctx.fill();
      }

      ctx.beginPath();
      ctx.moveTo(topPts[0].x, topPts[0].y);
      for (var ti2 = 1; ti2 < topPts.length; ti2++) ctx.lineTo(topPts[ti2].x, topPts[ti2].y);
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

      var crown = proj(hz.topCenter);
      if (crown.valid) {
        var maxFootprintR = 18;
        for (var fi = 0; fi < topPts.length; fi++) {
          var fd = Math.hypot(topPts[fi].x - crown.x, topPts[fi].y - crown.y);
          if (fd > maxFootprintR) maxFootprintR = fd;
        }
        pendingCrowns.push({
          hz: hz,
          crown: crown,
          groundCenter: cProj,
          footprintR: Math.min(72, Math.max(18, maxFootprintR * 0.85))
        });
      }
    }
  }

  // Bright foreground route pass OVER hazard fills so crossings stay unmistakable
  if (scene.layers.route) {
    for (var nri2 = 0; nri2 < scene.normalRoute.length; nri2++) {
      var nseg2 = scene.normalRoute[nri2];
      strokePolyline(nseg2, 'rgba(255, 255, 255, 0.88)', 7.6);
      strokePolyline(nseg2, '#0F766E', 4.8);
    }
    for (var hrti = 0; hrti < scene.hazardRoute.length; hrti++) {
      var hseg = scene.hazardRoute[hrti];
      if (scene.layers.hazards) {
        strokePolyline(hseg, 'rgba(15, 27, 45, 0.35)', 11.2);
        strokePolyline(hseg, '#FFFFFF', 9.2);
        strokePolyline(hseg, '#EF4444', 5.6);
        strokePolyline(hseg, '#FEF3C7', 2.4, [6, 5]);
      } else {
        strokePolyline(hseg, 'rgba(255, 255, 255, 0.88)', 7.6);
        strokePolyline(hseg, '#0F766E', 4.8);
      }
    }
  }

  var usedLabelBoxes = [
    { x1: 0, y1: 0, x2: 112, y2: 54 },
    { x1: width - 56, y1: 0, x2: width, y2: 252 }
  ];
  var medallionObstacles = [];
  var suppressedPlaceTokens = [];

  function collectTokens(raw) {
    if (!raw) return;
    var parts = String(raw).toLowerCase().replace(/[^a-z0-9\\-\\s]/g, ' ').split(/\\s+/);
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].length >= 4) suppressedPlaceTokens.push(parts[i]);
    }
  }

  var userProj = scene.userPin ? proj(scene.userPin.position) : null;
  if (scene.userPin && userProj && userProj.valid) {
    collectTokens(scene.userPin.label);
    medallionObstacles.push({ x: userProj.x, y: userProj.y, minDist: 40 });
    medallionObstacles.push({ x: userProj.x, y: userProj.y - 22, minDist: 36 });
  }

  var recShelterScreen = null;
  if (scene.layers.centers) {
    var sortedShelters = [];
    for (var ci = 0; ci < scene.shelters.length; ci++) {
      var shItem = scene.shelters[ci];
      var shp = proj(shItem.position);
      if (shp.valid) sortedShelters.push({ s: shItem, p: shp });
    }
    sortedShelters.sort(function (a, b) {
      return a.s.isRecommended ? 1 : b.s.isRecommended ? -1 : b.p.depth - a.p.depth;
    });

    for (var cj = 0; cj < sortedShelters.length; cj++) {
      var s = sortedShelters[cj].s;
      var p = sortedShelters[cj].p;
      if (s.isRecommended) {
        collectTokens(s.name);
        collectTokens(s.shortLabel);
        recShelterScreen = { x: p.x, y: p.y };
        var stemTopY = p.y - 24;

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
        ctx.fillText('\\u2302', p.x, stemTopY + 0.5);

        var slbl = s.shortLabel;
        ctx.font = '700 11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        var slw = ctx.measureText(slbl).width + 16;
        var sbx = Math.max(10, Math.min(Math.max(10, width - 58 - slw), p.x - slw / 2));
        var sby = Math.max(52, Math.min(Math.max(52, height - 30), stemTopY - 30));
        ctx.fillStyle = '#0F1B2D';
        drawRoundRect(sbx, sby, slw, 22, 11);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(slbl, sbx + slw / 2, sby + 11);

        usedLabelBoxes.push({ x1: sbx - 8, y1: sby - 8, x2: sbx + slw + 8, y2: p.y + 10 });
        medallionObstacles.push({ x: p.x, y: stemTopY, minDist: 36 });
        medallionObstacles.push({ x: sbx + slw / 2, y: sby + 11, minDist: 34 });

        shelterTargets.push({ id: s.id, x: p.x, y: stemTopY, r: 20 });
        continue;
      }

      var crowded = false;
      if (userProj && userProj.valid && Math.hypot(p.x - userProj.x, p.y - userProj.y) < 26) {
        crowded = true;
      }
      if (!crowded && recShelterScreen && Math.hypot(p.x - recShelterScreen.x, p.y - recShelterScreen.y) < 28) {
        crowded = true;
      }
      if (!crowded) {
        for (var chk = 0; chk < pendingCrowns.length; chk++) {
          var hc = pendingCrowns[chk];
          var dTop = Math.hypot(p.x - hc.crown.x, p.y - hc.crown.y);
          var dBase = Math.hypot(p.x - hc.groundCenter.x, p.y - hc.groundCenter.y);
          if (dTop < 26 || dBase < Math.max(22, hc.footprintR * 0.85)) {
            crowded = true;
            break;
          }
        }
      }
      if (crowded) continue;

      var secTopY = p.y - 10;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, secTopY);
      ctx.strokeStyle = 'rgba(15,27,45,0.35)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(p.x, secTopY, 7, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(p.x, secTopY, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = s.color;
      ctx.fill();

      shelterTargets.push({ id: s.id, x: p.x, y: secTopY, r: 13 });
    }
  }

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
    var ulbl = scene.userPin.label.length > 16
      ? scene.userPin.label.slice(0, 15) + '\\u2026'
      : scene.userPin.label;
    var ulw = ctx.measureText(ulbl).width + 14;
    var ubx = Math.max(10, Math.min(Math.max(10, width - 58 - ulw), userProj.x - ulw / 2));
    var uby = Math.max(52, Math.min(Math.max(52, height - 28), userProj.y - 30));
    ctx.fillStyle = '#FFFFFF';
    drawRoundRect(ubx, uby, ulw, 20, 10);
    ctx.fill();
    ctx.strokeStyle = '#BAE6FD';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#0F1B2D';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ulbl, ubx + ulw / 2, uby + 10);

    usedLabelBoxes.push({ x1: ubx - 8, y1: uby - 8, x2: ubx + ulw + 8, y2: userProj.y + 14 });
  }

  if (pendingCrowns.length > 0) {
    var crownInputs = [];
    for (var pci = 0; pci < pendingCrowns.length; pci++) {
      crownInputs.push({
        id: pendingCrowns[pci].hz.id,
        x: pendingCrowns[pci].crown.x,
        y: pendingCrowns[pci].crown.y
      });
    }
    var separated = declusterMedallions(crownInputs, width, height, 36, medallionObstacles);

    for (var pcj = 0; pcj < pendingCrowns.length; pcj++) {
      var phz = pendingCrowns[pcj].hz;
      var pcrown = pendingCrowns[pcj].crown;
      var pfoot = pendingCrowns[pcj].footprintR;
      var ppos = separated[pcj];
      var psel = phz.id === selectedHazardId;
      var medR = psel ? 14 : 12.5;

      var offsetDist = Math.hypot(ppos.x - pcrown.x, ppos.y - pcrown.y);
      if (offsetDist > 4) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pcrown.x, pcrown.y);
        ctx.lineTo(ppos.x, ppos.y);
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.lineWidth = 3.6;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(pcrown.x, pcrown.y);
        ctx.lineTo(ppos.x, ppos.y);
        ctx.strokeStyle = phz.strokeColor;
        ctx.lineWidth = 1.7;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(pcrown.x, pcrown.y, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(pcrown.x, pcrown.y, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = phz.strokeColor;
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.beginPath();
      ctx.arc(ppos.x, ppos.y, medR + 2.5, 0, Math.PI * 2);
      ctx.fillStyle = psel ? '#0F1B2D' : '#FFFFFF';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(ppos.x, ppos.y, medR, 0, Math.PI * 2);
      ctx.fillStyle = phz.strokeColor;
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(phz.symbol, ppos.x, ppos.y + 0.5);
      ctx.restore();

      usedLabelBoxes.push({ x1: ppos.x - 20, y1: ppos.y - 20, x2: ppos.x + 20, y2: ppos.y + 20 });
      usedLabelBoxes.push({ x1: pcrown.x - 8, y1: pcrown.y - 8, x2: pcrown.x + 8, y2: pcrown.y + 8 });

      hazardTargets.push({
        id: phz.id,
        mx: ppos.x,
        my: ppos.y,
        mr: 17,
        cx: pcrown.x,
        cy: pcrown.y,
        footprintR: pfoot,
        radiusMeters: phz.radiusMeters
      });
    }
  }

  function overlapsBox(x1, y1, x2, y2) {
    for (var li = 0; li < usedLabelBoxes.length; li++) {
      var bx = usedLabelBoxes[li];
      if (x1 < bx.x2 && x2 > bx.x1 && y1 < bx.y2 && y2 > bx.y1) return true;
    }
    return false;
  }

  ctx.save();
  ctx.font = '600 11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  var sortedPlaces = scene.placeLabels.slice().sort(function (a, b) { return a.priority - b.priority; });
  for (var pi = 0; pi < sortedPlaces.length; pi++) {
    var pl = sortedPlaces[pi];
    var normLabel = pl.label.toLowerCase().trim();
    var isDup = false;
    for (var tk = 0; tk < suppressedPlaceTokens.length; tk++) {
      if (
        normLabel === suppressedPlaceTokens[tk] ||
        suppressedPlaceTokens[tk].indexOf(normLabel) !== -1 ||
        normLabel.indexOf(suppressedPlaceTokens[tk]) !== -1
      ) {
        isDup = true;
        break;
      }
    }
    if (isDup) continue;

    var plp = proj(pl.position);
    if (!plp.valid) continue;
    var tw = ctx.measureText(pl.label).width + 12;
    var lx1 = plp.x - tw / 2;
    var ly1 = plp.y - 9;
    var lx2 = plp.x + tw / 2;
    var ly2 = plp.y + 9;
    if (lx1 < 12 || lx2 > width - 58 || ly1 < 54 || ly2 > height - 16) continue;
    if (overlapsBox(lx1, ly1, lx2, ly2)) continue;
    usedLabelBoxes.push({ x1: lx1 - 4, y1: ly1 - 4, x2: lx2 + 4, y2: ly2 + 4 });

    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.strokeText(pl.label, plp.x, plp.y);
    ctx.fillStyle = '#1E293B';
    ctx.fillText(pl.label, plp.x, plp.y);
  }
  ctx.restore();

  return { hazardTargets: hazardTargets, shelterTargets: shelterTargets };
}

function resolve3DHitTarget(px, py, targets) {
  if (!Number.isFinite(px) || !Number.isFinite(py) || !targets) return null;

  var bestMedallion = null;
  for (var i = 0; i < targets.hazardTargets.length; i++) {
    var h = targets.hazardTargets[i];
    var d = Math.hypot(px - h.mx, py - h.my);
    if (d <= h.mr && (!bestMedallion || d < bestMedallion.dist)) {
      bestMedallion = { id: h.id, dist: d };
    }
  }
  if (bestMedallion) {
    return { type: 'hazard', id: bestMedallion.id };
  }

  var bestShelter = null;
  for (var j = 0; j < targets.shelterTargets.length; j++) {
    var s = targets.shelterTargets[j];
    var sd = Math.hypot(px - s.x, py - s.y);
    if (sd <= s.r && (!bestShelter || sd < bestShelter.dist)) {
      bestShelter = { id: s.id, dist: sd };
    }
  }
  if (bestShelter) {
    return { type: 'shelter', id: bestShelter.id };
  }

  var bestFootprint = null;
  for (var k = 0; k < targets.hazardTargets.length; k++) {
    var fh = targets.hazardTargets[k];
    var fd = Math.hypot(px - fh.cx, py - fh.cy);
    if (
      fd <= fh.footprintR &&
      (!bestFootprint ||
        fh.radiusMeters < bestFootprint.radiusMeters ||
        (fh.radiusMeters === bestFootprint.radiusMeters && fd < bestFootprint.dist))
    ) {
      bestFootprint = { id: fh.id, radiusMeters: fh.radiusMeters, dist: fd };
    }
  }
  if (bestFootprint) {
    return { type: 'hazard', id: bestFootprint.id };
  }

  return null;
}
`;

/**
 * Safely serializes JSON for embedding inside an inline `<script>` tag,
 * preventing `</script>` breakouts and JS line-separator parse errors.
 */
export function serializeSafeInlineJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * Escapes HTML special characters for safe text interpolation.
 */
export function escapeHtmlText(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates a 100% offline, self-contained HTML document for Native WebView using
 * the bundled static `SHARED_3D_CANVAS_RUNTIME_JS` string.
 * Safe in Hermes release bytecode — zero dynamic function serialization, zero remote CDNs.
 */
export function buildNative3DWebViewHtml(
  scene: Prepared3DScene,
  initialCamera: Camera3DState,
  selectedHazardId: string | null,
  interactionMode: 'orbit' | 'pan'
): string {
  const safePayload = serializeSafeInlineJson({
    scene,
    camera: initialCamera,
    selectedHazardId,
    interactionMode,
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #E9F4F6;
      touch-action: none;
      -webkit-user-select: none;
      user-select: none;
    }
    canvas {
      display: block;
      width: 100%;
      height: 100%;
      touch-action: none;
    }
  </style>
</head>
<body>
  <canvas id="c"></canvas>
  <script>
    (function () {
      ${SHARED_3D_CANVAS_RUNTIME_JS}

      var initial = ${safePayload};
      var scene = initial.scene;
      var camera = Object.assign({}, initial.camera);
      var selectedHazardId = initial.selectedHazardId || null;
      var interactionMode = initial.interactionMode === 'pan' ? 'pan' : 'orbit';
      var lastTargets = { hazardTargets: [], shelterTargets: [] };

      var canvas = document.getElementById('c');
      var ctx = canvas.getContext('2d');

      function post(msg) {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify(msg));
        }
      }

      function clampCamera() {
        camera.pitchDeg = Math.max(20, Math.min(75, camera.pitchDeg));
        camera.zoom = Math.max(0.65, Math.min(3.2, camera.zoom));
        var maxPan = Math.max(2200, scene.worldRadiusMeters * 1.45);
        camera.panX = Math.max(scene.defaultCamera.panX - maxPan, Math.min(scene.defaultCamera.panX + maxPan, camera.panX));
        camera.panY = Math.max(scene.defaultCamera.panY - maxPan, Math.min(scene.defaultCamera.panY + maxPan, camera.panY));
      }

      function render() {
        if (!ctx) return;
        var rect = canvas.getBoundingClientRect();
        var w = Math.max(1, Math.round(rect.width));
        var h = Math.max(1, Math.round(rect.height));
        var dpr = Math.min(2.5, window.devicePixelRatio || 1);
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        clampCamera();
        lastTargets = paintPrepared3DScene(ctx, w, h, scene, camera, selectedHazardId);
      }

      function notifyCamera() {
        post({
          type: 'cameraSync',
          yawDeg: Math.round(camera.yawDeg * 10) / 10,
          pitchDeg: Math.round(camera.pitchDeg * 10) / 10,
          zoom: Math.round(camera.zoom * 100) / 100
        });
      }

      function handleTapAt(clientX, clientY) {
        var rect = canvas.getBoundingClientRect();
        var hit = resolve3DHitTarget(clientX - rect.left, clientY - rect.top, lastTargets);
        if (hit) {
          if (hit.type === 'hazard') {
            selectedHazardId = hit.id;
            render();
            post({ type: 'selectHazard', id: hit.id });
          } else if (hit.type === 'shelter') {
            post({ type: 'selectCenter', id: hit.id });
          }
        }
      }

      window.__ELIKAS_3D_CMD = function (cmd) {
        if (!cmd || typeof cmd !== 'object') return;
        if (cmd.type === 'setScene' && cmd.scene) {
          scene = cmd.scene;
          if (cmd.resetCamera && scene.defaultCamera) {
            camera = Object.assign({}, scene.defaultCamera);
          }
          render();
          notifyCamera();
          return;
        }
        if (cmd.type === 'setSelectedHazard') {
          selectedHazardId = typeof cmd.id === 'string' ? cmd.id : null;
          render();
          return;
        }
        if (cmd.type === 'setMode') {
          interactionMode = cmd.mode === 'pan' ? 'pan' : 'orbit';
          return;
        }
        if (cmd.type === 'zoomBy' && Number.isFinite(cmd.delta)) {
          camera.zoom = camera.zoom + cmd.delta;
          render();
          notifyCamera();
          return;
        }
        if (cmd.type === 'setPitch' && Number.isFinite(cmd.pitchDeg)) {
          camera.pitchDeg = cmd.pitchDeg;
          render();
          notifyCamera();
          return;
        }
        if (cmd.type === 'resetNorth') {
          camera.yawDeg = 0;
          render();
          notifyCamera();
          return;
        }
        if (cmd.type === 'resetFit' && scene.defaultCamera) {
          camera = Object.assign({}, scene.defaultCamera);
          render();
          notifyCamera();
          return;
        }
      };

      var activeMode = 'none';
      var startX = 0;
      var startY = 0;
      var lastX = 0;
      var lastY = 0;
      var moved = 0;
      var lastPinchDist = 0;

      canvas.addEventListener('touchstart', function (ev) {
        if (ev.touches.length === 1) {
          activeMode = 'single';
          startX = lastX = ev.touches[0].clientX;
          startY = lastY = ev.touches[0].clientY;
          moved = 0;
        } else if (ev.touches.length === 2) {
          activeMode = 'pinch';
          var dx = ev.touches[1].clientX - ev.touches[0].clientX;
          var dy = ev.touches[1].clientY - ev.touches[0].clientY;
          lastPinchDist = Math.hypot(dx, dy);
          lastX = (ev.touches[0].clientX + ev.touches[1].clientX) * 0.5;
          lastY = (ev.touches[0].clientY + ev.touches[1].clientY) * 0.5;
          moved = 999;
        }
      }, { passive: false });

      canvas.addEventListener('touchmove', function (ev) {
        ev.preventDefault();
        if (activeMode === 'single' && ev.touches.length === 1) {
          var cx = ev.touches[0].clientX;
          var cy = ev.touches[0].clientY;
          var dx = cx - lastX;
          var dy = cy - lastY;
          moved += Math.hypot(dx, dy);
          lastX = cx;
          lastY = cy;

          if (interactionMode === 'pan') {
            var scale = (scene.worldRadiusMeters * 2.1) / (Math.max(240, canvas.clientWidth) * camera.zoom);
            var yawRad = (camera.yawDeg * Math.PI) / 180;
            var wx = -dx * scale;
            var wy = dy * scale;
            camera.panX += wx * Math.cos(yawRad) + wy * Math.sin(yawRad);
            camera.panY += -wx * Math.sin(yawRad) + wy * Math.cos(yawRad);
          } else {
            camera.yawDeg = ((camera.yawDeg + dx * 0.42) % 360 + 360) % 360;
            if (camera.yawDeg > 180) camera.yawDeg -= 360;
            camera.pitchDeg = camera.pitchDeg + dy * 0.28;
          }
          render();
        } else if (activeMode === 'pinch' && ev.touches.length === 2) {
          var pdx = ev.touches[1].clientX - ev.touches[0].clientX;
          var pdy = ev.touches[1].clientY - ev.touches[0].clientY;
          var dist = Math.hypot(pdx, pdy);
          var mx = (ev.touches[0].clientX + ev.touches[1].clientX) * 0.5;
          var my = (ev.touches[0].clientY + ev.touches[1].clientY) * 0.5;
          if (lastPinchDist > 10) {
            camera.zoom = camera.zoom * (dist / lastPinchDist);
          }
          var s = (scene.worldRadiusMeters * 2.0) / (Math.max(240, canvas.clientWidth) * camera.zoom);
          var yRad = (camera.yawDeg * Math.PI) / 180;
          var mwx = -(mx - lastX) * s;
          var mwy = (my - lastY) * s;
          camera.panX += mwx * Math.cos(yRad) + mwy * Math.sin(yRad);
          camera.panY += -mwx * Math.sin(yRad) + mwy * Math.cos(yRad);
          lastPinchDist = dist;
          lastX = mx;
          lastY = my;
          render();
        }
      }, { passive: false });

      canvas.addEventListener('touchend', function (ev) {
        if (activeMode === 'single' && moved < 10) {
          handleTapAt(startX, startY);
        } else if (moved >= 10) {
          notifyCamera();
        }
        if (ev.touches.length === 0) activeMode = 'none';
      });

      window.addEventListener('resize', render);
      render();
      notifyCamera();
    })();
  </script>
</body>
</html>`;
}
