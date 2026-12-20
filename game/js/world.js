// The Glass Coast: one hand-shaped island, its airfield, rings and landmarks.
// World units are metres. x points east, z points north, y is altitude.

export const WORLD = {
  islandRadius: 3400,
  seaLevel: 0,
  runway: { x: -420, z: -900, heading: 0, length: 920, width: 46, elevation: 18 },
  lighthouse: { x: 1180, z: 760, height: 86 },
  town: { x: 520, z: -420 },
};

export const RINGS = [
  { x: 0, y: 190, z: 260, radius: 58, label: "Harbour Gate" },
  { x: 430, y: 250, z: 760, radius: 54, label: "Gull Turn" },
  { x: 1010, y: 215, z: 1030, radius: 50, label: "Lighthouse Thread" },
  { x: 1420, y: 330, z: 420, radius: 54, label: "Cliff Climb" },
  { x: 980, y: 430, z: -260, radius: 58, label: "Aurora Crown" },
  { x: 260, y: 360, z: -760, radius: 52, label: "Town Spiral" },
  { x: -560, y: 260, z: -1180, radius: 56, label: "Final Approach" },
  { x: -420, y: 150, z: -520, radius: 50, label: "Runway Ribbon" },
];

function smoothstep(edge0, edge1, value) {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function terrainHeight(x, z) {
  const distance = Math.hypot(x, z);
  const island = 1 - smoothstep(2100, 3450, distance);
  const rolling =
    62 * Math.sin(x * 0.0016 + 1.7) * Math.cos(z * 0.00135 - 0.4) +
    38 * Math.sin((x + z) * 0.0027) +
    20 * Math.cos((x - z * 0.7) * 0.0045);
  const ridge = 235 * Math.exp(-(((x - 1250) / 780) ** 2 + ((z + 250) / 1150) ** 2));
  const northPeak = 190 * Math.exp(-(((x + 1150) / 650) ** 2 + ((z - 1350) / 720) ** 2));
  const harbourShelf = 26 * Math.exp(-(((x - 250) / 1050) ** 2 + ((z + 250) / 900) ** 2));
  let height = -34 + island * (92 + rolling + ridge + northPeak + harbourShelf);

  // Flatten the airfield plateau and the town shelf so both read as built places.
  const runwayDistance = Math.hypot(x - WORLD.runway.x, (z - WORLD.runway.z) * 0.42);
  const airfield = 1 - smoothstep(190, 620, runwayDistance);
  height = height * (1 - airfield) + WORLD.runway.elevation * airfield;

  const townDistance = Math.hypot(x - WORLD.town.x, z - WORLD.town.z);
  const town = 1 - smoothstep(180, 520, townDistance);
  height = height * (1 - town * 0.72) + 34 * town * 0.72;

  const lighthouseDistance = Math.hypot(x - WORLD.lighthouse.x, z - WORLD.lighthouse.z);
  const rock = 1 - smoothstep(60, 300, lighthouseDistance);
  height = height * (1 - rock) + 42 * rock;
  return height;
}

export function isOnRunway(x, z) {
  const r = WORLD.runway;
  return Math.abs(x - r.x) <= r.width / 2 && Math.abs(z - r.z) <= r.length / 2;
}

export function runwayLocal(x, z) {
  const r = WORLD.runway;
  return { across: x - r.x, along: z - (r.z - r.length / 2) };
}

// Deterministic scatter: the same coast on every load, no assets required.
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function scatter(count, seed, accept) {
  const random = seeded(seed);
  const items = [];
  let guard = 0;
  while (items.length < count && guard < count * 40) {
    guard += 1;
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random()) * 2850;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = terrainHeight(x, z);
    if (accept(x, z, y)) items.push({ x, z, y, s: 0.75 + random() * 0.7, turn: random() * Math.PI * 2 });
  }
  return items;
}

export const TREES = scatter(360, 1207, (x, z, y) =>
  y > 22 && y < 245 && !isOnRunway(x, z) && Math.hypot(x - WORLD.town.x, z - WORLD.town.z) > 300);

export const HOUSES = (() => {
  const random = seeded(4411);
  const houses = [];
  for (let i = 0; i < 74; i += 1) {
    const angle = random() * Math.PI * 2;
    const radius = 35 + Math.sqrt(random()) * 285;
    const x = WORLD.town.x + Math.cos(angle) * radius;
    const z = WORLD.town.z + Math.sin(angle) * radius * 0.78;
    houses.push({
      x, z, y: terrainHeight(x, z),
      w: 18 + random() * 22, d: 16 + random() * 20, h: 14 + random() * 30,
      turn: Math.round(random() * 3) * Math.PI / 2 + (random() - 0.5) * 0.16,
      warm: random(),
    });
  }
  return houses;
})();

export const TURBINES = [
  { x: -1280, z: 420 }, { x: -1450, z: 760 }, { x: -1080, z: 900 },
  { x: 1510, z: -620 }, { x: 1680, z: -260 }, { x: 1360, z: -980 },
].map((spot) => ({ ...spot, y: terrainHeight(spot.x, spot.z) }));

export const BOATS = [
  { x: 760, z: 1420, turn: 0.5 }, { x: -1650, z: -420, turn: -0.8 },
  { x: 2050, z: 520, turn: 1.9 }, { x: -700, z: 2050, turn: 2.6 },
  { x: 420, z: -1980, turn: 0.1 },
];

export const CLOUDS = scatter(54, 9021, () => true).map((cloud, index) => ({
  x: cloud.x * 1.25,
  z: cloud.z * 1.25,
  y: 520 + (index % 9) * 54,
  s: 90 + cloud.s * 150,
}));

export const MISSIONS = [
  "Thread the dawn rings over the harbour",
  "Keep the lighthouse on your wingtip",
  "Climb the cliff line without stalling",
  "Bring her home: land on runway 36",
];
