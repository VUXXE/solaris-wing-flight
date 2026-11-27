// Shared simulation constants, aircraft envelope, archipelago landmarks, and mission definitions.

export const STEP = 1 / 60;
export const MAX_FRAME_DT = 0.1;

export const MPS_TO_KNOTS = 1.943844;
export const METERS_TO_FEET = 3.28084;
export const MPS_TO_FPM = 196.8504;

export const WORLD_SIZE = 4800;
export const SEA_LEVEL = 0;

export const AIRCRAFT_SPEC = {
  name: 'SV-14 Kestrel',
  massKg: 1420,
  wingArea: 18.2,
  aspectRatio: 7.4,
  maxThrustN: 5900,
  idleThrustN: 240,
  stallSpeedCleanKts: 50,
  stallSpeedFlapsKts: 39,
  cruiseSpeedKts: 126,
  vneSpeedKts: 185,
  maxG: 5.5,
  minG: -2.5,
  fuelCapacity: 100,
  baseFuelBurnPerSec: 0.34,
  wepBurnMultiplier: 1.9,
  maxTouchdownFpm: 360,
  idealTouchdownFpm: 140,
};

export const RUNWAY = {
  centerX: 0,
  centerZ: 0,
  elevation: 14.0,
  length: 680,
  width: 34,
  apronHalfX: 440,
  apronHalfZ: 95,
  headingDeg: 90,
  headingRad: Math.PI / 2,
  touchdownX: -220,
  towerPos: { x: -65, y: 14.0, z: -58 },
  hangarPos: { x: -165, y: 14.0, z: -64 },
  windsockPos: { x: -290, y: 14.0, z: 32 },
};

export const CALDERA = {
  x: 1180,
  z: -680,
  peakRadius: 430,
  rimRadius: 155,
  peakHeight: 335,
  craterFloor: 215,
};

export const SEA_ARCH = {
  x: -880,
  z: -740,
  y: 44,
  headingRad: 2.15,
  span: 86,
  archHeight: 62,
};

export const LIGHTHOUSE = {
  x: -1020,
  z: 115,
};

export const OUTPOSTS = [
  {
    id: 'ridge-alpha',
    name: 'North Ridge Station',
    x: -540,
    z: -980,
    radius: 62,
  },
  {
    id: 'caldera-watch',
    name: 'Pyra Observatory',
    x: 680,
    z: -480,
    radius: 64,
  },
  {
    id: 'south-cove',
    name: 'Coral Cove Depot',
    x: -240,
    z: 1060,
    radius: 64,
  },
];

export const MISSIONS = [
  {
    id: 'canyon-slalom',
    title: 'Canyon Slalom',
    tag: '8 RINGS + RTB',
    summary: 'Thread eight golden fjord and sea-arch beacons through Solaris Canyon, then touch down cleanly on Runway 09.',
    startPos: { x: -1620, y: 165, z: -1240 },
    startHeadingDeg: 132,
    startSpeedKts: 118,
    startFuel: 100,
    startFlaps: 0,
    startGear: false,
    wind: { speedKts: 7, dirDeg: 210, gustKts: 2.5 },
    rings: [
      { x: -1360, y: 132, z: -1060, headingDeg: 136, radius: 34 },
      { x: -1120, y: 108, z: -905, headingDeg: 130, radius: 34 },
      { x: -880, y: 58, z: -740, headingDeg: 124, radius: 32 }, // Sea Arch throat
      { x: -640, y: 88, z: -560, headingDeg: 118, radius: 34 },
      { x: -460, y: 122, z: -360, headingDeg: 145, radius: 34 },
      { x: -640, y: 135, z: -135, headingDeg: 235, radius: 34 },
      { x: -910, y: 120, z: -20, headingDeg: 115, radius: 34 },
      { x: -580, y: 78, z: 0, headingDeg: 90, radius: 34 }, // Aligned with RWY 09 final
    ],
    requireLanding: true,
  },
  {
    id: 'airdrop-relief',
    title: 'Airdrop Relief',
    tag: '3 DROPS + RTB',
    summary: 'Deliver relief crates over three smoke-flared archipelago outposts in shifting winds before returning to Runway 09.',
    startPos: { x: -1020, y: 195, z: -520 },
    startHeadingDeg: 46,
    startSpeedKts: 114,
    startFuel: 92,
    startFlaps: 0,
    startGear: false,
    wind: { speedKts: 11, dirDeg: 165, gustKts: 4 },
    outpostIndices: [0, 1, 2],
    requireLanding: true,
  },
  {
    id: 'crosswind-approach',
    title: 'Crosswind Approach',
    tag: 'ILS FINAL',
    summary: 'Stabilize a gusting 16 kt mountain crosswind descent onto Runway 09 using PAPI glideslope cues, flaps, and gentle flare.',
    startPos: { x: -1120, y: 132, z: -48 },
    startHeadingDeg: 96,
    startSpeedKts: 84,
    startFuel: 58,
    startFlaps: 1,
    startGear: true,
    wind: { speedKts: 16, dirDeg: 185, gustKts: 5.5 },
    gates: [
      { x: -780, y: 88, z: -16, headingDeg: 90, radius: 38 },
      { x: -470, y: 48, z: 0, headingDeg: 90, radius: 34 },
    ],
    requireLanding: true,
  },
  {
    id: 'volcano-recon',
    title: 'Volcano Recon',
    tag: 'THERMAL + RTB',
    summary: 'Survey four thermal beacons ringing Mount Pyra caldera with tight fuel reserve, riding updrafts while managing engine heat.',
    startPos: { x: 410, y: 245, z: -340 },
    startHeadingDeg: 62,
    startSpeedKts: 116,
    startFuel: 68,
    startFlaps: 0,
    startGear: false,
    wind: { speedKts: 12, dirDeg: 245, gustKts: 4.5 },
    rings: [
      { x: 840, y: 270, z: -540, headingDeg: 55, radius: 36 },
      { x: 1150, y: 315, z: -860, headingDeg: 118, radius: 36 },
      { x: 1390, y: 300, z: -560, headingDeg: 212, radius: 36 },
      { x: 960, y: 245, z: -380, headingDeg: 252, radius: 36 },
    ],
    requireLanding: true,
  },
];
