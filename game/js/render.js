// Canvas renderer: a perspective Glass Coast at dawn, drawn from code.
// Terrain mesh, sea, runway, town, lighthouse, turbines, rings and the
// Skimmer herself — chase view or cockpit, no images anywhere.

import { BOATS, CLOUDS, HOUSES, RINGS, TREES, TURBINES, WORLD, terrainHeight } from "./world.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

function mix(c1, c2, t) {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}
function css(c, alpha = 1) {
  return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;
}
const FOG = [246, 196, 160];

export function makeCamera(state) {
  const cockpit = state.camera === "cockpit";
  const camPitch = state.pitch * 0.72 - (cockpit ? 0.015 : 0.075);
  const forward = [
    Math.sin(state.heading) * Math.cos(camPitch),
    Math.sin(camPitch),
    Math.cos(state.heading) * Math.cos(camPitch),
  ];
  let right = [Math.cos(state.heading), 0, -Math.sin(state.heading)];
  let up = [
    forward[1] * right[2] - forward[2] * right[1],
    forward[2] * right[0] - forward[0] * right[2],
    forward[0] * right[1] - forward[1] * right[0],
  ];
  const camRoll = state.roll * (cockpit ? 0.92 : 0.58);
  const cosR = Math.cos(camRoll);
  const sinR = Math.sin(camRoll);
  const rolledRight = right.map((v, i) => v * cosR + up[i] * sinR);
  const rolledUp = up.map((v, i) => v * cosR - right[i] * sinR);
  right = rolledRight;
  up = rolledUp;

  const back = cockpit ? -3 : 36;
  const lift = cockpit ? 2.4 : 11;
  const pos = [
    state.x - forward[0] * back + up[0] * lift,
    state.y - forward[1] * back + up[1] * lift,
    state.z - forward[2] * back + up[2] * lift,
  ];
  return { pos, forward, right, up, cockpit };
}

function projector(camera, width, height) {
  const focal = height * 1.02;
  const shakeX = camera.shake ? (Math.random() - 0.5) * camera.shake * 14 : 0;
  const shakeY = camera.shake ? (Math.random() - 0.5) * camera.shake * 10 : 0;
  return (x, y, z) => {
    const dx = x - camera.pos[0];
    const dy = y - camera.pos[1];
    const dz = z - camera.pos[2];
    const cx = dx * camera.right[0] + dy * camera.right[1] + dz * camera.right[2];
    const cy = dx * camera.up[0] + dy * camera.up[1] + dz * camera.up[2];
    const cz = dx * camera.forward[0] + dy * camera.forward[1] + dz * camera.forward[2];
    if (cz < 2) return null;
    const scale = focal / cz;
    return { x: width / 2 + cx * scale + shakeX, y: height * 0.52 - cy * scale + shakeY, z: cz, scale };
  };
}

function polygon(ctx, points, fill, stroke) {
  if (points.some((p) => !p)) return false;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  return true;
}

function drawSky(ctx, width, height, state, project, time) {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#123a63");
  gradient.addColorStop(0.34, "#3d7ea6");
  gradient.addColorStop(0.58, "#e9a37c");
  gradient.addColorStop(0.72, "#ffd9a0");
  gradient.addColorStop(1, "#7fb2b5");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  // Fading stars up high, aurora ribbons the Skimmer is named for.
  ctx.fillStyle = "rgba(255,255,255,.75)";
  for (let i = 0; i < 70; i += 1) {
    const x = ((i * 173.3) % width);
    const y = ((i * 97.7) % (height * 0.34));
    ctx.globalAlpha = 0.18 + ((i * 37) % 10) / 22;
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;
  for (let band = 0; band < 3; band += 1) {
    ctx.beginPath();
    for (let x = -40; x <= width + 40; x += 28) {
      const y = height * (0.1 + band * 0.045)
        + Math.sin(x * 0.004 + time * 0.22 + band * 1.7) * 26
        + Math.sin(x * 0.011 - time * 0.13) * 9;
      if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = band === 1 ? "rgba(141,240,210,.34)" : "rgba(120,220,255,.2)";
    ctx.lineWidth = 13 - band * 3;
    ctx.lineCap = "round";
    ctx.stroke();
  }

  const sun = project(state.x + 5200, 620, state.z + 6800);
  if (sun) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, height * 0.42);
    glow.addColorStop(0, "rgba(255,244,196,.95)");
    glow.addColorStop(0.12, "rgba(255,205,120,.55)");
    glow.addColorStop(1, "rgba(255,180,110,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 30, 0, Math.PI * 2);
    ctx.fillStyle = "#fff3c4";
    ctx.fill();
  }
}

function terrainColour(height, slope, x, z, time) {
  let colour;
  if (height < 1.5) {
    const sparkle = 0.5 + 0.5 * Math.sin(x * 0.05 + z * 0.037 + time * 1.6);
    colour = mix([24, 105, 128], [72, 178, 190], sparkle * 0.45);
  } else if (height < 11) colour = [232, 205, 150];
  else if (height < 80) colour = mix([86, 158, 92], [126, 184, 96], clamp(height / 80, 0, 1));
  else if (height < 190) colour = mix([58, 128, 82], [42, 102, 74], clamp((height - 80) / 110, 0, 1));
  else if (height < 305) colour = mix([112, 116, 104], [146, 138, 124], clamp((height - 190) / 115, 0, 1));
  else colour = [238, 244, 246];
  const shade = clamp(1 - slope * 0.0035, 0.68, 1.08);
  return colour.map((v) => v * shade);
}

function drawTerrain(ctx, state, project, time) {
  const step = 125;
  const range = 2625;
  const centreX = Math.round(state.x / step) * step;
  const centreZ = Math.round(state.z / step) * step;
  const cells = [];
  for (let gx = -range; gx < range; gx += step) {
    for (let gz = -range; gz < range; gz += step) {
      const x = centreX + gx;
      const z = centreZ + gz;
      const corners = [
        [x, z], [x + step, z], [x + step, z + step], [x, z + step],
      ].map(([px, pz]) => {
        const h = terrainHeight(px, pz);
        return { x: px, z: pz, h, y: Math.max(0, h) };
      });
      const midX = x + step / 2;
      const midZ = z + step / 2;
      const distance = Math.hypot(midX - state.x, midZ - state.z);
      cells.push({ corners, distance, midX, midZ });
    }
  }
  cells.sort((a, b) => b.distance - a.distance);
  for (const cell of cells) {
    const points = cell.corners.map((c) => project(c.x, c.y, c.z));
    if (points.some((p) => !p)) continue;
    const avgHeight = cell.corners.reduce((sum, c) => sum + c.h, 0) / 4;
    const slope = Math.max(...cell.corners.map((c) => c.h)) - Math.min(...cell.corners.map((c) => c.h));
    let colour = terrainColour(avgHeight, slope, cell.midX, cell.midZ, time);
    colour = mix(colour, FOG, clamp((cell.distance - 900) / 2600, 0, 0.72));
    polygon(ctx, points, css(colour));
  }
}

function drawRunway(ctx, project, time) {
  const r = WORLD.runway;
  const halfW = r.width / 2;
  const halfL = r.length / 2;
  const y = r.elevation + 0.7;
  polygon(ctx, [
    project(r.x - halfW - 16, y - 0.4, r.z - halfL - 30),
    project(r.x + halfW + 16, y - 0.4, r.z - halfL - 30),
    project(r.x + halfW + 16, y - 0.4, r.z + halfL + 30),
    project(r.x - halfW - 16, y - 0.4, r.z + halfL + 30),
  ], "#5d7a52");
  polygon(ctx, [
    project(r.x - halfW, y, r.z - halfL),
    project(r.x + halfW, y, r.z - halfL),
    project(r.x + halfW, y, r.z + halfL),
    project(r.x - halfW, y, r.z + halfL),
  ], "#333c46");

  // Threshold piano keys, centreline dashes and glowing edge lights.
  for (let i = -3; i <= 3; i += 1) {
    polygon(ctx, [
      project(r.x + i * 6 - 1.6, y + 0.25, r.z - halfL + 8),
      project(r.x + i * 6 + 1.6, y + 0.25, r.z - halfL + 8),
      project(r.x + i * 6 + 1.6, y + 0.25, r.z - halfL + 58),
      project(r.x + i * 6 - 1.6, y + 0.25, r.z - halfL + 58),
    ], "rgba(245,250,252,.92)");
  }
  for (let along = -halfL + 110; along < halfL - 60; along += 92) {
    polygon(ctx, [
      project(r.x - 1.5, y + 0.25, r.z + along),
      project(r.x + 1.5, y + 0.25, r.z + along),
      project(r.x + 1.5, y + 0.25, r.z + along + 44),
      project(r.x - 1.5, y + 0.25, r.z + along + 44),
    ], "rgba(255,209,102,.95)");
  }
  for (let along = -halfL; along <= halfL; along += 76) {
    for (const side of [-1, 1]) {
      const light = project(r.x + side * (halfW + 5), y + 2.2, r.z + along);
      if (!light) continue;
      const pulse = 0.72 + 0.28 * Math.sin(time * 3 + along * 0.02);
      ctx.beginPath();
      ctx.arc(light.x, light.y, clamp(light.scale * 1.5, 1.2, 5), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(141,240,210,${pulse})`;
      ctx.fill();
    }
  }
  // PAPI glidepath lights left of the threshold: two white, two red when
  // the Skimmer is on the three-degree slope to the touchdown zone.
  for (let i = 0; i < 4; i += 1) {
    const light = project(r.x - halfW - 26 - i * 9, y + 3, r.z - halfL + 240);
    if (!light) continue;
    ctx.beginPath();
    ctx.arc(light.x, light.y, clamp(light.scale * 2.6, 1.6, 8), 0, Math.PI * 2);
    ctx.fillStyle = i < 2 ? "#fff6e0" : "#ff5964";
    ctx.fill();
  }
  // Sequenced approach flashers running toward the threshold.
  for (let i = 0; i < 7; i += 1) {
    const flash = Math.floor(time * 2.2 + i) % 7 === 0;
    const light = project(r.x, y + 2.5, r.z - halfL - 70 - i * 62);
    if (!light) continue;
    ctx.beginPath();
    ctx.arc(light.x, light.y, clamp(light.scale * (flash ? 4.2 : 2), 1.2, 11), 0, Math.PI * 2);
    ctx.fillStyle = flash ? "#ffffff" : "rgba(255,240,200,.55)";
    ctx.fill();
  }
  // Hangar and tower beside the strip.
  drawBuilding(ctx, project, r.x + 105, r.z - 190, 74, 46, 24, [196, 96, 72]);
  drawBuilding(ctx, project, r.x + 118, r.z + 40, 26, 26, 58, [224, 232, 236]);
}

function drawBuilding(ctx, project, x, z, w, d, h, baseColour) {
  const ground = terrainHeight(x, z);
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => ({
    bottom: project(x + sx * w / 2, ground, z + sz * d / 2),
    top: project(x + sx * w / 2, ground + h, z + sz * d / 2),
  }));
  if (corners.some((c) => !c.bottom || !c.top)) return;
  for (let i = 0; i < 4; i += 1) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    const shade = [0.72, 0.92, 1.05, 0.82][i];
    polygon(ctx, [a.bottom, b.bottom, b.top, a.top],
      css(baseColour.map((v) => clamp(v * shade, 0, 255))));
  }
  polygon(ctx, corners.map((c) => c.top), css(mix(baseColour, [70, 52, 58], 0.55)));
}

function drawObjects(ctx, state, project, time) {
  const jobs = [];
  const queue = (x, z, draw) => {
    const distance = Math.hypot(x - state.x, z - state.z);
    if (distance < 2900) jobs.push({ distance, draw });
  };

  for (const tree of TREES) queue(tree.x, tree.z, () => {
    const base = project(tree.x, tree.y, tree.z);
    const top = project(tree.x, tree.y + 30 * tree.s, tree.z);
    if (!base || !top) return;
    const width = clamp(base.scale * 11 * tree.s, 1, 42);
    ctx.beginPath();
    ctx.moveTo(base.x - width / 2, base.y);
    ctx.lineTo(top.x, top.y);
    ctx.lineTo(base.x + width / 2, base.y);
    ctx.closePath();
    ctx.fillStyle = tree.s > 1.15 ? "#1f5c46" : "#2c7350";
    ctx.fill();
  });

  for (const house of HOUSES) queue(house.x, house.z, () => {
    const colour = mix([238, 222, 196], [205, 120, 88], house.warm);
    drawBuilding(ctx, project, house.x, house.z, house.w, house.d, house.h, colour);
    const window = project(house.x, house.y + house.h * 0.55, house.z);
    if (window) {
      ctx.fillStyle = "rgba(255,214,120,.9)";
      const s = clamp(window.scale * 3, 1, 7);
      ctx.fillRect(window.x - s / 2, window.y - s / 2, s, s);
    }
  });

  for (const turbine of TURBINES) queue(turbine.x, turbine.z, () => {
    const base = project(turbine.x, turbine.y, turbine.z);
    const hub = project(turbine.x, turbine.y + 92, turbine.z);
    if (!base || !hub) return;
    ctx.strokeStyle = "rgba(240,248,250,.95)";
    ctx.lineWidth = clamp(base.scale * 2.4, 1, 6);
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(hub.x, hub.y); ctx.stroke();
    const blade = clamp(hub.scale * 42, 3, 90);
    ctx.lineWidth = clamp(hub.scale * 2, 1, 5);
    for (let i = 0; i < 3; i += 1) {
      const angle = time * 1.5 + i * Math.PI * 2 / 3;
      ctx.beginPath();
      ctx.moveTo(hub.x, hub.y);
      ctx.lineTo(hub.x + Math.cos(angle) * blade, hub.y + Math.sin(angle) * blade);
      ctx.stroke();
    }
  });

  for (const boat of BOATS) queue(boat.x, boat.z, () => {
    const bob = Math.sin(time * 1.3 + boat.x * 0.01) * 1.6;
    const hull = project(boat.x, 3 + bob, boat.z);
    const mast = project(boat.x, 34 + bob, boat.z);
    if (!hull || !mast) return;
    const w = clamp(hull.scale * 22, 2, 54);
    ctx.beginPath();
    ctx.moveTo(hull.x - w, hull.y);
    ctx.lineTo(hull.x + w, hull.y);
    ctx.lineTo(hull.x + w * 0.55, hull.y + w * 0.24);
    ctx.lineTo(hull.x - w * 0.55, hull.y + w * 0.24);
    ctx.closePath(); ctx.fillStyle = "#8a4b3a"; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(mast.x, mast.y);
    ctx.lineTo(hull.x + w * 0.72, hull.y - 2);
    ctx.lineTo(hull.x, hull.y - 2);
    ctx.closePath(); ctx.fillStyle = "rgba(255,248,230,.95)"; ctx.fill();
  });

  queue(WORLD.lighthouse.x, WORLD.lighthouse.z, () => drawLighthouse(ctx, project, time));

  jobs.sort((a, b) => b.distance - a.distance);
  for (const job of jobs) job.draw();
}

function drawLighthouse(ctx, project, time) {
  const spot = WORLD.lighthouse;
  const ground = 42;
  const bands = 5;
  for (let i = 0; i < bands; i += 1) {
    const y0 = ground + (spot.height * i) / bands;
    const y1 = ground + (spot.height * (i + 1)) / bands;
    const w0 = lerp(17, 10, i / bands);
    const w1 = lerp(17, 10, (i + 1) / bands);
    polygon(ctx, [
      project(spot.x - w0, y0, spot.z), project(spot.x + w0, y0, spot.z),
      project(spot.x + w1, y1, spot.z), project(spot.x - w1, y1, spot.z),
    ], i % 2 ? "#f2ede2" : "#c64b42");
  }
  const lamp = project(spot.x, ground + spot.height + 8, spot.z);
  if (!lamp) return;
  const beamAngle = time * 0.55;
  const beamEnd = project(
    spot.x + Math.sin(beamAngle) * 620, ground + spot.height - 26,
    spot.z + Math.cos(beamAngle) * 620);
  if (beamEnd) {
    ctx.beginPath();
    ctx.moveTo(lamp.x, lamp.y);
    ctx.lineTo(beamEnd.x, beamEnd.y - 26);
    ctx.lineTo(beamEnd.x, beamEnd.y + 26);
    ctx.closePath();
    ctx.fillStyle = "rgba(255,236,160,.16)";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(lamp.x, lamp.y, clamp(lamp.scale * 8, 3, 16), 0, Math.PI * 2);
  ctx.fillStyle = "#ffe89a";
  ctx.fill();
}

function drawClouds(ctx, state, project) {
  const sorted = [...CLOUDS].sort((a, b) =>
    Math.hypot(b.x - state.x, b.z - state.z) - Math.hypot(a.x - state.x, a.z - state.z));
  for (const cloud of sorted) {
    const p = project(cloud.x, cloud.y, cloud.z);
    if (!p || p.z > 5200) continue;
    const w = clamp(p.scale * cloud.s, 18, 430);
    ctx.fillStyle = "rgba(255,244,230,.52)";
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.ellipse(p.x + (i - 2) * w * 0.24, p.y + Math.sin(i * 2.1) * w * 0.05,
        w * (0.3 - Math.abs(i - 2) * 0.045), w * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRings(ctx, state, project, time) {
  RINGS.forEach((ring, index) => {
    if (index < state.ringIndex) return;
    const active = index === state.ringIndex;
    const previous = index === 0 ? { x: state.x, z: state.z - 400 } : RINGS[index - 1];
    let nx = ring.x - previous.x;
    let nz = ring.z - previous.z;
    const length = Math.hypot(nx, nz) || 1;
    nx /= length; nz /= length;
    const sideX = nz;
    const sideZ = -nx;
    const points = [];
    for (let i = 0; i <= 40; i += 1) {
      const angle = (i / 40) * Math.PI * 2;
      const px = ring.x + sideX * Math.cos(angle) * ring.radius;
      const py = ring.y + Math.sin(angle) * ring.radius;
      const pz = ring.z + sideZ * Math.cos(angle) * ring.radius;
      points.push(project(px, py, pz));
    }
    if (points.some((p) => !p)) return;
    if (active) {
      polygon(ctx, points.slice(0, 40), "rgba(141,240,210,.10)");
    }
    ctx.beginPath();
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = active ? "rgba(255,209,102,.28)" : "rgba(190,230,240,.16)";
    ctx.lineWidth = clamp(points[0].scale * 7, 2, 18);
    ctx.stroke();
    ctx.beginPath();
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = active ? "#ffd166" : "rgba(205,238,248,.55)";
    ctx.lineWidth = clamp(points[0].scale * 3.2, 1.4, 8);
    ctx.stroke();

    // Orbiting chevrons make the target ring impossible to misread.
    if (active) {
      for (let i = 0; i < 4; i += 1) {
        const angle = time * 1.4 + i * Math.PI / 2;
        const px = ring.x + sideX * Math.cos(angle) * ring.radius;
        const py = ring.y + Math.sin(angle) * ring.radius;
        const pz = ring.z + sideZ * Math.cos(angle) * ring.radius;
        const p = project(px, py, pz);
        if (!p) continue;
        const s = clamp(p.scale * 9, 3, 18);
        ctx.beginPath();
        ctx.arc(p.x, p.y, s * 0.42, 0, Math.PI * 2);
        ctx.fillStyle = "#8df0d2";
        ctx.fill();
      }
      const centre = project(ring.x, ring.y + ring.radius + 26, ring.z);
      if (centre) {
        const metres = Math.round(Math.hypot(ring.x - state.x, ring.y - state.y, ring.z - state.z));
        ctx.font = `800 ${clamp(centre.scale * 15, 12, 24)}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(4,30,44,.72)";
        const label = `${ring.label} · ${metres} m`;
        const w = ctx.measureText(label).width + 22;
        ctx.beginPath();
        ctx.roundRect(centre.x - w / 2, centre.y - 17, w, 30, 15);
        ctx.fill();
        ctx.fillStyle = "#fff7d6";
        ctx.fillText(label, centre.x, centre.y + 4);
      }
    }
  });
}

function drawShadow(ctx, state, project) {
  const ground = Math.max(0, terrainHeight(state.x, state.z));
  const p = project(state.x, ground + 1, state.z);
  if (!p) return;
  const heightAbove = clamp(state.y - ground, 0, 500);
  const w = clamp(p.scale * 34 * (1 - heightAbove / 900), 4, 130);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, w, w * 0.24, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(10,35,35,${clamp(0.34 - heightAbove / 1600, 0.05, 0.34)})`;
  ctx.fill();
}

function drawAircraft(ctx, width, height, state, time) {
  const cx = width / 2;
  const cy = height * 0.66 + state.pitch * height * 0.1;
  const s = Math.min(width, height) / 620;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.roll * 0.42);
  ctx.scale(s, s);

  // Wake ribbons curling off the wingtips at speed.
  ctx.strokeStyle = "rgba(255,255,255,.34)";
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 238, 34);
    ctx.bezierCurveTo(side * 285, 74, side * 250, 118 + Math.sin(time * 5 + side) * 8, side * 300, 168);
    ctx.stroke();
  }

  // Swept main wing, cream over teal with dawn-orange tips.
  const wing = ctx.createLinearGradient(-260, 0, 260, 0);
  wing.addColorStop(0, "#e76f51");
  wing.addColorStop(0.18, "#f4ead8");
  wing.addColorStop(0.5, "#2a9d8f");
  wing.addColorStop(0.82, "#f4ead8");
  wing.addColorStop(1, "#e76f51");
  ctx.beginPath();
  ctx.moveTo(-258, 42); ctx.lineTo(-74, -12); ctx.lineTo(74, -12); ctx.lineTo(258, 42);
  ctx.lineTo(228, 66); ctx.lineTo(58, 34); ctx.lineTo(-58, 34); ctx.lineTo(-228, 66);
  ctx.closePath();
  ctx.fillStyle = wing;
  ctx.fill();
  ctx.strokeStyle = "rgba(8,45,58,.55)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Aileron lines and navigation lights.
  ctx.strokeStyle = "rgba(8,45,58,.35)";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 96, 8); ctx.lineTo(side * 222, 48);
    ctx.moveTo(side * 96, 24); ctx.lineTo(side * 210, 58);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(side * 252, 46, 6, 0, Math.PI * 2);
    ctx.fillStyle = side < 0 ? "#ff5964" : "#51ff9e";
    ctx.fill();
  }

  // Fuselage seen from behind-above: tail near us, nose reaching away.
  const body = ctx.createLinearGradient(0, -150, 0, 120);
  body.addColorStop(0, "#f7f0dc");
  body.addColorStop(0.45, "#35b5a5");
  body.addColorStop(1, "#17616d");
  ctx.beginPath();
  ctx.moveTo(0, -158);
  ctx.bezierCurveTo(30, -118, 38, -48, 34, 28);
  ctx.bezierCurveTo(31, 82, 18, 116, 0, 128);
  ctx.bezierCurveTo(-18, 116, -31, 82, -34, 28);
  ctx.bezierCurveTo(-38, -48, -30, -118, 0, -158);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "rgba(8,45,58,.6)";
  ctx.stroke();

  // Bubble canopy with a lit instrument glow inside.
  const canopy = ctx.createRadialGradient(-8, -78, 4, 0, -62, 58);
  canopy.addColorStop(0, "rgba(220,250,255,.96)");
  canopy.addColorStop(0.45, "rgba(84,178,214,.88)");
  canopy.addColorStop(1, "rgba(16,70,104,.96)");
  ctx.beginPath();
  ctx.ellipse(0, -58, 25, 52, 0, 0, Math.PI * 2);
  ctx.fillStyle = canopy;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-8, -82, 8, 24, -0.25, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,.55)";
  ctx.fill();
  ctx.fillStyle = "rgba(141,240,210,.9)";
  ctx.fillRect(-13, -34, 26, 5);

  // Racing stripe, tailplane, twin fins and spinning prop blur at the nose.
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(-5, -150, 10, 258);
  ctx.beginPath();
  ctx.moveTo(-104, 104); ctx.lineTo(-24, 78); ctx.lineTo(24, 78); ctx.lineTo(104, 104);
  ctx.lineTo(88, 124); ctx.lineTo(20, 106); ctx.lineTo(-20, 106); ctx.lineTo(-88, 124);
  ctx.closePath();
  ctx.fillStyle = "#f4ead8";
  ctx.fill();
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 24, 62);
    ctx.lineTo(side * 58, 18);
    ctx.lineTo(side * 66, 92);
    ctx.lineTo(side * 30, 112);
    ctx.closePath();
    ctx.fillStyle = "#e76f51";
    ctx.fill();
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(0, -158);
  ctx.rotate(state.prop);
  ctx.strokeStyle = "rgba(240,248,250,.5)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 58, 9, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, -158, 9, 0, Math.PI * 2);
  ctx.fillStyle = "#173f52";
  ctx.fill();

  if (state.gearDown) {
    ctx.strokeStyle = "#20313c";
    ctx.lineWidth = 6;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 52, 42); ctx.lineTo(side * 66, 88); ctx.stroke();
      ctx.beginPath(); ctx.arc(side * 68, 96, 13, 0, Math.PI * 2);
      ctx.fillStyle = "#16242e"; ctx.fill();
      ctx.beginPath(); ctx.arc(side * 68, 96, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#d7e5ea"; ctx.fill();
    }
  }
  if (state.flaps > 0) {
    ctx.fillStyle = "rgba(255,209,102,.85)";
    for (const side of [-1, 1]) ctx.fillRect(side > 0 ? 70 : -150, 34 + state.flaps * 5, 80, 8);
  }
  ctx.restore();
}

function drawCockpit(ctx, width, height, state) {
  const horizonY = height * 0.72;
  // Nose and cowling reaching into the view.
  const nose = ctx.createLinearGradient(0, horizonY - 70, 0, height);
  nose.addColorStop(0, "#f7f0dc");
  nose.addColorStop(0.4, "#35b5a5");
  nose.addColorStop(1, "#14525e");
  ctx.beginPath();
  ctx.moveTo(width * 0.43, height);
  ctx.bezierCurveTo(width * 0.46, horizonY + 30, width * 0.485, horizonY - 44, width * 0.5, horizonY - 58);
  ctx.bezierCurveTo(width * 0.515, horizonY - 44, width * 0.54, horizonY + 30, width * 0.57, height);
  ctx.closePath();
  ctx.fillStyle = nose;
  ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(width * 0.494, horizonY - 52, width * 0.012, height * 0.3);

  // Glareshield and panel, instruments lit amber and mint.
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, horizonY + 54);
  ctx.bezierCurveTo(width * 0.24, horizonY - 6, width * 0.76, horizonY - 6, width, horizonY + 54);
  ctx.lineTo(width, height);
  ctx.closePath();
  const panel = ctx.createLinearGradient(0, horizonY, 0, height);
  panel.addColorStop(0, "#24404e");
  panel.addColorStop(1, "#0b1d29");
  ctx.fillStyle = panel;
  ctx.fill();
  ctx.strokeStyle = "rgba(141,240,210,.35)";
  ctx.lineWidth = 2;
  ctx.stroke();

  const dial = (x, y, r, label, fraction, colour) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = "#071521"; ctx.fill();
    ctx.strokeStyle = "rgba(220,245,255,.75)"; ctx.lineWidth = 2; ctx.stroke();
    for (let i = 0; i <= 10; i += 1) {
      const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 10;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
      ctx.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92);
      ctx.strokeStyle = "rgba(220,245,255,.6)"; ctx.lineWidth = 1.5; ctx.stroke();
    }
    const needle = Math.PI * 0.75 + clamp(fraction, 0, 1) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(needle) * r * 0.72, y + Math.sin(needle) * r * 0.72);
    ctx.strokeStyle = colour; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "#cfefff";
    ctx.font = `700 ${Math.max(10, r * 0.3)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(label, x, y + r * 0.58);
  };

  const dialY = height * 0.88;
  const r = Math.min(width, height) * 0.055;
  dial(width * 0.2, dialY, r, "KNOTS", state.speed * 1.944 / 230, "#8df0d2");
  dial(width * 0.32, dialY, r, "ALT FT", state.y * 3.281 / 4000, "#ffd166");

  // Artificial horizon in the middle.
  const hx = width * 0.5;
  const hy = dialY;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, r * 1.08, 0, Math.PI * 2); ctx.clip();
  ctx.translate(hx, hy);
  ctx.rotate(-state.roll);
  ctx.fillStyle = "#4d9ec4";
  ctx.fillRect(-r * 1.3, -r * 1.3 + state.pitch * r * 1.4, r * 2.6, r * 1.3);
  ctx.fillStyle = "#8a5a3b";
  ctx.fillRect(-r * 1.3, state.pitch * r * 1.4, r * 2.6, r * 1.3);
  ctx.fillStyle = "#fff";
  ctx.fillRect(-r * 1.3, state.pitch * r * 1.4 - 1, r * 2.6, 2);
  ctx.restore();
  ctx.beginPath(); ctx.arc(hx, hy, r * 1.08, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(220,245,255,.8)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(hx - r * 0.62, hy); ctx.lineTo(hx - r * 0.18, hy);
  ctx.moveTo(hx + r * 0.18, hy); ctx.lineTo(hx + r * 0.62, hy);
  ctx.stroke();

  dial(width * 0.68, dialY, r, "FUEL", state.fuel / 100, state.fuel < 20 ? "#ff5964" : "#8df0d2");
  dial(width * 0.8, dialY, r, "THR", state.throttle, "#ffd166");

  // Yoke that moves with the pilot's roll and pitch.
  ctx.save();
  ctx.translate(width * 0.5, height * 0.985);
  ctx.rotate(state.roll * 0.55);
  ctx.strokeStyle = "#0a141c";
  ctx.lineWidth = Math.max(8, height * 0.014);
  ctx.beginPath();
  ctx.moveTo(-width * 0.075, 0);
  ctx.quadraticCurveTo(0, -height * 0.055 - state.pitch * 30, width * 0.075, 0);
  ctx.stroke();
  ctx.restore();

  // Canopy frame pillars.
  ctx.fillStyle = "rgba(10,32,44,.88)";
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(width * 0.055, 0); ctx.lineTo(width * 0.16, horizonY + 40); ctx.lineTo(0, horizonY + 70);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(width, 0); ctx.lineTo(width * 0.945, 0); ctx.lineTo(width * 0.84, horizonY + 40); ctx.lineTo(width, horizonY + 70);
  ctx.closePath(); ctx.fill();
}

export function drawScene(ctx, width, height, state, time) {
  const camera = makeCamera(state);
  camera.shake = state.shake;
  const project = projector(camera, width, height);
  drawSky(ctx, width, height, state, project, time);
  drawClouds(ctx, state, project);
  drawTerrain(ctx, state, project, time);
  drawRunway(ctx, project, time);
  drawObjects(ctx, state, project, time);
  drawShadow(ctx, state, project);
  drawRings(ctx, state, project, time);

  // Speed streaks at the edges when the Skimmer is really moving.
  if (state.speed > 72) {
    ctx.strokeStyle = `rgba(255,255,255,${clamp((state.speed - 72) / 160, 0, 0.34)})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 22; i += 1) {
      const angle = (i / 22) * Math.PI * 2 + time * 0.4;
      const inner = Math.min(width, height) * 0.42;
      const outer = inner + 42 + (i % 5) * 13;
      ctx.beginPath();
      ctx.moveTo(width / 2 + Math.cos(angle) * inner, height / 2 + Math.sin(angle) * inner * 0.72);
      ctx.lineTo(width / 2 + Math.cos(angle) * outer, height / 2 + Math.sin(angle) * outer * 0.72);
      ctx.stroke();
    }
  }

  if (camera.cockpit) drawCockpit(ctx, width, height, state);
  else drawAircraft(ctx, width, height, state, time);

  if (state.ringFlash > 0) {
    ctx.fillStyle = `rgba(141,240,210,${state.ringFlash * 0.16})`;
    ctx.fillRect(0, 0, width, height);
  }
  const vignette = ctx.createRadialGradient(width / 2, height / 2, height * 0.42, width / 2, height / 2, height * 0.95);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(3,18,28,.34)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
}
