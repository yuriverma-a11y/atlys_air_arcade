/*
 * Paris: a rich rose gold sunset. Deep saturated sky, warm limestone
 * with real contrast, violet shadow, the Eiffel Tower rising over the
 * Seine. Vibrant and moody, not the washed pale afternoon it was.
 */
export default {
  id: 'paris',
  name: 'Paris',
  accent: '#e87a6b',

  horizon: '#ffb152', skyLow: '#ff6f5e', skyMid: '#7a4f96', skyHigh: '#221f52',
  sun: '#ffe9c4', sunHalo: '#ff7f4a', sunAzimuth: 330, sunElevation: 7,
  haze: '#c4724e', hazeNear: 1000, hazeFar: 4200,

  towers: ['#ecd6a8', '#e0c188', '#d0a86a', '#b07452', '#d8bc8e', '#9c6f8e'],
  shadeFactor: 0.56, shadeTint: '#3f3160', topFactor: 1.08,
  windowLit: '#ffd27a', windowDark: '#3e3450', litRatio: 0.24, crown: '#c98a5a',

  landmarkColor: '#b8946a', landmarkLit: '#ffd99a',

  sand: '#c19a64', sandFar: '#9c7444', road: '#6e5a4c', roadCasing: '#564537',
  shadowInk: 'rgba(40, 28, 58, 0.28)', water: '#3e4a78', waterGlint: '#ff9a5e',
  cloud: '#6a5a86', cloudWarm: '#ff8a5a',

  groundStyle: 'river',
  layout: { kind: 'canyon', seed: 5150, avenue: 76, ranks: 56, fabric: 260, baseH: 26, peakH: 50 },
  landmarks: [
    { type: 'eiffel', x: -150, z: -1400, scale: 1.25, clear: 320 },
  ],
};
