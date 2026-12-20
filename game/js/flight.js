// Flight model and sortie rules for the Aurora Skimmer.
// Arcade-honest: energy matters, stalls bite, fuel and damage end sorties.

import { RINGS, WORLD, isOnRunway, runwayLocal, terrainHeight } from "./world.js";

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

export function createSortie() {
  return {
    mode: "autopilot", // autopilot -> flying -> landed | crashed | complete
    camera: "chase",
    x: -90, y: 196, z: -430,
    heading: 0.12, pitch: 0.015, roll: 0,
    speed: 58, throttle: 0.62, verticalSpeed: 0,
    fuel: 100, damage: 0, score: 0, combo: 1,
    ringIndex: 0, ringsFlown: 0, elapsed: 0,
    gearDown: false, flaps: 0, brake: false,
    message: "Autopilot has the opening approach",
    messageUntil: 6, warning: "", shake: 0, prop: 0,
    landingGrade: "", paused: false, muted: false,
    previousRingSide: null, bestCombo: 1,
  };
}

export function resetSortie(state) {
  Object.assign(state, createSortie(), { mode: "flying", message: "Controls are yours — first ring ahead", messageUntil: 5 });
  return state;
}

export function headingDegrees(state) {
  return ((state.heading * 180 / Math.PI) % 360 + 360) % 360;
}

export function targetRing(state) {
  return RINGS[state.ringIndex] || null;
}

function say(state, message, seconds = 3.5) {
  state.message = message;
  state.messageUntil = state.elapsed + seconds;
}

function autopilotControls(state) {
  const ring = targetRing(state) || { x: WORLD.runway.x, y: 120, z: WORLD.runway.z };
  const desired = Math.atan2(ring.x - state.x, ring.z - state.z);
  const turn = clamp(wrapAngle(desired - state.heading) * 1.4, -0.62, 0.62);
  const climb = clamp((ring.y - state.y) / 260, -0.16, 0.18);
  return { roll: turn, pitch: climb, throttleDelta: (0.66 - state.throttle) * 0.8, brake: false };
}

export function stepFlight(state, input, dt) {
  if (state.paused || state.mode === "landed" || state.mode === "crashed" || state.mode === "complete") return;
  state.elapsed += dt;
  const controls = state.mode === "autopilot" ? autopilotControls(state) : input;

  state.throttle = clamp(state.throttle + controls.throttleDelta * dt * 0.55, 0, 1);
  if (state.fuel <= 0) state.throttle = Math.max(0, state.throttle - dt * 0.4);
  state.brake = Boolean(controls.brake);

  const authority = clamp(state.speed / 46, 0.25, 1.15);
  const targetRoll = clamp(controls.roll, -1, 1) * 1.05;
  state.roll += (targetRoll - state.roll) * Math.min(1, dt * 3.4);
  const targetPitch = clamp(controls.pitch, -1, 1) * 0.52;
  state.pitch += (targetPitch - state.pitch) * Math.min(1, dt * 2.5 * authority);

  const stallSpeed = 27 - state.flaps * 4;
  const stalled = state.speed < stallSpeed && state.y > terrainHeight(state.x, state.z) + 12;
  if (stalled) {
    state.pitch -= dt * 0.55;
    state.roll += Math.sin(state.elapsed * 7) * dt * 0.35;
    state.warning = "STALL — nose down, add power";
  } else if (state.fuel < 18) {
    state.warning = "LOW FUEL — plan the landing";
  } else if (state.y - terrainHeight(state.x, state.z) < 42 && state.verticalSpeed < -7) {
    state.warning = "TERRAIN — pull up";
  } else {
    state.warning = "";
  }

  // Energy: thrust fights drag, gravity trades height for speed.
  const thrust = state.throttle * 15.5;
  const drag = 0.0038 * state.speed * state.speed
    + Math.abs(state.roll) * 2.1
    + state.flaps * 1.15
    + (state.gearDown ? 1.5 : 0)
    + (state.brake ? 7.5 : 0);
  const gravityAlongPath = -Math.sin(state.pitch) * 9.81;
  state.speed = clamp(state.speed + (thrust - drag + gravityAlongPath) * dt, 8, 118);

  const turnRate = Math.tan(clamp(state.roll, -1.15, 1.15)) * 9.81 / Math.max(24, state.speed);
  state.heading = wrapAngle(state.heading + turnRate * dt * authority);

  const liftSink = stalled ? -13 : 0;
  state.verticalSpeed = Math.sin(state.pitch) * state.speed + liftSink;
  const horizontal = Math.cos(state.pitch) * state.speed;
  state.x += Math.sin(state.heading) * horizontal * dt;
  state.z += Math.cos(state.heading) * horizontal * dt;
  state.y += state.verticalSpeed * dt;
  state.prop += dt * (8 + state.throttle * 42);
  state.shake = Math.max(0, state.shake - dt * 2.4);

  // Soft world edge: a sea breeze nudges the Skimmer back toward the island.
  const fromCentre = Math.hypot(state.x, state.z);
  if (fromCentre > 3300) {
    const home = Math.atan2(-state.x, -state.z);
    state.heading = wrapAngle(state.heading + clamp(wrapAngle(home - state.heading), -1, 1) * dt * 0.35);
    if (state.mode === "flying") state.warning = "OPEN SEA — turning for the coast";
  }

  // Tuned from a headless autopilot run: a full ring circuit plus landing
  // should leave a nervous reserve, not an empty tank at the last ring.
  state.fuel = Math.max(0, state.fuel - dt * (0.09 + state.throttle * 0.42));
  checkRing(state);
  checkGround(state, dt);
}

function checkRing(state) {
  const ring = targetRing(state);
  if (!ring) return;
  const dx = state.x - ring.x;
  const dy = state.y - ring.y;
  const dz = state.z - ring.z;
  const distance = Math.hypot(dx, dy, dz);
  const side = Math.sign(dz) || 1;
  const crossed = state.previousRingSide !== null && side !== state.previousRingSide && Math.abs(dz) < 90;
  state.previousRingSide = side;

  if (distance < ring.radius * 0.82 || (crossed && Math.hypot(dx, dy) < ring.radius)) {
    const centred = 1 - Math.min(1, Math.hypot(dx, dy) / ring.radius);
    const points = Math.round((300 + centred * 450) * state.combo);
    state.score += points;
    state.ringsFlown += 1;
    state.combo = Math.min(5, state.combo + 0.5);
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    state.ringIndex += 1;
    state.previousRingSide = null;
    const next = targetRing(state);
    say(state, next
      ? `${ring.label} clean! +${points} · next: ${next.label}`
      : `${ring.label} clean! +${points} · bring her home to runway 36`, 4);
    state.ringFlash = 1;
  } else if (crossed && Math.hypot(dx, dy) < ring.radius * 1.45) {
    state.damage = Math.min(100, state.damage + 14);
    state.combo = 1;
    state.shake = 1;
    say(state, "Clipped the ring frame — hull damage, combo lost", 3.5);
  }
}

function checkGround(state, dt) {
  const ground = Math.max(0, terrainHeight(state.x, state.z));
  const runway = isOnRunway(state.x, state.z);
  const floor = runway ? WORLD.runway.elevation : ground;
  if (state.y > floor + 2.2) return;

  const gentle = state.verticalSpeed > -6.5 && Math.abs(state.roll) < 0.34 && Math.abs(state.pitch) < 0.3;
  if (runway && gentle && state.speed > 22) {
    // Rolling on the strip: bleed speed, then judge the touchdown.
    state.y = floor + 2.2;
    state.verticalSpeed = 0;
    state.pitch *= 0.86;
    state.roll *= 0.8;
    state.speed = Math.max(0, state.speed - dt * (state.brake ? 17 : 7));
    state.x += Math.sin(state.heading) * state.speed * dt * 0.35;
    state.z += Math.cos(state.heading) * state.speed * dt * 0.35;
    if (state.speed < 9) finishLanding(state);
    return;
  }

  if (runway && gentle && state.speed <= 22) {
    state.y = floor + 2.2;
    finishLanding(state);
    return;
  }

  state.y = floor + 2.2;
  state.mode = "crashed";
  state.damage = 100;
  state.shake = 1.6;
  state.landingGrade = runway ? "Hard arrival — the strip deserved better" : "Down in the rough";
  say(state, `${state.landingGrade}. Press R to fly again.`, 99);
}

function finishLanding(state) {
  const local = runwayLocal(state.x, state.z);
  const centre = Math.max(0, 1 - Math.abs(local.across) / (WORLD.runway.width / 2));
  const touchdown = Math.max(0, 1 - Math.abs(local.along - 260) / 520);
  const allRings = state.ringsFlown >= RINGS.length;
  const landingPoints = Math.round(600 * centre + 500 * touchdown + (state.gearDown ? 250 : 0));
  state.score += landingPoints;
  state.mode = allRings ? "complete" : "landed";
  state.landingGrade = centre > 0.78 && touchdown > 0.72
    ? "Greased it — centreline, in the touchdown zone"
    : centre > 0.45 ? "Firm but fair — the club applauds politely" : "Down safely, mostly on the painted part";
  say(state, `${state.landingGrade}. Landing +${landingPoints}. Press R to fly again.`, 99);
}

export function toggleGear(state) {
  state.gearDown = !state.gearDown;
  say(state, state.gearDown ? "Gear down and locked" : "Gear up — cleaner, faster", 2.2);
}

export function cycleFlaps(state) {
  state.flaps = (state.flaps + 1) % 3;
  say(state, ["Flaps up", "Flaps half — slower, steadier", "Flaps full — landing configuration"][state.flaps], 2.2);
}
