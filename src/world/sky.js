import * as THREE from 'three';

/*
 * Poster sky: a big inverted dome with a four stop vertical gradient,
 * a warm bias toward the sun's side of the sky, the low sun disc with
 * a soft halo, and a touch of ordered dither so the gradient never
 * bands. No lighting, the dome IS the light.
 */
export function createSky(p) {
  const azim = THREE.MathUtils.degToRad(p.sunAzimuth);
  const elev = THREE.MathUtils.degToRad(p.sunElevation);
  const sunDir = new THREE.Vector3(
    Math.cos(elev) * Math.sin(azim),
    Math.sin(elev),
    -Math.cos(elev) * Math.cos(azim)
  );

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      horizon: { value: new THREE.Color(p.horizon) },
      skyLow: { value: new THREE.Color(p.skyLow) },
      skyMid: { value: new THREE.Color(p.skyMid) },
      skyHigh: { value: new THREE.Color(p.skyHigh) },
      sunColor: { value: new THREE.Color(p.sun) },
      sunHalo: { value: new THREE.Color(p.sunHalo) },
      sunDir: { value: sunDir },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_Position.z = gl_Position.w; // pin to the far plane
      }
    `,
    fragmentShader: `
      uniform vec3 horizon, skyLow, skyMid, skyHigh, sunColor, sunHalo, sunDir;
      varying vec3 vDir;

      float dither(vec2 p) {
        return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) / 255.0 * 8.0;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.08, 1.0);

        // vertical gradient in three lerps
        vec3 c = mix(horizon, skyLow, smoothstep(-0.02, 0.16, h));
        c = mix(c, skyMid, smoothstep(0.10, 0.42, h));
        c = mix(c, skyHigh, smoothstep(0.34, 0.85, h));

        // the sun's half of the sky runs warmer
        float toSun = dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(sunDir.x, 0.0, sunDir.z)));
        c = mix(c, mix(c, sunHalo, 0.35), smoothstep(0.0, 1.0, toSun) * (1.0 - smoothstep(0.0, 0.55, h)));

        // a big graphic poster sun, but landmark silhouettes still cut it
        float sun = dot(d, normalize(sunDir));
        c = mix(c, sunHalo, smoothstep(0.972, 0.9965, sun) * 0.6);
        c = mix(c, sunColor, smoothstep(0.996, 0.998, sun));

        c += dither(gl_FragCoord.xy);
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });

  const dome = new THREE.Mesh(new THREE.SphereGeometry(20000, 48, 24), mat);
  dome.frustumCulled = false;
  return { dome, sunDir };
}
