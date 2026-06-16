/*
 * The six destinations. Play order doubles as the menu order. Each is
 * a self contained poster config: palette, sun, ground style, tower
 * layout and hero landmarks. The flight course (the avenue spline) is
 * shared, so every city is the same route through a different world.
 */
import dubai from './dubai.js';
import paris from './paris.js';
import bangkok from './bangkok.js';
import singapore from './singapore.js';
import delhi from './delhi.js';
import newyork from './newyork.js';

export const CITIES = [dubai, paris, bangkok, singapore, delhi, newyork];
