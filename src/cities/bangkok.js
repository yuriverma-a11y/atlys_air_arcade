/*
 * Bangkok: warm tropical late afternoon. Lush greens, a hazy gold sky,
 * the Wat Arun prang rising white and gilded over the Chao Phraya.
 */
export default {
  id: 'bangkok',
  name: 'Bangkok',
  accent: '#e6b34a',

  horizon: '#ffe0a0', skyLow: '#f7b86a', skyMid: '#6f8a86', skyHigh: '#24414e',
  sun: '#fff4d6', sunHalo: '#ffc070', sunAzimuth: 320, sunElevation: 11,
  haze: '#cda86a', hazeNear: 1000, hazeFar: 4400,

  towers: ['#efe4c8', '#e8c4ac', '#cfe0d0', '#bcd2bf', '#f0e0b0', '#d8c8a8'],
  shadeFactor: 0.62, shadeTint: '#3a5650', topFactor: 1.07,
  windowLit: '#fff0c0', windowDark: '#33474a', litRatio: 0.16, crown: '#c9a85a',

  landmarkColor: '#f1e8d2', landmarkLit: '#ffe9a8',

  sand: '#c9c190', sandFar: '#a8a268', road: '#6f6a52', roadCasing: '#585334',
  shadowInk: 'rgba(34, 50, 44, 0.22)', water: '#5e7a6a', waterGlint: '#ffd27a',
  cloud: '#7b8e84', cloudWarm: '#ffc788',

  groundStyle: 'river',
  layout: { kind: 'canyon', seed: 1370, avenue: 74, ranks: 58, fabric: 300, baseH: 32, peakH: 120 },
  landmarks: [
    { type: 'watarun', x: 520, z: -1700, scale: 2.0, clear: 240 },
    { type: 'spire', x: -260, z: -1300, scale: 0.7, clear: 160 },
  ],
};
