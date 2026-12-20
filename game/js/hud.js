// Flight instruments: heading tape, speed and altitude tapes, mission
// card, fuel and hull gauges, radar and warnings. Readable at a glance,
// because a screenshot should prove this is a flight game in one look.

import { headingDegrees, targetRing } from "./flight.js";
import { MISSIONS, RINGS, WORLD, terrainHeight } from "./world.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function panel(ctx, x, y, w, h, radius = 14) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = "rgba(4,26,42,.66)";
  ctx.fill();
  ctx.strokeStyle = "rgba(141,240,210,.42)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function text(ctx, value, x, y, size, colour = "#f4fbff", weight = 800, align = "left") {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = colour;
  ctx.fillText(value, x, y);
}

function drawHeadingTape(ctx, width, state) {
  const w = Math.min(520, width * 0.46);
  const x = width / 2 - w / 2;
  panel(ctx, x, 16, w, 54, 16);
  const heading = headingDegrees(state);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 8, 20, w - 16, 46, 12);
  ctx.clip();
  const pxPerDegree = w / 90;
  for (let offset = -50; offset <= 50; offset += 5) {
    const value = Math.round(((heading + offset) % 360 + 360) % 360);
    const px = width / 2 + offset * pxPerDegree;
    const major = value % 30 === 0;
    ctx.strokeStyle = major ? "#8df0d2" : "rgba(207,239,255,.55)";
    ctx.lineWidth = major ? 2.4 : 1.3;
    ctx.beginPath();
    ctx.moveTo(px, 58);
    ctx.lineTo(px, major ? 42 : 50);
    ctx.stroke();
    if (major) {
      const label = { 0: "N", 90: "E", 180: "S", 270: "W" }[value] || String(value / 10).padStart(2, "0");
      text(ctx, label, px, 38, 15, value % 90 === 0 ? "#ffd166" : "#d9f3ff", 900, "center");
    }
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(width / 2 - 9, 16);
  ctx.lineTo(width / 2 + 9, 16);
  ctx.lineTo(width / 2, 29);
  ctx.closePath();
  ctx.fillStyle = "#ffd166";
  ctx.fill();
  text(ctx, `${String(Math.round(heading)).padStart(3, "0")}°`, width / 2, 88, 15, "#fff7d6", 900, "center");
}

function drawTape(ctx, x, y, h, value, step, format, label, accent) {
  panel(ctx, x, y, 92, h, 16);
  text(ctx, label, x + 46, y + 24, 12, "#8df0d2", 900, "center");
  const centreY = y + h / 2 + 8;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 30, 80, h - 40, 10);
  ctx.clip();
  const pxPerUnit = (h - 70) / (step * 4);
  const first = Math.floor((value - step * 2.4) / step) * step;
  for (let tick = first; tick <= value + step * 2.4; tick += step) {
    const py = centreY - (tick - value) * pxPerUnit;
    ctx.strokeStyle = "rgba(207,239,255,.6)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + 58, py);
    ctx.lineTo(x + 82, py);
    ctx.stroke();
    text(ctx, format(tick), x + 52, py + 5, 14, "#d9f3ff", 750, "right");
  }
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(x + 8, centreY - 19, 76, 38, 10);
  ctx.fillStyle = accent;
  ctx.fill();
  text(ctx, format(value), x + 46, centreY + 7, 20, "#062033", 950, "center");
}

function drawMissionCard(ctx, width, state) {
  const w = Math.min(350, width * 0.34);
  const x = width - w - 18;
  panel(ctx, x, 86, w, 128, 18);
  const ring = targetRing(state);
  text(ctx, "SORTIE 7 · DAWN RUN", x + 18, 114, 12, "#8df0d2", 900);
  text(ctx, ring ? `Ring ${state.ringIndex + 1}/${RINGS.length} — ${ring.label}` : "Final: land on runway 36",
    x + 18, 142, 19, "#ffffff", 900);
  const mission = state.ringIndex < 3 ? MISSIONS[0]
    : state.ringIndex < 5 ? MISSIONS[1]
      : ring ? MISSIONS[2] : MISSIONS[3];
  text(ctx, mission, x + 18, 166, 13.5, "#cfefff", 650);
  const minutes = Math.floor(state.elapsed / 60);
  const seconds = Math.floor(state.elapsed % 60);
  text(ctx, `SCORE ${state.score.toLocaleString()}`, x + 18, 196, 17, "#ffd166", 950);
  text(ctx, `COMBO ×${state.combo.toFixed(1)}   ${minutes}:${String(seconds).padStart(2, "0")}`,
    x + w - 18, 196, 14, "#d9f3ff", 850, "right");
}

function gauge(ctx, x, y, w, label, fraction, colour) {
  text(ctx, label, x, y + 4, 12, "#cfefff", 900);
  ctx.beginPath();
  ctx.roundRect(x + 58, y - 9, w, 15, 8);
  ctx.fillStyle = "rgba(255,255,255,.14)";
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x + 58, y - 9, Math.max(8, w * clamp(fraction, 0, 1)), 15, 8);
  ctx.fillStyle = colour;
  ctx.fill();
}

function drawShipCard(ctx, height, state) {
  const y = height - 132;
  panel(ctx, 18, y, 292, 114, 18);
  text(ctx, "AURORA SKIMMER", 36, y + 28, 13, "#8df0d2", 900);
  gauge(ctx, 36, y + 52, 196, "THR", state.throttle, "#ffd166");
  gauge(ctx, 36, y + 78, 196, "FUEL", state.fuel / 100, state.fuel < 20 ? "#ff5964" : "#51d6a4");
  gauge(ctx, 36, y + 104, 196, "HULL", 1 - state.damage / 100, state.damage > 55 ? "#ff5964" : "#7dd7fc");
}

function drawRadar(ctx, width, height, state) {
  const r = 74;
  const x = width - r - 24;
  const y = height - r - 24;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(4,32,38,.68)";
  ctx.fill();
  ctx.strokeStyle = "rgba(141,240,210,.55)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  for (const ringR of [r * 0.38, r * 0.7]) {
    ctx.beginPath();
    ctx.arc(x, y, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(141,240,210,.2)";
    ctx.stroke();
  }
  const plot = (wx, wz, colour, size) => {
    const dx = (wx - state.x) / 3600;
    const dz = (wz - state.z) / 3600;
    const cos = Math.cos(-state.heading);
    const sin = Math.sin(-state.heading);
    const rx = dx * cos - dz * sin;
    const rz = dx * sin + dz * cos;
    const px = x + clamp(rx, -0.92, 0.92) * r;
    const py = y - clamp(rz, -0.92, 0.92) * r;
    ctx.beginPath();
    ctx.arc(px, py, size, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
  };
  plot(WORLD.runway.x, WORLD.runway.z, "#ffffff", 4);
  plot(WORLD.lighthouse.x, WORLD.lighthouse.z, "#ffd166", 3.5);
  const ring = targetRing(state);
  if (ring) plot(ring.x, ring.z, "#8df0d2", 6);
  ctx.beginPath();
  ctx.moveTo(x, y - 11);
  ctx.lineTo(x - 7, y + 9);
  ctx.lineTo(x + 7, y + 9);
  ctx.closePath();
  ctx.fillStyle = "#ffd166";
  ctx.fill();
  text(ctx, "N", x, y - r + 16, 12, "#8df0d2", 900, "center");
}

function drawFlightPathMarker(ctx, width, height, state) {
  const x = width / 2;
  const y = height * 0.46 - state.pitch * 90;
  ctx.strokeStyle = "rgba(141,240,210,.95)";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, Math.PI * 2);
  ctx.moveTo(x - 34, y); ctx.lineTo(x - 15, y);
  ctx.moveTo(x + 15, y); ctx.lineTo(x + 34, y);
  ctx.moveTo(x, y - 13); ctx.lineTo(x, y - 25);
  ctx.stroke();
  const ring = targetRing(state);
  if (ring) {
    const desired = Math.atan2(ring.x - state.x, ring.z - state.z);
    let turn = desired - state.heading;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    const arrowX = x + clamp(turn * 190, -170, 170);
    ctx.beginPath();
    ctx.moveTo(arrowX, y - 58);
    ctx.lineTo(arrowX - 9, y - 42);
    ctx.lineTo(arrowX + 9, y - 42);
    ctx.closePath();
    ctx.fillStyle = "#ffd166";
    ctx.fill();
  }
}

export function drawHud(ctx, width, height, state) {
  drawHeadingTape(ctx, width, state);
  const knots = state.speed * 1.944;
  const feet = state.y * 3.281;
  drawTape(ctx, 18, 96, Math.min(330, height * 0.46), knots, 20,
    (v) => String(Math.max(0, Math.round(v))), "SPEED KT", "#8df0d2");
  drawTape(ctx, width - 110, 228, Math.min(300, height * 0.42), feet, 200,
    (v) => String(Math.max(0, Math.round(v))), "ALT FT", "#ffd166");
  drawMissionCard(ctx, width, state);
  drawShipCard(ctx, height, state);
  drawRadar(ctx, width, height, state);
  drawFlightPathMarker(ctx, width, height, state);

  const aboveGround = Math.max(0, Math.round((state.y - Math.max(0, terrainHeight(state.x, state.z))) * 3.281));
  const vertical = Math.round(state.verticalSpeed * 196.85);
  panel(ctx, width / 2 - 196, height - 58, 392, 42, 21);
  text(ctx,
    `AGL ${aboveGround} FT · V/S ${vertical > 0 ? "+" : ""}${vertical} FPM · ${state.gearDown ? "GEAR DOWN" : "GEAR UP"} · FLAPS ${state.flaps}`,
    width / 2, height - 31, 14.5, "#eafff7", 850, "center");

  if (state.warning && state.mode === "flying") {
    const blink = Math.floor(state.elapsed * 3) % 2 === 0;
    panel(ctx, width / 2 - 210, 104, 420, 44, 22);
    text(ctx, state.warning, width / 2, 132, 19, blink ? "#ff8a8a" : "#ffd166", 950, "center");
  }
  if (state.paused) {
    ctx.fillStyle = "rgba(3,18,28,.45)";
    ctx.fillRect(0, 0, width, height);
    text(ctx, "PAUSED", width / 2, height / 2, 54, "#ffffff", 950, "center");
    text(ctx, "Press P to keep flying", width / 2, height / 2 + 38, 18, "#cfefff", 700, "center");
  }
  if (state.mode === "complete" || state.mode === "landed" || state.mode === "crashed") {
    panel(ctx, width / 2 - 300, height * 0.3, 600, 190, 26);
    text(ctx, state.mode === "complete" ? "SORTIE COMPLETE" : state.mode === "landed" ? "DOWN SAFE" : "SORTIE ENDED",
      width / 2, height * 0.3 + 54, 38, state.mode === "crashed" ? "#ff8a8a" : "#8df0d2", 950, "center");
    text(ctx, state.landingGrade, width / 2, height * 0.3 + 92, 18, "#ffffff", 750, "center");
    text(ctx, `Score ${state.score.toLocaleString()} · Rings ${state.ringsFlown}/${RINGS.length} · Best combo ×${state.bestCombo.toFixed(1)}`,
      width / 2, height * 0.3 + 126, 18, "#ffd166", 900, "center");
    text(ctx, "Press R to fly the dawn run again", width / 2, height * 0.3 + 158, 16, "#cfefff", 700, "center");
  }
}
