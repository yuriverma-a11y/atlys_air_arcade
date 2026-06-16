import { Effect } from 'postprocessing';
import * as THREE from 'three';

/*
 * Speed lines: radial white streaks racing outward from the center of
 * the screen, intensity driven by how fast you are going. A screen
 * space effect in the post chain, so it costs almost nothing. This is
 * the single biggest "I am going fast" tell in the whole frame.
 */
const FRAG = `
  uniform float strength;
  uniform float time;

  // hash for per spoke jitter
  float hash(float n) { return fract(sin(n) * 43758.5453); }

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec2 c = uv - 0.5;
    float r = length(c);
    float a = atan(c.y, c.x);

    // many angular spokes, animated outward, jittered per spoke
    float spokes = 60.0;
    float id = floor((a / 6.2831853 + 0.5) * spokes);
    float seed = hash(id);
    float speed = 1.5 + seed * 2.0;
    float streak = fract((a / 6.2831853 + 0.5) * spokes);
    float line = smoothstep(0.5, 0.0, abs(streak - 0.5) * 2.0);
    // fade in from the edges only, animated radial flicker
    float radial = smoothstep(0.28, 0.62, r) * (0.6 + 0.4 * sin(time * speed * 6.0 + seed * 20.0));
    float s = line * radial * strength * (0.5 + seed * 0.5);

    vec3 col = inputColor.rgb + vec3(1.0, 0.96, 0.9) * s * 0.7;
    outputColor = vec4(col, inputColor.a);
  }
`;

export class SpeedLinesEffect extends Effect {
  constructor() {
    super('SpeedLinesEffect', FRAG, {
      uniforms: new Map([
        ['strength', new THREE.Uniform(0)],
        ['time', new THREE.Uniform(0)],
      ]),
    });
  }

  update(renderer, inputBuffer, dt) {
    this.uniforms.get('time').value += dt;
  }

  set strength(v) { this.uniforms.get('strength').value = v; }
}
