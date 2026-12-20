// Aurora Skimmer boot and main loop: wires input, flight, rendering,
// instruments and sound into one sortie over the Glass Coast.

import { createAudio } from "./audio.js";
import { createSortie, cycleFlaps, resetSortie, stepFlight, toggleGear } from "./flight.js";
import { drawHud } from "./hud.js";
import { createInput } from "./input.js";
import { drawScene } from "./render.js";

const canvas = document.getElementById("sky");
const briefing = document.getElementById("briefing");
const launchButton = document.getElementById("launch");
const toast = document.getElementById("toast");
const ctx = canvas.getContext("2d");
const audio = createAudio();
const state = createSortie();
state.ringFlash = 0;

let viewWidth = 1280;
let viewHeight = 720;
let lastRings = 0;
let lastMode = state.mode;
let toastText = "";

function resizeCanvas() {
  const ratio = Math.min(1.5, window.devicePixelRatio || 1);
  viewWidth = window.innerWidth;
  viewHeight = window.innerHeight;
  canvas.width = Math.round(viewWidth * ratio);
  canvas.height = Math.round(viewHeight * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

function showToast(message) {
  if (message === toastText) return;
  toastText = message;
  toast.textContent = message;
  toast.classList.add("show");
}

function takeControl() {
  audio.unlock();
  if (state.mode === "autopilot") {
    state.mode = "flying";
    state.message = "Controls are yours — thread the Harbour Gate";
    state.messageUntil = state.elapsed + 4;
    audio.click();
  }
  briefing.classList.add("hidden");
}

const input = createInput(canvas, {
  takeControl,
  toggleCamera() {
    state.camera = state.camera === "chase" ? "cockpit" : "chase";
    state.message = state.camera === "cockpit" ? "Cockpit view — instruments lit" : "Chase view";
    state.messageUntil = state.elapsed + 2.4;
  },
  toggleGear() { if (state.mode === "flying") toggleGear(state); },
  cycleFlaps() { if (state.mode === "flying") cycleFlaps(state); },
  togglePause() { state.paused = !state.paused; },
  restart() {
    resetSortie(state);
    state.ringFlash = 0;
    lastRings = 0;
    briefing.classList.add("hidden");
    audio.unlock();
  },
  toggleMute() {
    state.muted = !state.muted;
    state.message = state.muted ? "Sound off" : "Sound on";
    state.messageUntil = state.elapsed + 2;
  },
  throttleNudge(amount) {
    if (state.mode === "flying") {
      state.throttle = Math.max(0, Math.min(1, state.throttle + amount));
    }
  },
});
launchButton.addEventListener("click", takeControl);

// Screenshot poses: the same live game, parked at four honest moments of
// the sortie (opening ring, cockpit landing, banked lighthouse turn and
// gear-down final) so captures show the game as it really plays.
function applyShotPose() {
  const shot = window.location.hash.replace("#", "");
  if (!shot.startsWith("shot")) return;
  briefing.classList.add("hidden");
  state.mode = "flying";
  state.score = 2450;
  state.combo = 2.5;
  state.bestCombo = 2.5;
  if (shot === "shot2") {
    Object.assign(state, {
      camera: "cockpit", x: -420, y: 168, z: -1960, heading: 0, pitch: -0.045,
      roll: 0.04, speed: 46, throttle: 0.42, gearDown: true, flaps: 2,
      ringIndex: 7, ringsFlown: 7, fuel: 38, elapsed: 214,
      message: "Final approach — runway 36 ahead, gear down",
    });
  } else if (shot === "shot3") {
    Object.assign(state, {
      camera: "chase", x: 560, y: 315, z: 300, heading: 0.72, pitch: 0.08,
      roll: 0.68, speed: 74, throttle: 0.82, gearDown: false, flaps: 0,
      ringIndex: 2, ringsFlown: 2, fuel: 71, elapsed: 96,
      message: "Banking for the Lighthouse Thread",
    });
  } else if (shot === "shot4") {
    Object.assign(state, {
      camera: "chase", x: -455, y: 96, z: -1780, heading: 0.03, pitch: -0.03,
      roll: -0.1, speed: 44, throttle: 0.38, gearDown: true, flaps: 2,
      ringIndex: 7, ringsFlown: 7, fuel: 31, elapsed: 238,
      message: "Short final — centreline, gentle hands",
    });
  } else {
    Object.assign(state, {
      camera: "chase", x: -90, y: 196, z: -430, heading: 0.12, pitch: 0.015,
      roll: 0.16, speed: 58, throttle: 0.66, ringIndex: 0, ringsFlown: 0,
      score: 0, combo: 1, fuel: 96, elapsed: 8,
      message: "Thread the Harbour Gate ring",
    });
  }
  state.messageUntil = state.elapsed + 30;
  lastRings = state.ringsFlown;
}
applyShotPose();

let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  const controls = input.read(now / 1000);
  stepFlight(state, controls, dt);
  state.ringFlash = Math.max(0, (state.ringFlash || 0) - dt * 1.8);

  if (state.ringsFlown > lastRings) {
    lastRings = state.ringsFlown;
    audio.ring();
  }
  if (state.mode !== lastMode) {
    if (state.mode === "crashed") audio.thud();
    if (state.mode === "complete" || state.mode === "landed") audio.ring();
    lastMode = state.mode;
  }
  audio.update(state);

  drawScene(ctx, viewWidth, viewHeight, state, now / 1000);
  drawHud(ctx, viewWidth, viewHeight, state);

  if (state.elapsed < state.messageUntil && state.message) showToast(state.message);
  else {
    toast.classList.remove("show");
    toastText = "";
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
