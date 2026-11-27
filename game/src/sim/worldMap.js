// Procedural Solaris Archipelago terrain heightfield, runway pad, fjord canyon, volcano caldera, and biome sampling.
import { CALDERA, LIGHTHOUSE, OUTPOSTS, RUNWAY } from '../config.js';

function hash2(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function noise2(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2(x, z, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i += 1) {
    sum += amp * noise2(x * freq, z * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return sum;
}

function ridge2(x, z) {
  return 1 - Math.abs(fbm2(x, z, 4) * 2 - 1);
}

function gaussian(dx, dz, sx, sz) {
  const u = dx / sx;
  const v = dz / sz;
  return Math.exp(-(u * u + v * v));
}

export function sampleTerrainHeight(x, z) {
  const detail = (fbm2(x * 0.0022 + 11.4, z * 0.0022 - 7.1, 4) - 0.45) * 44;
  const ridges = Math.pow(ridge2(x * 0.0017 - 3.2, z * 0.0017 + 5.8), 1.65) * 92;

  // Base ocean floor
  let h = -22 + detail * 0.35;

  // 1. Main Harbor Island (hosts Runway 09/27 and harbor town)
  const mainIsland = gaussian(x + 20, z - 40, 760, 520);
  if (mainIsland > 0.02) {
    h = Math.max(h, -18 + mainIsland * 62 + detail * 0.45 + ridges * 0.28 * mainIsland);
  }

  // Northern pine hills behind the airfield tower
  const northHills = gaussian(x + 90, z + 330, 340, 175);
  h += northHills * (54 + ridges * 0.4);

  // 2. Solaris Fjord & Twin Canyon Ridges (NW sector)
  const nwWestRidge = gaussian(x + 1280, z + 1060, 440, 520);
  const nwEastRidge = gaussian(x + 620, z + 860, 360, 460);
  const canyonT = Math.max(0, Math.min(1, (-x - 420) / 1150));
  const canyonCenterZ = -520 - canyonT * 620 + Math.sin(canyonT * Math.PI * 1.4) * 85;
  const distToCanyon = Math.abs(z - canyonCenterZ);
  const canyonCarve = smoothstep(55, 195, distToCanyon);

  const fjordHeight = (nwWestRidge * 215 + nwEastRidge * 188 + ridges * 0.55 * (nwWestRidge + nwEastRidge));
  if (nwWestRidge + nwEastRidge > 0.01) {
    const carved = fjordHeight * (0.14 + 0.86 * canyonCarve) - (1 - canyonCarve) * 26;
    h = Math.max(h, -14 + carved);
  }

  // 3. Mount Pyra Volcanic Peak & Glowing Caldera (NE sector)
  const vdx = x - CALDERA.x;
  const vdz = z - CALDERA.z;
  const vr = Math.hypot(vdx, vdz);
  if (vr < CALDERA.peakRadius * 2.2) {
    const skirt = Math.exp(-Math.pow(vr / (CALDERA.peakRadius * 0.96), 2.15));
    const cone = skirt * (CALDERA.peakHeight + ridges * 0.72);
    const craterBowl = smoothstep(CALDERA.rimRadius + 45, CALDERA.rimRadius - 48, vr);
    const radialAngle = Math.atan2(vdz, vdx);
    const rimNotch = 1 + 0.08 * Math.sin(radialAngle * 5.0 + 0.8);
    const volcanoH = -16 + cone * rimNotch - craterBowl * (CALDERA.peakHeight - CALDERA.craterFloor + 30);
    h = Math.max(h, volcanoH);
  }

  // 4. South-East Alpine Spine (snow-capped jagged peaks)
  const alpineBase = gaussian(x - 980, z - 980, 620, 520);
  if (alpineBase > 0.015) {
    const alpineH = -12 + alpineBase * (260 + ridges * 1.95);
    h = Math.max(h, alpineH);
  }

  // 5. Southern Coral Cove Outpost Island
  const southIsland = gaussian(x + 250, z - 1060, 390, 320);
  if (southIsland > 0.02) {
    h = Math.max(h, -10 + southIsland * (82 + detail * 0.55));
  }

  // 6. Outer Reef Lighthouse Islet (West approach landmark)
  const lhDist = Math.hypot(x - LIGHTHOUSE.x, z - LIGHTHOUSE.z);
  if (lhDist < 220) {
    const islet = Math.exp(-Math.pow(lhDist / 120, 2.2));
    h = Math.max(h, -6 + islet * 34);
  }

  // Carve flat Main Island Runway 09/27 & Apron
  const rx = Math.abs(x - RUNWAY.centerX);
  const rz = Math.abs(z - RUNWAY.centerZ);
  if (rx < RUNWAY.apronHalfX + 180 && rz < RUNWAY.apronHalfZ + 140) {
    const blendX = 1 - smoothstep(RUNWAY.apronHalfX - 40, RUNWAY.apronHalfX + 165, rx);
    const blendZ = 1 - smoothstep(RUNWAY.apronHalfZ - 15, RUNWAY.apronHalfZ + 125, rz);
    const padBlend = blendX * blendZ;
    h = h * (1 - padBlend) + RUNWAY.elevation * padBlend;
  }

  // Flatten small circular outpost drop pads
  for (let i = 0; i < OUTPOSTS.length; i += 1) {
    const op = OUTPOSTS[i];
    const d = Math.hypot(x - op.x, z - op.z);
    if (d < 95) {
      const target = i === 0 ? 52 : i === 1 ? 76 : 26;
      const blend = 1 - smoothstep(32, 95, d);
      h = h * (1 - blend) + target * blend;
    }
  }

  return h;
}

export function sampleTerrainNormal(x, z, eps = 3.0) {
  const hl = sampleTerrainHeight(x - eps, z);
  const hr = sampleTerrainHeight(x + eps, z);
  const hd = sampleTerrainHeight(x, z - eps);
  const hu = sampleTerrainHeight(x, z + eps);
  const nx = hl - hr;
  const ny = 2 * eps;
  const nz = hd - hu;
  const len = Math.hypot(nx, ny, nz) || 1;
  return { x: nx / len, y: ny / len, z: nz / len };
}

export function isOnRunway(x, z, margin = 4) {
  return (
    Math.abs(x - RUNWAY.centerX) <= RUNWAY.length * 0.5 + margin &&
    Math.abs(z - RUNWAY.centerZ) <= RUNWAY.width * 0.5 + margin
  );
}

export function isOnApron(x, z) {
  return (
    Math.abs(x - RUNWAY.centerX) <= RUNWAY.apronHalfX &&
    Math.abs(z - RUNWAY.centerZ) <= RUNWAY.apronHalfZ
  );
}

export function getOutpostPadPositions() {
  return OUTPOSTS.map((op) => ({
    ...op,
    y: sampleTerrainHeight(op.x, op.z),
  }));
}
