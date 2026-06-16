/*
 * New York: a dusk approach up the Hudson. Cool navy glass with warm
 * windows coming on, an orange sunset band, a dense skyline wall and an
 * Empire State style stepped spire as the hero. Rivers on both sides.
 */
export default {
  id: 'newyork',
  name: 'New York',
  accent: '#ffb45e',

  horizon: '#ffb463', skyLow: '#ff7e54', skyMid: '#3e4a82', skyHigh: '#101e44',
  sun: '#ffe6c8', sunHalo: '#ff8f47', sunAzimuth: 300, sunElevation: 6,
  haze: '#b9764e', hazeNear: 900, hazeFar: 4200,

  towers: ['#2a3045', '#3e2f33', '#4a3a36', '#303852', '#272e44', '#383040'],
  shadeFactor: 0.6, shadeTint: '#1a2238', topFactor: 1.1,
  windowLit: '#ffce8a', windowDark: '#161f33', litRatio: 0.62, crown: '#c98a4a',

  landmarkColor: '#4a4636', landmarkLit: '#ffce8a',

  sand: '#6a6256', sandFar: '#534c44', road: '#3f3a34', roadCasing: '#2e2a26',
  shadowInk: 'rgba(16, 24, 48, 0.3)', water: '#1c2c4a', waterGlint: '#ff8f47',
  cloud: '#3e4a82', cloudWarm: '#ff8a5a',

  groundStyle: 'grid',
  layout: { kind: 'canyon', seed: 1000, avenue: 64, ranks: 72, fabric: 260, baseH: 70, peakH: 170 },
  landmarks: [
    { type: 'spire', x: -210, z: -1500, scale: 1.5, clear: 240 },
  ],
};
