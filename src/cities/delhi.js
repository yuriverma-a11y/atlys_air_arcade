/*
 * Delhi: a hazy golden dusk over the capital. Warm sandstone and cream
 * with a smoggy rose sky, India Gate standing astride the route and
 * the Qutub Minar rising beside it. Strong haze, the Delhi evening.
 */
export default {
  id: 'delhi',
  name: 'Delhi',
  accent: '#e8954a',

  horizon: '#ffcf72', skyLow: '#ff9450', skyMid: '#9a6a86', skyHigh: '#2c2f5e',
  sun: '#ffeccb', sunHalo: '#ff8c44', sunAzimuth: 340, sunElevation: 7,
  haze: '#d68a52', hazeNear: 750, hazeFar: 3800,

  towers: ['#e8cba0', '#dcb88a', '#c99a6a', '#b5764e', '#e0c8a0', '#a8855f'],
  shadeFactor: 0.58, shadeTint: '#3e2f54', topFactor: 1.08,
  windowLit: '#ffc878', windowDark: '#2e2740', litRatio: 0.34, crown: '#e8954a',

  landmarkColor: '#d8a26a', landmarkLit: '#ffd9a0',

  sand: '#d6ad77', sandFar: '#b3884f', road: '#6f5c4a', roadCasing: '#574636',
  shadowInk: 'rgba(40, 30, 60, 0.26)', water: '#46506e', waterGlint: '#ff9a4e',
  cloud: '#7a6082', cloudWarm: '#ff9a5a',

  groundStyle: 'river',
  layout: { kind: 'canyon', seed: 1100, avenue: 74, ranks: 56, fabric: 280, baseH: 36, peakH: 120 },
  landmarks: [
    // on the racing line: you thread the archway as a hero moment
    { type: 'indiagate', x: 0, z: -1300, scale: 1.7, clear: 300 },
    { type: 'qutub', x: 460, z: -1950, scale: 1.7, clear: 200 },
  ],
};
