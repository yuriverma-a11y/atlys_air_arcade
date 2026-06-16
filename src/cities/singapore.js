/*
 * Singapore: a teal and magenta sunset over the marina. The city glass
 * runs cool and lit, Marina Bay Sands stands on the bay edge with its
 * long deck across the three towers.
 */
export default {
  id: 'singapore',
  name: 'Singapore',
  accent: '#48c4c0',

  horizon: '#ffcf8e', skyLow: '#ff8f7a', skyMid: '#5a5ca0', skyHigh: '#16204e',
  sun: '#fff0dc', sunHalo: '#ff9d6e', sunAzimuth: 8, sunElevation: 7,
  haze: '#9a7a9e', hazeNear: 1000, hazeFar: 4600,

  towers: ['#2a4368', '#33567e', '#cfe0ee', '#4a6a92', '#27405f', '#bcd4e6'],
  shadeFactor: 0.66, shadeTint: '#1c3050', topFactor: 1.1,
  windowLit: '#ffe09a', windowDark: '#1a2c44', litRatio: 0.5, crown: '#48c4c0',

  landmarkColor: '#cfe0ee', landmarkLit: '#9fe3df',

  sand: '#8fa0ad', sandFar: '#6f8290', road: '#4a5560', roadCasing: '#39424c',
  shadowInk: 'rgba(20, 30, 56, 0.26)', water: '#1c3a5a', waterGlint: '#ff9d6e',
  cloud: '#5a5ca0', cloudWarm: '#ff9b7a',

  groundStyle: 'bay',
  layout: { kind: 'canyon', seed: 6500, avenue: 72, ranks: 60, fabric: 200, baseH: 60, peakH: 150 },
  landmarks: [
    { type: 'marinabay', x: 540, z: -1850, scale: 1.5, clear: 320 },
  ],
};
