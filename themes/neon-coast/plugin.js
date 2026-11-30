/**
 * Neon Coast for Hermes Desktop.
 *
 * A Florida coast drawn live behind the conversation: palms swaying on the
 * beach, an ocean full of glints, and a skyline whose windows and neon trim
 * light up as the sun goes down. Hover for heat shimmer and a little light;
 * click the background and patrol lights wash the window, as if a car had
 * pulled up behind you.
 *
 * Two themes, each with a light and a dark face, so the app's own
 * Light / Dark / System switch picks the look:
 *   neon-coast         daylight beach (light) / neon night (dark)
 *   neon-coast-sunset  golden hour (light)    / dusk (dark)
 *
 * Headings use Pricedown when it is installed on the computer (it is not
 * bundled: its free licence covers your own machine only), and fall back to
 * Rammetto One, an SIL Open Font License face from Google Fonts.
 *
 * An original scene. Not affiliated with or endorsed by Rockstar Games.
 *
 * Plain ESM, loaded uncompiled. Built from src/ by build.py, which inlines
 * the shader. Edit src/, not plugin.js.
 */

import { Codicon, host, PALETTE_AREA, requestTheme, THEMES_AREA, TITLEBAR_AREAS, Tip, useTheme, atom, useValue } from '@hermes/plugin-sdk'
import { useEffect } from 'react'
import { jsx } from 'react/jsx-runtime'

const ID = 'neon-coast'
const VERSION = '0.1.0'

// ENGINE-BEGIN
const FRAG = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uSize;
uniform float uDpr;
uniform float uTime;
uniform vec3 uHover;
uniform float uOver;
uniform vec4 uPress[4];
uniform float uDay;
uniform float uScene;
out vec4 outColor;

const float TAU = 6.28318530718;
const float PI = 3.14159265359;

// smoothstep that also accepts reversed edges.
float sst(float a, float b, float x) {
  float t = clamp((x - a) / (b - a), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

float hash(float a, float b, float c) {
  uint h = uint(int(a)) * 374761393u + uint(int(b)) * 668265263u + uint(int(c)) * 1440662683u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  h = h ^ (h >> 16u);
  return float(h) / 4294967296.0;
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i.x, i.y, 91.0);
  float b = hash(i.x + 1.0, i.y, 91.0);
  float c = hash(i.x, i.y + 1.0, 91.0);
  float d = hash(i.x + 1.0, i.y + 1.0, 91.0);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    s += a * vnoise(p);
    p = p * 2.03 + 17.1;
    a *= 0.5;
  }
  return s;
}

float segT(vec2 q, vec2 a, vec2 b, out float t) {
  vec2 pa = q - a;
  vec2 ba = b - a;
  t = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * t);
}

// The four looks as weights: daylight, neon night, golden hour, dusk.
struct Look {
  float day;
  float night;
  float gold;
  float dusk;
};

vec3 pick(Look L, vec3 day, vec3 night, vec3 gold, vec3 dusk) {
  return day * L.day + night * L.night + gold * L.gold + dusk * L.dusk;
}

float pickf(Look L, float day, float night, float gold, float dusk) {
  return day * L.day + night * L.night + gold * L.gold + dusk * L.dusk;
}

// A palm silhouette: a curved trunk and drooping feathered fronds that sway.
float palm(vec2 q, vec2 base, float ht, float lean, float phase, float now) {
  if (q.y < base.y - 4.0 || q.y > base.y + ht * 1.3 || abs(q.x - base.x - lean * ht * 0.6) > ht * 0.95) {
    return 0.0;
  }
  float sway = sin(now * 0.55 + phase) * 0.03;
  vec2 top = base + vec2((lean + sway) * ht, ht);
  vec2 ctrl = base + vec2(lean * ht * 0.1, ht * 0.55);
  float d = 1e5;
  vec2 prev = base;
  for (int i = 1; i <= 6; i++) {
    float t = float(i) / 6.0;
    vec2 p = mix(mix(base, ctrl, t), mix(ctrl, top, t), t);
    float tt;
    float sd = segT(q, prev, p, tt);
    float along = (float(i) - 1.0 + tt) / 6.0;
    float ring = 0.12 * sst(0.4, 0.0, abs(fract(along * 26.0) - 0.5));
    d = min(d, sd - mix(ht * 0.03, ht * 0.016, along) * (1.0 + ring));
    prev = p;
  }
  for (int f = 0; f < 9; f++) {
    float ff = float(f);
    float ang = mix(0.1, 3.04, ff / 8.0) + sin(now * 0.7 + phase + ff * 1.3) * 0.045 + sway * 2.5;
    vec2 dir = vec2(cos(ang), sin(ang) * 0.7 + 0.3);
    float L = ht * mix(0.42, 0.6, hash(ff, phase * 10.0, 3.0));
    float droop = L * mix(0.55, 1.0, hash(ff, phase * 10.0, 5.0));
    vec2 pp = top;
    vec2 pdir = dir;
    for (int s = 1; s <= 7; s++) {
      float t = float(s) / 7.0;
      vec2 p = top + dir * L * t - vec2(0.0, droop * t * t);
      float tt;
      float sd = segT(q, pp, p, tt);
      float tl = (float(s) - 1.0 + tt) / 7.0;
      // A thin rib with leaflets fanning off both sides, narrowing to the tip.
      vec2 along = normalize(p - pp);
      vec2 rel = q - mix(pp, p, tt);
      float side = abs(dot(rel, vec2(-along.y, along.x)));
      float leaf = ht * 0.05 * pow(1.0 - tl, 0.6) * sst(0.0, 0.12, tl);
      float comb = abs(fract((dot(rel, along) + side * 0.9) / (ht * 0.012) + tl * 9.0) - 0.5);
      float leaflets = side - leaf * (1.0 - sst(0.18, 0.42, comb));
      d = min(d, min(sd - ht * 0.006 * (1.0 - tl), max(sd - leaf, leaflets)));
      pp = p;
    }
  }
  d = min(d, length(q - top - vec2(ht * 0.012, -ht * 0.035)) - ht * 0.022);
  d = min(d, length(q - top - vec2(-ht * 0.02, -ht * 0.03)) - ht * 0.019);
  return sst(0.9, -0.9, d);
}

// The skyline on the horizon: rgb is its own light (windows, neon), a how
// much of the sky it covers. n is how far into the night it is.
vec4 skyline(vec2 q, float y0, float n, float now, float glow) {
  if (q.y < y0 || q.x < uSize.x * 0.42) {
    return vec4(0.0);
  }
  float colW = 17.0;
  float col = floor(q.x / colW);
  float fx = fract(q.x / colW);
  float hc = hash(col, 1.0, 11.0);
  float prof = exp(-pow((q.x - uSize.x * 0.78) / (uSize.x * 0.15), 2.0));
  float h = (8.0 + uSize.y * 0.24 * prof) * mix(0.35, 1.0, hc);
  // A couple of towers stand above the rest.
  h *= 1.0 + 0.7 * step(0.93, hash(col, 2.0, 11.0)) * prof;
  float inside = step(q.y, y0 + h) * step(0.07, fx) * step(fx, 0.97) * step(0.12, hash(col, 3.0, 11.0));
  if (inside < 0.5) {
    return vec4(0.0);
  }
  float ry = q.y - y0;
  vec2 wc = vec2(floor(q.x / 4.25), floor(ry / 6.0));
  vec2 wf = vec2(fract(q.x / 4.25), fract(ry / 6.0));
  float win = step(0.3, wf.x) * step(wf.x, 0.78) * step(0.28, wf.y) * step(wf.y, 0.72) * step(ry, h - 5.0);
  float era = floor(now / 23.0 + hash(col, 4.0, 11.0) * 9.0);
  float lit = step(0.52, hash(wc.x, wc.y, era)) * win;
  vec3 light = vec3(1.0, 0.78, 0.45) * lit * n * (0.55 + 0.6 * glow);
  // Neon trim along the roofline of some buildings, pink or cyan, breathing slowly.
  float hasNeon = step(0.55, hash(col, 5.0, 11.0));
  float trim = sst(1.4, 0.4, abs(ry - (h - 2.0))) * hasNeon;
  vec3 neonCol = mix(vec3(1.0, 0.18, 0.62), vec3(0.1, 0.92, 1.0), step(0.5, hash(col, 6.0, 11.0)));
  float pulse = 0.75 + 0.25 * sin(now * 0.8 + col * 1.7);
  light += neonCol * trim * mix(0.15, 1.6, n) * pulse * (1.0 + 0.8 * glow);
  // A vertical neon sign on the odd tower.
  float sign = step(0.85, hash(col, 7.0, 11.0)) * step(h * 0.35, ry) * step(ry, h * 0.8) * sst(1.6, 0.6, abs(fx - 0.5) * colW);
  light += neonCol.bgr * sign * n * 1.2 * pulse;
  return vec4(light, 1.0);
}

void main() {
  vec2 point = gl_FragCoord.xy / uDpr;
  vec2 uv = point / uSize;
  float now = uTime;
  float W = uSize.x;
  float H = uSize.y;

  Look L;
  L.day = (1.0 - uScene) * uDay;
  L.night = (1.0 - uScene) * (1.0 - uDay);
  L.gold = uScene * uDay;
  L.dusk = uScene * (1.0 - uDay);
  float n = pickf(L, 0.0, 1.0, 0.3, 0.85);

  // The pointer: a little heat shimmer where it rests, and a soft light.
  float hd = length(point - uHover.xy);
  float glow = sst(220.0, 0.0, hd) * uHover.z * (1.0 - 0.5 * uOver);
  vec2 q = point;
  q.x += sin(q.y * 0.12 + now * 2.6) * 1.6 * glow;

  float y0 = H * 0.36;
  float shoreY = H * 0.1 + 8.0 * sin(q.x * 0.006) + 5.0 * sin(q.x * 0.0021 + 1.0);

  // ── Sky ──
  float sy = clamp((q.y - y0) / (H - y0), 0.0, 1.0);
  vec3 skyTop = pick(L, vec3(0.2, 0.62, 0.9), vec3(0.03, 0.015, 0.1), vec3(0.32, 0.14, 0.42), vec3(0.06, 0.05, 0.2));
  vec3 skyMid = pick(L, vec3(0.55, 0.85, 0.97), vec3(0.13, 0.03, 0.22), vec3(0.95, 0.38, 0.47), vec3(0.32, 0.12, 0.38));
  vec3 skyLow = pick(L, vec3(0.98, 0.86, 0.82), vec3(0.55, 0.08, 0.38), vec3(1.0, 0.7, 0.36), vec3(0.98, 0.45, 0.32));
  vec3 c = mix(skyLow, skyMid, sst(0.0, 0.45, sy));
  c = mix(c, skyTop, sst(0.35, 1.0, sy));

  // Stars come out at night and at dusk.
  vec2 sc = floor(q / 3.0);
  float star = step(0.9965, hash(sc.x, sc.y, 21.0)) * (0.6 + 0.4 * sin(now * 0.9 + hash(sc.x, sc.y, 22.0) * TAU));
  c += vec3(0.9, 0.9, 1.0) * star * sst(0.15, 0.7, sy) * pickf(L, 0.0, 0.8, 0.0, 0.55);

  // Sun, sunset sun, or moon.
  vec2 sunP = vec2(W * pickf(L, 0.74, 0.34, 0.6, 0.6), pickf(L, H * 0.84, H * 0.82, y0 + H * 0.07, y0 - H * 0.2));
  float sunR = pickf(L, H * 0.035, H * 0.03, H * 0.15, H * 0.12);
  float sd = length(q - sunP);
  float disc = sst(sunR + 1.0, sunR - 1.0, sd) * step(y0, q.y);
  // The golden-hour sun is cut by bands across its lower half.
  float below = (sunP.y - q.y) / sunR;
  float bands = 1.0 - step(0.0, below) * step(fract(below * 4.5 + now * 0.05), 0.12 + 0.5 * below) * L.gold;
  vec3 sunCol = pick(L, vec3(1.0, 0.98, 0.88), vec3(0.95, 0.93, 1.0), mix(vec3(1.0, 0.3, 0.55), vec3(1.0, 0.92, 0.45), sst(-1.0, 1.0, (q.y - sunP.y) / sunR)), vec3(0.0));
  float crater = (fbm(q / 9.0) - 0.5) * 0.25 * L.night;
  c = mix(c, sunCol * (1.0 + crater), disc * bands);
  float halo = exp(-max(sd - sunR, 0.0) / (sunR * pickf(L, 3.0, 2.5, 1.4, 1.0)));
  c += pick(L, vec3(1.0, 0.95, 0.75) * 0.35, vec3(0.6, 0.5, 0.9) * 0.18, vec3(1.0, 0.5, 0.35) * 0.5, vec3(0.0)) * halo * step(y0, q.y);

  // Clouds drifting across, lit from below in the evening.
  float cl = fbm(q / vec2(420.0, 95.0) + vec2(now * 0.006, 0.0));
  float band = sst(0.25, 0.45, sy) * sst(0.95, 0.65, sy);
  float cover = sst(0.5, 0.75, cl) * band;
  vec3 cloudCol = pick(L, vec3(1.0), vec3(0.2, 0.06, 0.28), mix(vec3(1.0, 0.55, 0.5), vec3(0.6, 0.3, 0.5), sy), vec3(0.5, 0.22, 0.42));
  c = mix(c, cloudCol, cover * pickf(L, 0.8, 0.6, 0.75, 0.7));

  // The skyline, in silhouette against the sky.
  vec4 sk = skyline(q, y0, n, now, glow);
  vec3 bldg = pick(L, vec3(0.56, 0.66, 0.75), vec3(0.06, 0.03, 0.13), vec3(0.36, 0.14, 0.32), vec3(0.12, 0.06, 0.2));
  c = mix(c, bldg + sk.rgb, sk.a);

  // ── Ocean ──
  if (q.y < y0 && q.y > shoreY) {
    float d = clamp((y0 - q.y) / (y0 - H * 0.08), 0.0, 1.0);
    vec3 far = pick(L, vec3(0.38, 0.78, 0.84), vec3(0.16, 0.04, 0.24), vec3(0.85, 0.42, 0.5), vec3(0.3, 0.13, 0.36));
    vec3 near = pick(L, vec3(0.06, 0.52, 0.66), vec3(0.03, 0.01, 0.07), vec3(0.24, 0.1, 0.3), vec3(0.08, 0.04, 0.14));
    c = mix(far, near, sst(0.0, 1.0, d));
    // Waves and glints, laid out on a flat sea in perspective: crests run
    // across the view and crowd together toward the horizon.
    float pz = 1.0 / (0.05 + d);
    vec2 sea = vec2((q.x - W * 0.5) * pz * 0.0045, pz * 1.6);
    float wv = vnoise(vec2(sea.x * 0.7, sea.y * 2.4 + now * 0.45));
    float wv2 = vnoise(vec2(sea.x * 1.6 + 7.0, sea.y * 4.1 - now * 0.3));
    float ripple = wv * 0.6 + wv2 * 0.4;
    c *= 0.92 + 0.16 * ripple;
    float glints = sst(0.68, 0.86, ripple);
    float path = exp(-pow((q.x - sunP.x) / (sunR * 0.8 + 220.0 * d), 2.0));
    vec3 glintCol = pick(L, vec3(1.0, 0.98, 0.9), vec3(0.85, 0.82, 1.0), vec3(1.0, 0.75, 0.45), vec3(1.0, 0.5, 0.45));
    c += glintCol * glints * path * pickf(L, 0.9, 0.55, 1.1, 0.35);
    c += glintCol * glints * pickf(L, 0.12, 0.0, 0.05, 0.0);
    // The skyline's lights, smeared across the water.
    vec2 m = vec2(q.x + sin((y0 - q.y) * 0.3 + now * 1.1) * (1.5 + 5.0 * d), y0 + (y0 - q.y) * 1.25);
    vec4 refl = skyline(m, y0, n, now, glow);
    c += refl.rgb * 0.45 * (1.0 - d) * (0.7 + 0.6 * ripple);
  }

  // ── Beach ──
  float run = 5.0 * sin(now * 0.5 + q.x * 0.002);
  if (q.y <= shoreY + run) {
    vec3 sand = pick(L, vec3(0.96, 0.84, 0.64), vec3(0.11, 0.06, 0.18), vec3(0.8, 0.5, 0.38), vec3(0.22, 0.12, 0.25));
    float grain = hash(floor(q.x / 1.5), floor(q.y / 1.5), 31.0) - 0.5;
    c = sand * (1.0 + grain * 0.06) * (0.9 + 0.1 * sst(0.0, H * 0.1, q.y));
  }
  float foam = sst(3.5, 0.0, abs(q.y - (shoreY + run))) * (0.6 + 0.4 * vnoise(vec2(q.x * 0.05, now * 0.4)));
  c = mix(c, pick(L, vec3(1.0), vec3(0.75, 0.55, 0.95), vec3(1.0, 0.85, 0.75), vec3(0.85, 0.6, 0.8)), foam * pickf(L, 0.75, 0.4, 0.6, 0.45));

  // ── Palms, in front of everything ──
  float pa = 0.0;
  pa = max(pa, palm(q, vec2(W * 0.06, H * 0.05), H * 0.62, 0.22, 0.0, now));
  pa = max(pa, palm(q, vec2(W * 0.16, H * 0.08), H * 0.42, 0.12, 2.1, now));
  pa = max(pa, palm(q, vec2(W * 0.95, H * 0.06), H * 0.55, -0.24, 4.3, now));
  vec3 palmCol = pick(L, vec3(0.1, 0.3, 0.24), vec3(0.02, 0.01, 0.05), vec3(0.17, 0.06, 0.18), vec3(0.05, 0.02, 0.09));
  c = mix(c, palmCol, pa);

  // ── The pointer's light ──
  c += pick(L, vec3(1.0, 0.9, 0.7) * 0.06, vec3(1.0, 0.2, 0.7) * 0.1, vec3(1.0, 0.6, 0.4) * 0.08, vec3(1.0, 0.35, 0.6) * 0.09) * glow;

  // ── A click: patrol lights somewhere behind you ──
  // No source on screen. The light washes in from the viewer's side: red
  // from the lower left, blue from the lower right, alternating slowly and
  // softly, strongest at the bottom edge and on the foreground palms and
  // sand, fading as it reaches back toward the horizon.
  float siren = 0.0;
  float phase = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 pr = uPress[i];
    if (pr.w < 0.5 || pr.z > 3.2) continue;
    float life = sst(0.0, 0.25, pr.z) * sst(3.2, 1.8, pr.z);
    if (life > siren) {
      siren = life;
      phase = pr.z;
    }
  }
  if (siren > 0.0) {
    float swing = 0.5 + 0.5 * sin(phase * TAU * 1.3);
    float fromBehind = mix(1.0, 0.25, sst(0.0, 0.85, uv.y));
    float leftSide = mix(1.25, 0.45, uv.x);
    float rightSide = mix(0.45, 1.25, uv.x);
    vec3 red = vec3(1.0, 0.12, 0.16) * leftSide * swing;
    vec3 blue = vec3(0.14, 0.32, 1.0) * rightSide * (1.0 - swing);
    vec3 light = (red + blue) * fromBehind;
    float strength = pickf(L, 0.11, 0.24, 0.14, 0.21);
    c += light * strength * siren;
    // The foreground catches it hardest.
    c += light * pa * 0.2 * siren;
  }

  // Calmer behind the reading column, darker toward the corners.
  float middle = sst(0.32, 0.08, abs(uv.x - 0.5));
  float edge = sst(1.3, 0.3, length((uv - 0.5) * vec2(1.0, 1.3)));
  float dark = pickf(L, 0.0, 1.0, 0.0, 1.0);
  vec3 wash = pick(L, vec3(1.0, 0.96, 0.92), vec3(0.0), vec3(1.0, 0.92, 0.82), vec3(0.0));
  c = mix(c, wash, middle * 0.14 * (1.0 - dark));
  c *= 1.0 - middle * 0.28 * dark;
  c *= mix(mix(0.85, 0.6, dark), 1.0, edge);

  outColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`

const VERT = '#version 300 es\nin vec2 p;\nvoid main() { gl_Position = vec4(p, 0.0, 1.0); }'

/** One WebGL2 full-screen pass on `canvas`. Returns null where WebGL2 is unavailable. */
function makeEngine(canvas, frag) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'low-power',
    preserveDrawingBuffer: false
  })

  if (!gl) {
    return null
  }

  const compile = (type, text) => {
    const s = gl.createShader(type)
    gl.shaderSource(s, text)
    gl.compileShader(s)

    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s)
      gl.deleteShader(s)
      throw new Error(log || 'shader compile failed')
    }

    return s
  }

  const prog = gl.createProgram()
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT))
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, frag))
  gl.bindAttribLocation(prog, 0, 'p')
  gl.linkProgram(prog)

  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || 'shader link failed')
  }

  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.useProgram(prog)

  const locs = new Map()
  const u = name => {
    if (!locs.has(name)) {
      locs.set(name, gl.getUniformLocation(prog, name))
    }

    return locs.get(name)
  }

  const st = { w: 1, h: 1, dpr: 1, hx: -1e5, hy: -1e5, presence: 0, target: 0, over: 0, presses: [] }
  const pressBuf = new Float32Array(16)

  return {
    resize(w, h, dpr) {
      st.w = Math.max(1, w)
      st.h = Math.max(1, h)
      st.dpr = dpr
      canvas.width = Math.max(1, Math.round(st.w * dpr))
      canvas.height = Math.max(1, Math.round(st.h * dpr))
      gl.viewport(0, 0, canvas.width, canvas.height)
    },
    /** Pointer position in CSS px, y measured UP from the bottom edge. */
    hover(x, y, over) {
      st.hx = x
      st.hy = y
      st.target = 1
      st.over = over ? 1 : 0
    },
    leave() {
      st.target = 0
    },
    press(x, y, now) {
      st.presses.unshift({ x, y, t: now })
      st.presses.length = Math.min(st.presses.length, 4)
    },
    /** True while hover glow or a press is still settling (keeps a still frame animating briefly). */
    settling(now) {
      return Math.abs(st.target - st.presence) > 0.003 || st.presses.some(p => now - p.t < 1.6)
    },
    draw(now, dt, time, uniforms) {
      // The hover glow rises in about a third of a second and falls in about one.
      const rate = st.target > st.presence ? 3 : 1
      st.presence += (st.target - st.presence) * (1 - Math.exp(-dt * rate))

      gl.uniform2f(u('uSize'), st.w, st.h)
      gl.uniform1f(u('uDpr'), st.dpr)
      gl.uniform1f(u('uTime'), time)
      gl.uniform3f(u('uHover'), st.hx, st.hy, st.presence)
      gl.uniform1f(u('uOver'), st.over)

      for (let i = 0; i < 4; i++) {
        const p = st.presses[i]
        pressBuf.set(p ? [p.x, p.y, now - p.t, now - p.t < 2 ? 1 : 0] : [0, 0, 99, 0], i * 4)
      }

      gl.uniform4fv(u('uPress'), pressBuf)

      for (const [k, v] of Object.entries(uniforms)) {
        gl.uniform1f(u(k), v)
      }

      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    destroy() {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }
}
// ENGINE-END

// ── Looks ───────────────────────────────────────────────────────────────────

const LOOKS = {
  'neon-coast': { scene: 0, sound: 'coast' },
  'neon-coast-sunset': { scene: 1, sound: 'sunset' }
}

// Pricedown first for anyone who has it installed; Rammetto One for everyone else.
const DISPLAY = '"Pricedown", "Pricedown Bl", "Pricedown Black", "Rammetto One", "Arial Black", sans-serif'
const SCRIPT = '"Mr Dafoe", "Brush Script MT", cursive'
const FONT_URL = 'https://fonts.googleapis.com/css2?family=Rammetto+One&family=Mr+Dafoe&display=swap'

/** A full DesktopThemeColors palette from a few anchors. */
function palette(a) {
  return {
    background: a.bg,
    foreground: a.text,
    card: a.surface2,
    cardForeground: a.text,
    muted: a.surface1,
    mutedForeground: a.muted,
    popover: a.surface2,
    popoverForeground: a.text,
    primary: a.accent,
    primaryForeground: a.onAccent,
    secondary: a.surface3,
    secondaryForeground: a.secondary,
    accent: a.surface3,
    accentForeground: a.text,
    border: a.border,
    input: a.border,
    ring: a.accent,
    midground: a.accent,
    destructive: a.danger,
    destructiveForeground: a.onAccent,
    sidebarBackground: a.sidebar,
    sidebarBorder: a.border,
    userBubble: a.userBg,
    userBubbleBorder: a.userBorder
  }
}

const NIGHT = palette({
  bg: '#0d0820', surface1: '#140c2c', surface2: '#1a1036', surface3: '#241547', sidebar: '#090616',
  text: '#f5e9ff', secondary: '#d9c6f0', muted: '#a893c9',
  accent: '#ff3ea5', onAccent: '#0d0820', danger: '#ff5a5a',
  border: '#3a2466', userBg: '#1f1240', userBorder: '#19d3e6'
})

const DAYLIGHT = palette({
  bg: '#fff4ea', surface1: '#ffe9dc', surface2: '#ffffff', surface3: '#ffe1d2', sidebar: '#fdeee3',
  text: '#1d2a3a', secondary: '#33475c', muted: '#5d6f80',
  accent: '#d12a73', onAccent: '#ffffff', danger: '#c62828',
  border: '#f3cbb8', userBg: '#e0f7f8', userBorder: '#5cc8d0'
})

const GOLDEN = palette({
  bg: '#fff0d9', surface1: '#ffe4c0', surface2: '#fffaf1', surface3: '#ffdcae', sidebar: '#fbe7c8',
  text: '#3a1f14', secondary: '#5a3322', muted: '#7d5440',
  accent: '#c2410c', onAccent: '#fffaf1', danger: '#b91c1c',
  border: '#f0c48e', userBg: '#ffe0cc', userBorder: '#f08a5d'
})

const DUSK = palette({
  bg: '#1a0f2e', surface1: '#221438', surface2: '#2a1843', surface3: '#351e52', sidebar: '#140b24',
  text: '#ffe8d6', secondary: '#f0c9b0', muted: '#c49a8a',
  accent: '#ff9e5e', onAccent: '#1a0f2e', danger: '#ff6b6b',
  border: '#4a2a60', userBg: '#2e1a46', userBorder: '#ff6f91'
})

const scope = name => `:root[data-hermes-theme="${name}"]`

// How much of the coast shows through a reply card: the same 90% fill and
// light frost as Digital Rain, so the scene stays alive behind the words.
const CARD_OPACITY = 90
const CARD_BLUR = '2px'
const cardFill = color => `color-mix(in srgb, ${color} ${CARD_OPACITY}%, transparent)`
const frost = `-webkit-backdrop-filter: blur(${CARD_BLUR}); backdrop-filter: blur(${CARD_BLUR});`

/** The chat floor goes clear so the backdrop shows; raised cards keep a fill. */
const clearFloor = name => `
${scope(name)} [data-chat-surface] [data-slot="composer-bounds"] { background: transparent; }
${scope(name)} [data-chat-surface] { --ui-chat-surface-background: transparent; }
${scope(name)} [data-chat-surface] [data-glass-raised],
${scope(name)} [data-chat-surface] [data-glass-opaque] { --ui-chat-surface-background: var(--nc-floor); }
/* Hide the built-in statue backdrop (core Chat Backdrop setting) only under these themes. */
${scope(name)} [data-chat-surface] > div[aria-hidden]:has(> img[src*="filler-bg"]),
${scope(name)} [data-chat-surface] img[src*="filler-bg"] { display: none !important; }
`

// Replies are signboards: a neon edge in two colours that glows at night and
// reads as a painted sign by day. Headings are set big and chunky; your own
// lines get a small arrow.
const messages = name => `
${scope(name)} [data-slot="aui_assistant-message-content"] {
  padding: 16px 20px;
  border: 1.5px solid var(--nc-edge);
  border-radius: 10px;
  box-shadow: 0 0 0 1px var(--nc-edge2) inset, 0 0 18px var(--nc-glow), 0 0 2px var(--nc-edge);
  background: ${cardFill('var(--nc-card)')};
  ${frost}
}
${scope(name)} [data-slot="aui_assistant-message-content"] :is(h1, h2, h3) {
  font-family: ${DISPLAY};
  font-weight: 400;
  letter-spacing: 0.02em;
  color: var(--nc-head);
  text-shadow: 2px 2px 0 var(--nc-shadow), 0 0 12px var(--nc-glow);
}
${scope(name)} [data-slot="aui_assistant-message-content"] h4 {
  font-family: ${SCRIPT};
  font-size: 1.5em;
  font-weight: 400;
  color: var(--nc-edge2);
}
/* The display face where it is always seen: the big lettering across an
   empty chat, and dialog titles. */
${scope(name)} .wordmark {
  font-family: ${DISPLAY};
  font-weight: 400;
  letter-spacing: 0.03em;
  color: var(--nc-head);
  mix-blend-mode: normal;
  text-shadow: 3px 3px 0 var(--nc-shadow), 0 0 22px var(--nc-glow);
}
${scope(name)} [data-slot="dialog-title"] {
  font-family: ${DISPLAY};
  font-weight: 400;
  letter-spacing: 0.02em;
  color: var(--nc-head);
}
${scope(name)} [data-slot="aui_user-message-text"]::before {
  content: '\\25B8';
  color: var(--nc-edge);
  margin-right: 0.5em;
}
`

const COAST_CSS = `
${clearFloor('neon-coast')}
${scope('neon-coast')}[data-hermes-mode="dark"] { --nc-card: #120a28; --nc-edge: #ff3ea5; --nc-edge2: rgba(25, 211, 230, 0.55); --nc-glow: rgba(255, 62, 165, 0.28); --nc-head: #ffd36b; --nc-shadow: #ff3ea5; --nc-floor: #0d0820; }
${scope('neon-coast')}[data-hermes-mode="light"] { --nc-card: #ffffff; --nc-edge: #e2457f; --nc-edge2: rgba(31, 170, 180, 0.6); --nc-glow: rgba(226, 69, 127, 0.1); --nc-head: #d12a73; --nc-shadow: #ffc95a; --nc-floor: #fff4ea; }
${messages('neon-coast')}
`

const SUNSET_CSS = `
${clearFloor('neon-coast-sunset')}
${scope('neon-coast-sunset')}[data-hermes-mode="light"] { --nc-card: #fffaf1; --nc-edge: #f0703a; --nc-edge2: rgba(219, 63, 120, 0.5); --nc-glow: rgba(240, 112, 58, 0.12); --nc-head: #c2410c; --nc-shadow: #ffd36b; --nc-floor: #fff0d9; }
${scope('neon-coast-sunset')}[data-hermes-mode="dark"] { --nc-card: #1d1131; --nc-edge: #ff9e5e; --nc-edge2: rgba(255, 111, 145, 0.55); --nc-glow: rgba(255, 158, 94, 0.22); --nc-head: #ffd36b; --nc-shadow: #d6336c; --nc-floor: #1a0f2e; }
${messages('neon-coast-sunset')}
`

const TYPE = { fontUrl: FONT_URL }

const THEMES = [
  {
    name: 'neon-coast',
    label: 'Neon Coast',
    description: 'Palms, ocean and a neon skyline: daylight beach by day, neon night in dark mode',
    colors: DAYLIGHT,
    darkColors: NIGHT,
    typography: TYPE,
    customCSS: COAST_CSS
  },
  {
    name: 'neon-coast-sunset',
    label: 'Neon Coast Sunset',
    description: 'The coast at golden hour, and at dusk in dark mode',
    colors: GOLDEN,
    darkColors: DUSK,
    typography: TYPE,
    customCSS: SUNSET_CSS
  }
]

// ── Sound: off until switched on from the titlebar ─────────────────────────

const CHORDS = [
  [220, 261.63, 329.63], // Am
  [174.61, 220, 261.63], // F
  [261.63, 329.63, 392], // C
  [196, 246.94, 293.66] // G
]

function makeSound(kind) {
  const AC = window.AudioContext || window.webkitAudioContext

  if (!AC) {
    return null
  }

  const ac = new AC()
  const master = ac.createGain()
  master.gain.value = 0
  master.connect(ac.destination)
  master.gain.linearRampToValueAtTime(0.9, ac.currentTime + 2)

  const noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate)
  const data = noise.getChannelData(0)
  let b = 0

  for (let i = 0; i < data.length; i++) {
    b = 0.98 * b + 0.02 * (Math.random() * 2 - 1)
    data[i] = b * 8
  }

  const stops = []
  const timers = []

  // Surf: filtered noise that swells and falls like waves on the sand.
  const surf = gain => {
    const src = ac.createBufferSource()
    src.buffer = noise
    src.loop = true
    const f = ac.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 700
    const g = ac.createGain()
    g.gain.value = gain * 0.5
    const swell = ac.createOscillator()
    swell.frequency.value = 0.11
    const depth = ac.createGain()
    depth.gain.value = gain * 0.5
    swell.connect(depth)
    depth.connect(g.gain)
    src.connect(f)
    f.connect(g)
    g.connect(master)
    src.start()
    swell.start()
    stops.push(() => src.stop(), () => swell.stop())
  }

  // A warm synth pad walking slowly through four chords.
  const pad = gain => {
    const f = ac.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 900
    f.Q.value = 2
    const lfo = ac.createOscillator()
    lfo.frequency.value = 0.07
    const lfoDepth = ac.createGain()
    lfoDepth.gain.value = 350
    lfo.connect(lfoDepth)
    lfoDepth.connect(f.frequency)
    lfo.start()
    stops.push(() => lfo.stop())
    const g = ac.createGain()
    g.gain.value = gain
    f.connect(g)
    g.connect(master)
    const voices = []

    for (let i = 0; i < 3; i++) {
      for (const cents of [-8, 8]) {
        const o = ac.createOscillator()
        o.type = 'sawtooth'
        o.detune.value = cents
        o.frequency.value = CHORDS[0][i]
        o.connect(f)
        o.start()
        voices.push({ o, i })
        stops.push(() => o.stop())
      }
    }

    let step = 0
    timers.push(setInterval(() => {
      step = (step + 1) % CHORDS.length
      for (const { o, i } of voices) {
        o.frequency.setTargetAtTime(CHORDS[step][i], ac.currentTime, 0.6)
      }
    }, 8000))
  }

  if (kind === 'sunset') {
    surf(0.05)
    pad(0.012)
  } else {
    surf(0.06)
    pad(0.016)
  }

  return {
    kind,
    // A short, soft two-tone chirp to go with the lights.
    click() {
      const t = ac.currentTime
      const o = ac.createOscillator()
      o.type = 'triangle'
      o.frequency.setValueAtTime(740, t)
      o.frequency.setValueAtTime(988, t + 0.12)
      o.frequency.setValueAtTime(740, t + 0.24)
      const g = ac.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.05, t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4)
      o.connect(g)
      g.connect(master)
      o.start(t)
      o.stop(t + 0.45)
    },
    resume() {
      if (ac.state === 'suspended') {
        ac.resume()
      }
    },
    close() {
      timers.forEach(clearInterval)
      master.gain.linearRampToValueAtTime(0, ac.currentTime + 0.4)
      setTimeout(() => {
        stops.forEach(stop => {
          try {
            stop()
          } catch {}
        })
        ac.close()
      }, 500)
    }
  }
}

// ── Backdrop manager ────────────────────────────────────────────────────────

// The visible message cards (not their full-width rows, which hold the
// hover action bar) and the parts of the typing bar. Clicks anywhere else
// are background clicks.
const MESSAGE = '[data-slot="aui_assistant-message-content"], [data-slot="aui_user-bubble-actions"], [data-slot="aui_user-message-text"], [data-slot="aui_error-card"], [data-slot="aui_artifact-card"], [data-slot="aui_edit-composer-root"]'
const INTERACTIVE = `button, a, input, textarea, select, label, summary, [contenteditable], [role="button"], [role="menu"], [role="dialog"], ${MESSAGE}, [data-slot="composer-root"], [data-slot="composer-dock"], [data-slot="composer-surface"], [data-slot="composer-status-stack"], [data-slot="composer-completion-drawer"], [data-slot="composer-attachments"], [data-slot="composer-rich-input"]`
const MAX_SURFACES = 4

function createBackdrops(onError, onPress) {
  const entries = new Map() // surface -> entry
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
  const start = performance.now()
  let look = null
  let day = 0
  let raf = 0
  let last = 0
  let failed = false
  let sound = null
  let soundOn = false

  const clock = () => (performance.now() - start) / 1000

  const uniforms = () => ({ uDay: day, uScene: look.scene })

  const drawAll = (force = false) => {
    const now = clock()
    const dt = Math.min(0.1, now - last || 0.033)
    last = now
    const time = reduce.matches ? 37 : now + 400

    for (const e of entries.values()) {
      if (force || !reduce.matches || e.engine.settling(now) || e.dirty) {
        e.engine.draw(now, dt, time, uniforms())
        e.dirty = false
      }
    }
  }

  const loop = () => {
    raf = 0

    if (!look || entries.size === 0 || document.hidden) {
      return
    }

    const now = clock()
    // 30 fps is plenty for a coast this slow.
    if (now - last >= 1 / 31) {
      drawAll()
    }

    const still = reduce.matches && ![...entries.values()].some(e => e.engine.settling(now))

    if (!still) {
      raf = requestAnimationFrame(loop)
    }
  }

  const kick = () => {
    if (!raf && look && entries.size) {
      raf = requestAnimationFrame(loop)
    }
  }

  const attach = surface => {
    const canvas = document.createElement('canvas')
    canvas.dataset.neonCoast = VERSION
    canvas.setAttribute('aria-hidden', 'true')
    Object.assign(canvas.style, {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
      zIndex: '-1',
      pointerEvents: 'none',
      display: 'block'
    })

    let engine

    try {
      engine = makeEngine(canvas, FRAG)
    } catch (err) {
      failed = true
      onError(err)

      return null
    }

    if (!engine) {
      failed = true
      onError(new Error('WebGL2 is not available'))

      return null
    }

    surface.prepend(canvas)

    const entry = { canvas, engine, dirty: true }

    const fit = () => {
      const r = surface.getBoundingClientRect()
      engine.resize(r.width, r.height, Math.min(window.devicePixelRatio || 1, 1.5))
      entry.dirty = true
      kick()
      if (reduce.matches) {
        drawAll(true)
      }
    }

    const local = ev => {
      const r = surface.getBoundingClientRect()

      return [ev.clientX - r.left, r.bottom - ev.clientY]
    }

    const onMove = ev => {
      const [x, y] = local(ev)
      engine.hover(x, y, !!ev.target?.closest?.(MESSAGE))
      kick()
    }

    const onLeave = () => {
      engine.leave()
      kick()
    }

    const onDown = ev => {
      if (ev.button !== 0 || ev.target?.closest?.(INTERACTIVE)) {
        return
      }

      const [x, y] = local(ev)
      engine.press(x, y, clock())
      onPress?.({ day, reduced: reduce.matches })
      sound?.resume()
      sound?.click()
      kick()
    }

    const ro = new ResizeObserver(fit)
    ro.observe(surface)
    surface.addEventListener('pointermove', onMove, { passive: true })
    surface.addEventListener('pointerleave', onLeave, { passive: true })
    surface.addEventListener('pointerdown', onDown, { passive: true })
    fit()

    entry.dispose = () => {
      ro.disconnect()
      surface.removeEventListener('pointermove', onMove)
      surface.removeEventListener('pointerleave', onLeave)
      surface.removeEventListener('pointerdown', onDown)
      engine.destroy()
      canvas.remove()
    }

    return entry
  }

  const teardown = () => {
    for (const e of entries.values()) {
      e.dispose()
    }

    entries.clear()
  }

  const setSound = on => {
    soundOn = on
    const want = look ? look.sound : null

    if (sound && (!on || !look || sound.kind !== want)) {
      sound.close()
      sound = null
    }

    if (on && look && !sound) {
      sound = makeSound(want)
    }
  }

  const sync = () => {
    const root = document.documentElement
    const next = LOOKS[root.dataset.hermesTheme] || null
    const nextDay = root.dataset.hermesMode === 'light' ? 1 : 0

    if (!next) {
      if (look) {
        look = null
        teardown()
        sound?.close()
        sound = null
      }

      return
    }

    const changed = next !== look || nextDay !== day
    look = next
    day = nextDay

    if (failed) {
      return
    }

    for (const [surface, e] of entries) {
      if (!surface.isConnected || !e.canvas.isConnected) {
        e.dispose()
        entries.delete(surface)
      }
    }

    const surfaces = [...document.querySelectorAll('[data-chat-surface]')].slice(0, MAX_SURFACES)

    for (const surface of surfaces) {
      if (!entries.has(surface)) {
        const entry = attach(surface)

        if (entry) {
          entries.set(surface, entry)
        }
      }
    }

    if (changed) {
      for (const e of entries.values()) {
        e.dirty = true
      }

      if (soundOn) {
        setSound(true)
      }
      drawAll(true)
    }

    kick()
  }

  const onVisible = () => kick()
  const onMotion = () => {
    drawAll(true)
    kick()
  }

  document.addEventListener('visibilitychange', onVisible)
  reduce.addEventListener?.('change', onMotion)
  const timer = setInterval(sync, 500)
  sync()

  return {
    active: () => !!look,
    setSound,
    dispose() {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      reduce.removeEventListener?.('change', onMotion)
      cancelAnimationFrame(raf)
      teardown()
      sound?.close()
      sound = null
    }
  }
}

// ── Patrol lights over the whole window ────────────────────────────────────
//
// The backdrop alone can't light the cards and sidebar, so a click also
// washes the whole window: a light layer over everything that takes no
// pointer input. Red from the lower left, blue from the lower right, as if
// the car were behind you. Soft fades, about 1.3 swaps a second, gone in
// about three seconds; one soft pulse with Reduce Motion.

let lightsLayer = null

function patrolLights({ day, reduced }) {
  if (!lightsLayer || !lightsLayer.isConnected) {
    lightsLayer = document.createElement('div')
    lightsLayer.setAttribute('aria-hidden', 'true')
    lightsLayer.dataset.neonCoastLights = VERSION
    Object.assign(lightsLayer.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '2147483000' })
    const wash = (side, rgb) => {
      const el = document.createElement('div')
      Object.assign(el.style, {
        position: 'absolute',
        inset: '0',
        opacity: '0',
        background: `radial-gradient(130% 110% at ${side} 115%, rgba(${rgb}, 0.9) 0%, rgba(${rgb}, 0.35) 38%, transparent 72%)`
      })
      lightsLayer.appendChild(el)
      return el
    }
    lightsLayer._red = wash('0%', '255, 30, 50')
    lightsLayer._blue = wash('100%', '40, 90, 255')
    document.body.appendChild(lightsLayer)
  }

  // Light adds to a dark room; on a bright page it can only tint.
  lightsLayer.style.mixBlendMode = day ? 'multiply' : 'screen'
  const peak = day ? 0.16 : 0.38
  const { _red: red, _blue: blue } = lightsLayer
  const opts = { duration: reduced ? 1400 : 3000, easing: 'ease-in-out', fill: 'forwards' }

  red.getAnimations().forEach(a => a.cancel())
  blue.getAnimations().forEach(a => a.cancel())

  if (reduced) {
    red.animate([{ opacity: 0 }, { opacity: peak * 0.6 }, { opacity: 0 }], opts)
    blue.animate([{ opacity: 0 }, { opacity: peak * 0.6 }, { opacity: 0 }], opts)

    return
  }

  // Four slow swaps, red leading, easing out at the end.
  const envelope = [0, 0.9, 1, 0.9, 0.7, 0.45, 0.2, 0]
  red.animate(envelope.map((e, i) => ({ opacity: peak * e * (i % 2 ? 1 : 0.15) })), opts)
  blue.animate(envelope.map((e, i) => ({ opacity: peak * e * (i % 2 ? 0.15 : 1) })), opts)
}

function removePatrolLights() {
  lightsLayer?.remove()
  lightsLayer = null
}

// ── Titlebar control: the speaker, and the light/dark half of a look switch ─

const $pendingMode = atom(null)
const $soundOn = atom(false)
let backdrops = null
let storage = null

function TitlebarControl() {
  const { themeName, setMode } = useTheme()
  const pending = useValue($pendingMode)
  const soundOn = useValue($soundOn)
  const active = !!LOOKS[themeName]

  useEffect(() => {
    if (pending && active) {
      setMode(pending)
      $pendingMode.set(null)
    }
  }, [pending, active, setMode])

  if (!active) {
    return null
  }

  const toggle = () => {
    const next = !$soundOn.get()
    $soundOn.set(next)
    storage?.set('sound', next)
    backdrops?.setSound(next)
  }

  return jsx(Tip, {
    label: soundOn ? 'Neon Coast: sound on' : 'Neon Coast: sound off',
    children: jsx('button', {
      type: 'button',
      'aria-label': soundOn ? 'Turn Neon Coast sound off' : 'Turn Neon Coast sound on',
      'aria-pressed': soundOn,
      className: 'inline-flex size-7 items-center justify-center rounded-md text-(--ui-text-tertiary) transition-colors hover:bg-(--chrome-action-hover) hover:text-foreground',
      onClick: toggle,
      children: jsx(Codicon, { name: soundOn ? 'unmute' : 'mute' })
    })
  })
}

const PALETTE_LOOKS = [
  ['night', 'Neon night', 'neon-coast', 'dark'],
  ['day', 'Daylight beach', 'neon-coast', 'light'],
  ['coast-auto', 'Coast, following the system', 'neon-coast', 'system'],
  ['golden', 'Golden hour', 'neon-coast-sunset', 'light'],
  ['dusk', 'Dusk', 'neon-coast-sunset', 'dark'],
  ['sunset-auto', 'Sunset, following the system', 'neon-coast-sunset', 'system']
]

export default {
  id: ID,
  name: 'Neon Coast',
  register(ctx) {
    storage = ctx.storage

    for (const theme of THEMES) {
      ctx.register({ id: theme.name, area: THEMES_AREA, data: theme })
    }

    backdrops = createBackdrops(err => {
      host.notify?.({ kind: 'error', message: `Neon Coast could not start its backdrop: ${err?.message || err}` })
    }, patrolLights)
    ctx.onDispose(() => {
      backdrops?.dispose()
      backdrops = null
      removePatrolLights()
    })

    Promise.resolve(ctx.storage.get('sound')).then(on => {
      if (on) {
        $soundOn.set(true)
        backdrops?.setSound(true)
      }
    })

    ctx.register({ id: 'control', area: TITLEBAR_AREAS.right, order: 902, render: () => jsx(TitlebarControl, {}) })

    for (const [id, label, theme, mode] of PALETTE_LOOKS) {
      ctx.register({
        id: `look-${id}`,
        area: PALETTE_AREA,
        data: {
          id: `look-${id}`,
          label: `Neon Coast: ${label}`,
          keywords: ['neon coast', 'theme', 'miami', 'florida', 'beach', 'sunset', 'neon', 'look', id],
          run: () => {
            if (!requestTheme(theme)) {
              host.notify?.({ kind: 'error', message: `Neon Coast: the ${theme} theme is not registered.` })

              return
            }

            $pendingMode.set(mode)
          }
        }
      })
    }
  }
}
