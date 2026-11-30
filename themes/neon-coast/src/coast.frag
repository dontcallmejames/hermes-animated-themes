#version 300 es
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
