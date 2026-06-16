/*
 * Dubai: golden hour. Gold into vivid Atlys orange into deep navy, the
 * Burj Khalifa towering over the canyon and the Burj Al Arab sail on
 * the water. The reference look the whole game was art directed from.
 */
export default {
  id: 'dubai',
  name: 'Dubai',
  accent: '#e8833a',

  horizon: '#ffc763', skyLow: '#ff8a47', skyMid: '#46538c', skyHigh: '#0f2348',
  sun: '#fff3d0', sunHalo: '#ff9b3d', sunAzimuth: 348, sunElevation: 6,
  haze: '#d27a4e', hazeNear: 900, hazeFar: 4200,

  towers: ['#f6ecd6', '#eadcb6', '#1c3055', '#28426e', '#dcc69a', '#39557f'],
  shadeFactor: 0.6, shadeTint: '#27355e', topFactor: 1.08,
  windowLit: '#ffb95e', windowDark: '#16294a', litRatio: 0.42, crown: '#e8833a',

  burj: '#16294e', burjLit: '#ffc887', sail: '#f6ecd6', sailShade: '#33476f',

  sand: '#e2b683', sandFar: '#c99764', road: '#6f5c54', roadCasing: '#5d4c44',
  shadowInk: 'rgba(24, 34, 66, 0.24)', water: '#1b3055', waterGlint: '#ff9b4a',
  cloud: '#3c4a7c', cloudWarm: '#ff9357',

  groundStyle: 'creek',
  layout: { kind: 'canyon', avenue: 70, ranks: 64, fabric: 220, baseH: 50, peakH: 150 },
  landmarks: [
    { type: 'burj', x: -185, z: -1560, scale: 2.0, clear: 240 },
    { type: 'sail', x: 465, z: -2150, scale: 1.3, clear: 200 },
  ],
};
