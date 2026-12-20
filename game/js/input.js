// Keyboard and mouse controls. Mouse position steers like a gentle stick;
// keys always win while held, so both hands can share the aeroplane.

export function createInput(canvas, handlers) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false, seenAt: -10 };

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(key);
    if (key === "enter") handlers.takeControl();
    if (key === "c") handlers.toggleCamera();
    if (key === "g") handlers.toggleGear();
    if (key === "f") handlers.cycleFlaps();
    if (key === "p") handlers.togglePause();
    if (key === "r") handlers.restart();
    if (key === "m") handlers.toggleMute();
  });
  window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());

  canvas.addEventListener("pointermove", (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    mouse.active = true;
    mouse.seenAt = performance.now() / 1000;
  });
  canvas.addEventListener("pointerdown", () => handlers.takeControl());
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    handlers.throttleNudge(event.deltaY < 0 ? 0.07 : -0.07);
  }, { passive: false });

  return {
    read(nowSeconds) {
      let roll = 0;
      let pitch = 0;
      if (keys.has("a") || keys.has("arrowleft")) roll -= 1;
      if (keys.has("d") || keys.has("arrowright")) roll += 1;
      if (keys.has("w") || keys.has("arrowup")) pitch += 1;
      if (keys.has("s") || keys.has("arrowdown")) pitch -= 1;

      const mouseFresh = mouse.active && nowSeconds - mouse.seenAt < 4;
      if (roll === 0 && mouseFresh) roll = Math.max(-1, Math.min(1, mouse.x * 1.35));
      if (pitch === 0 && mouseFresh) pitch = Math.max(-1, Math.min(1, -mouse.y * 1.15));

      let throttleDelta = 0;
      if (keys.has("shift")) throttleDelta += 1;
      if (keys.has("control")) throttleDelta -= 1;
      if (keys.has("e")) throttleDelta += 0.7;
      if (keys.has("q")) throttleDelta -= 0.7;

      return { roll, pitch, throttleDelta, brake: keys.has(" ") };
    },
  };
}
