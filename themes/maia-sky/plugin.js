/**
 * Maia Sky for Hermes Desktop.
 *
 * A living backdrop for Maia, eldest of the Pleiades: a slow starfield over
 * deep navy with her sisters in the upper right, Maia's own star touched with
 * gold, and constellation lines that draw themselves, hold and fade. Hover
 * brings up the hidden star chart around the pointer; a click on the
 * background sends a ripple of light and a shooting star.
 *
 * Two themes, each with a light and a dark face, so the app's own
 * Light / Dark / System switch picks the look:
 *   maia            the observatory (light)  / celestial (dark)
 *   maia-astrolabe  parchment (light)        / brass at night (dark)
 *
 * Plain ESM, loaded uncompiled. Built from src/ by build.py, which inlines
 * the shader. Edit src/, not plugin.js.
 */

import { Codicon, host, PALETTE_AREA, requestTheme, THEMES_AREA, TITLEBAR_AREAS, Tip, useTheme, atom, useValue } from '@hermes/plugin-sdk'
import { useEffect } from 'react'
import { jsx } from 'react/jsx-runtime'

const ID = 'maia-sky'
const VERSION = '0.2.0'

// ENGINE-BEGIN
const FRAG = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uSize;
// The reading column, in CSS px of this canvas: centre x and width.
uniform vec2 uFocus;
uniform float uDpr;
uniform float uTime;
uniform vec3 uHover;
uniform float uOver;
uniform vec4 uPress[4];
uniform float uDay;
uniform float uLook;
out vec4 outColor;

const float TAU = 6.28318530718;
const vec3 GOLD = vec3(0.86, 0.71, 0.40);
const vec3 GOLD_INK = vec3(0.62, 0.47, 0.18);
const vec3 BLUE_INK = vec3(0.12, 0.18, 0.36);
const vec3 BRASS = vec3(0.80, 0.64, 0.34);
const vec3 SEPIA_INK = vec3(0.36, 0.26, 0.13);

// The Pleiades, roughly as they sit on the sky: x, y in arcminutes from
// Alcyone, and a brightness. Index 4 is Maia.
const vec3 PL[9] = vec3[9](
  vec3(0.0, 0.0, 1.0),     // Alcyone
  vec3(-30.0, -3.0, 0.78), // Atlas
  vec3(-31.0, 5.0, 0.46),  // Pleione
  vec3(40.0, 10.0, 0.74),  // Electra
  vec3(27.0, 23.0, 0.7),   // Maia
  vec3(23.0, -12.0, 0.66), // Merope
  vec3(41.0, 33.0, 0.56),  // Taygeta
  vec3(49.0, 20.0, 0.44),  // Celaeno
  vec3(43.0, 41.0, 0.36)   // Asterope
);
const ivec2 PL_LINKS[7] = ivec2[7](ivec2(0, 1), ivec2(0, 4), ivec2(0, 5), ivec2(4, 3), ivec2(3, 7), ivec2(4, 6), ivec2(5, 3));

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

float segT(vec2 q, vec2 a, vec2 b, out float t) {
  vec2 pa = q - a;
  vec2 ba = b - a;
  t = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * t);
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
  for (int i = 0; i < 4; i++) {
    s += a * vnoise(p);
    p = p * 2.03 + 17.1;
    a *= 0.5;
  }
  return s;
}

// An engraved line dist px away, about a pixel wide.
float line(float dist) {
  return sst(0.95, 0.15, dist);
}

// The star living in cell cc of a layer: position, magnitude, whether it exists.
vec4 starAt(vec2 cc, float cs, float layer, float keep) {
  float h = hash(cc.x, cc.y, layer);
  vec2 pos = (cc + 0.15 + 0.7 * vec2(hash(cc.x, cc.y, layer + 11.0), hash(cc.x, cc.y, layer + 23.0))) * cs;
  float m = hash(cc.x, cc.y, layer + 31.0);
  return vec4(pos, m * m * m, step(h, keep));
}

// A drifting layer of stars, one at most per cell. Twinkles slowly — never
// faster than about a third of a cycle a second. warm collects how gold
// the light here is.
float starLayer(vec2 q, float cs, float layer, float keep, float rad, float now, float px, out float warm) {
  vec2 c = floor(q / cs);
  float total = 0.0;
  warm = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 cc = c + vec2(float(i), float(j));
      vec4 s = starAt(cc, cs, layer, keep);
      if (s.w < 0.5) continue;
      vec2 dd = abs(q - s.xy);
      float d = length(dd);
      float r = max(rad * (0.55 + 1.5 * s.z), px * 0.9);
      float tw = 0.78 + 0.22 * sin(now * (0.5 + 1.5 * hash(cc.x, cc.y, layer + 41.0)) + TAU * hash(cc.x, cc.y, layer + 53.0));
      float core = exp(-d * d / (r * r));
      float halo = exp(-d / (r * 3.5)) * 0.18 * s.z;
      float spikes = 0.0;
      if (s.z > 0.5) {
        spikes = (exp(-dd.x / 0.55) * exp(-dd.y / (r * 6.0)) + exp(-dd.y / 0.55) * exp(-dd.x / (r * 6.0))) * (s.z - 0.5) * 1.4;
      }
      float v = (core * (0.3 + 0.9 * s.z) + halo + spikes) * tw;
      total += v;
      warm += v * step(0.72, hash(cc.x, cc.y, layer + 61.0));
    }
  }
  return total;
}

// Constellation lines on the far layer: now and then a line draws itself
// from one star to a neighbour, holds, and fades. The pointer shows every
// line near it, the whole hidden chart.
float links(vec2 q, float cs, float layer, float keep, float now, float reveal) {
  vec2 c = floor(q / cs);
  float acc = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 a = c + vec2(float(i), float(j));
      vec4 A = starAt(a, cs, layer, keep);
      if (A.w < 0.5) continue;
      float hl = hash(a.x, a.y, layer + 71.0);
      vec2 off = hl < 0.35 ? vec2(1.0, 0.0) : (hl < 0.7 ? vec2(0.0, 1.0) : (hl < 0.85 ? vec2(1.0, 1.0) : vec2(1.0, -1.0)));
      vec4 B = starAt(a + off, cs, layer, keep);
      if (B.w < 0.5 || A.z < 0.08 || B.z < 0.08) continue;
      float t;
      float d = segT(q, A.xy, B.xy, t);
      float period = 16.0 + 14.0 * hash(a.x, a.y, layer + 73.0);
      float u = mod(now + period * hash(a.x, a.y, layer + 79.0), period);
      float on = step(hash(a.x, a.y, layer + 83.0), 0.42);
      float drawn = sst(0.0, 3.5, u);
      float alpha = on * sst(0.0, 0.6, u) * (1.0 - sst(8.0, 11.0, u)) * step(t, drawn);
      float gap = sst(3.0, 7.0, length(q - A.xy)) * sst(3.0, 7.0, length(q - B.xy));
      acc = max(acc, line(d) * gap * max(alpha * 0.6, reveal * 0.55));
    }
  }
  return acc;
}

// Maia and her sisters. Returns the starlight; gold the share that is
// Maia's own; lines the faint asterism joining them.
float pleiades(vec2 q, vec2 center, float scale, float now, float reveal, out float gold, out float lines) {
  float total = 0.0;
  gold = 0.0;
  lines = 0.0;
  for (int i = 0; i < 9; i++) {
    vec2 p = center + PL[i].xy * scale;
    float m = PL[i].z;
    vec2 dd = abs(q - p);
    float d = length(dd);
    float r = 1.1 + 2.0 * m;
    float tw = 0.88 + 0.12 * sin(now * (0.4 + 0.1 * float(i)) + float(i) * 1.7);
    float core = exp(-d * d / (r * r));
    float halo = exp(-d / (r * 4.0)) * 0.3 * m;
    float spikes = (exp(-dd.x / 0.6) * exp(-dd.y / (r * 7.0)) + exp(-dd.y / 0.6) * exp(-dd.x / (r * 7.0))) * m * 0.9;
    float v = (core * (0.5 + m) + halo + spikes) * tw;
    total += v;
    if (i == 4) {
      gold += v;
    }
  }
  for (int k = 0; k < 7; k++) {
    vec2 a = center + PL[PL_LINKS[k].x].xy * scale;
    vec2 b = center + PL[PL_LINKS[k].y].xy * scale;
    float t;
    float d = segT(q, a, b, t);
    float gap = sst(5.0, 9.0, length(q - a)) * sst(5.0, 9.0, length(q - b));
    lines = max(lines, line(d) * gap);
  }
  lines *= 0.22 + 0.5 * reveal;
  return total;
}

// A polar star chart: circles of declination and hour lines about a pole
// just above the window.
float graticule(vec2 q) {
  vec2 P = vec2(uSize.x * 0.5, uSize.y * 1.55);
  vec2 r = q - P;
  float d = length(r);
  float ringD = abs(fract(d / 72.0 + 0.5) - 0.5) * 72.0;
  float a = atan(r.x, -r.y);
  float stepA = TAU / 72.0;
  float lineD = abs(fract(a / stepA + 0.5) - 0.5) * stepA * d;
  return max(line(ringD), line(lineD));
}

// A shooting star launched by a press, falling away down and to the left.
float meteor(vec2 q, vec4 pr) {
  float age = pr.z;
  if (pr.w < 0.5 || age > 1.2) return 0.0;
  float ang = 3.6 + 0.9 * hash(pr.x, pr.y, 13.0);
  vec2 dir = vec2(cos(ang), sin(ang));
  float travel = 40.0 + 640.0 * age;
  vec2 head = pr.xy + dir * travel;
  vec2 tail = head - dir * min(180.0, travel);
  float t;
  float d = segT(q, tail, head, t);
  float fade = 1.0 - sst(0.55, 1.1, age);
  return (sst(1.6, 0.2, d) * t * t * 1.3 + exp(-length(q - head) / 3.0)) * fade;
}

vec2 rot(vec2 v, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * v.x - s * v.y, s * v.x + c * v.y);
}

// The astrolabe's engraving at q: x the always-visible lines, y the fine
// detail the pointer brings up.
vec2 astrolabe(vec2 q, float now) {
  vec2 C = uSize * 0.5;
  float R = 0.42 * max(uSize.x, uSize.y);
  vec2 r = q - C;
  float d = length(r);
  float a = atan(r.y, r.x);
  float eng = 0.0;
  float fine = 0.0;

  // The limb: rings, five-degree ticks, single degrees on hover, 24 hours.
  eng = max(eng, line(abs(d - R)));
  eng = max(eng, line(abs(d - R * 0.965)));
  eng = max(eng, line(abs(d - R * 0.93)) * 0.8);
  eng = max(eng, line(abs(d - R * 0.9)));
  float deg = TAU / 360.0;
  float five = abs(fract(a / (deg * 5.0) + 0.5) - 0.5) * deg * 5.0 * d;
  float one = abs(fract(a / deg + 0.5) - 0.5) * deg * d;
  eng = max(eng, line(five) * step(R * 0.965, d) * step(d, R));
  fine = max(fine, line(one) * step(R * 0.982, d) * step(d, R));
  float hr = TAU / 24.0;
  float hours = abs(fract(a / hr + 0.5) - 0.5) * hr * d;
  eng = max(eng, line(hours) * step(R * 0.9, d) * step(d, R * 0.93));

  // The plate: tropics and equator, and the almucantars for latitude 40.
  float rCap = R * 0.86;
  float rEq = R * 0.56;
  float rCan = R * 0.34;
  eng = max(eng, line(abs(d - rCap)));
  eng = max(eng, line(abs(d - rEq)) * 0.7);
  eng = max(eng, line(abs(d - rCan)) * 0.7);
  float sphi = sin(0.698);
  float cphi = cos(0.698);
  for (int k = 0; k < 9; k++) {
    float h = float(k) * 0.1745;
    float s = sphi + sin(h);
    float yc = rEq * cphi / s;
    float rc = rEq * cos(h) / s;
    float dd = abs(length(r - vec2(0.0, yc)) - rc);
    float w = k == 0 ? 0.9 : 0.45;
    float inside = step(d, rCap);
    if (k == 0) {
      eng = max(eng, line(dd) * w * inside);
    } else {
      fine = max(fine, line(dd) * inside);
      eng = max(eng, line(dd) * w * 0.5 * inside);
    }
  }

  // The rete turns slowly over the plate: the ecliptic ring and the star
  // pointers riding on it.
  float th = now * 0.018;
  vec2 ecC = rot(vec2(0.0, (rCap - rCan) * 0.5), th);
  float eR = (rCap + rCan) * 0.5;
  float de = length(r - ecC);
  eng = max(eng, line(abs(de - eR)));
  eng = max(eng, line(abs(de - eR * 0.94)) * 0.8);
  float zod = TAU / 72.0;
  float ea = atan((r - ecC).y, (r - ecC).x) - th;
  float zt = abs(fract(ea / zod + 0.5) - 0.5) * zod * de;
  eng = max(eng, line(zt) * step(eR * 0.94, de) * step(de, eR) * 0.8);
  for (int i = 0; i < 11; i++) {
    float fi = float(i);
    float ang = TAU * hash(fi, 1.0, 7.0) + th;
    float rad = mix(0.3, 0.9, hash(fi, 2.0, 7.0)) * R;
    vec2 tip = C + rad * vec2(cos(ang), sin(ang));
    float bend = ang + 1.4 * (hash(fi, 3.0, 7.0) - 0.5) + 3.14159;
    vec2 base = tip + 22.0 * vec2(cos(bend), sin(bend));
    float t;
    float sd = segT(q, base, tip, t);
    float flame = sst(0.8, -0.2, sd - mix(1.5, 0.25, t * t));
    eng = max(eng, flame);
    eng = max(eng, line(abs(length(q - tip) - 2.4)));
  }

  // The rule turns the other way, and the pin at the centre.
  vec2 u = vec2(cos(-now * 0.03 + 1.0), sin(-now * 0.03 + 1.0));
  float perp = abs(r.x * u.y - r.y * u.x);
  float onRule = step(d, R * 0.965);
  eng = max(eng, line(abs(perp - 3.0)) * onRule);
  eng = max(eng, line(abs(d - 5.0)));
  eng = max(eng, line(abs(d - 9.0)) * 0.8);

  return vec2(eng, fine);
}

void main() {
  vec2 point = gl_FragCoord.xy / uDpr;
  vec2 uv = point / uSize;
  float px = 1.0 / uDpr;
  float now = uTime;
  float day = uDay;

  // A press: one ripple of light out from the point, bending what it passes,
  // and a shooting star.
  vec2 q = point;
  float ring = 0.0;
  float met = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 pr = uPress[i];
    if (pr.w < 0.5) continue;
    float t = clamp(pr.z / 1.1, 0.0, 1.0);
    vec2 rel = point - pr.xy;
    float d = length(rel);
    float reach = 20.0 + 480.0 * (1.0 - (1.0 - t) * (1.0 - t));
    float off = (d - reach) / 7.0;
    float crest = exp(-off * off) * (1.0 - t);
    q += (rel / max(d, 0.001)) * crest * 9.0;
    ring = max(ring, crest);
    met = max(met, meteor(point, pr));
  }

  float reveal = sst(210.0, 0.0, length(point - uHover.xy)) * uHover.z * (1.0 - 0.5 * uOver);
  float middle = 1.0 - 0.42 * sst(0.3, 0.1, abs(point.x - uFocus.x) / max(uFocus.y, 1.0));
  float edge = sst(1.3, 0.3, length((uv - 0.5) * vec2(1.0, 1.3)));
  float grain = hash(floor(point.x / 1.3), floor(point.y / 1.3), 77.0) - 0.5;

  // Stars, shared by both looks.
  float w1;
  float w2;
  float w3;
  vec2 drift1 = vec2(now * 1.1, now * 0.35);
  vec2 drift2 = vec2(now * 2.2, now * 0.7);
  vec2 drift3 = vec2(now * 3.6, now * 1.15);
  float s1 = starLayer(q + drift1, 120.0, 2.0, 0.62, 1.35, now, px, w1);
  float s2 = starLayer(q + drift2, 64.0, 5.0, 0.55, 0.95, now, px, w2);
  float s3 = starLayer(q + drift3, 34.0, 9.0, 0.36 + 0.3 * reveal, 0.7, now, px, w3) * (0.5 + 0.7 * reveal);
  float starsI = s1 + s2 + s3;
  float warm = (w1 + w2 + w3) / max(starsI, 0.0001);

  vec3 c;

  if (uLook < 0.5) {
    // Celestial by night, the observatory by day.
    float L = links(q + drift1, 120.0, 2.0, 0.62, now, reveal);
    float maiaGold;
    float plLines;
    float scale = clamp(min(uSize.x, uSize.y) / 480.0, 1.2, 2.4);
    vec2 plC = uSize * vec2(0.82, 0.8);
    float pl = pleiades(q, plC, scale, now, reveal, maiaGold, plLines);
    float grat = graticule(q);

    // Night: deep navy, a slow nebula, starlight, gold lines.
    vec3 bg = mix(vec3(0.012, 0.02, 0.05), vec3(0.03, 0.045, 0.11), uv.y);
    float n = fbm(q / 420.0 + vec2(now * 0.004, 0.0));
    float n2 = fbm(q / 170.0 + 3.1);
    bg += vec3(0.07, 0.05, 0.14) * pow(n, 2.2) * 1.2 + vec3(0.02, 0.05, 0.09) * pow(n2, 3.0) * 0.8;
    float plHaze = exp(-pow(length(q - plC - vec2(10.0, 12.0) * scale) / (70.0 * scale), 2.0));
    bg += vec3(0.05, 0.08, 0.17) * plHaze * (0.6 + 0.4 * fbm(q / 60.0));
    vec3 starCol = mix(vec3(0.74, 0.81, 1.0), vec3(1.0, 0.88, 0.66), warm);
    vec3 plCol = mix(vec3(0.78, 0.86, 1.0), vec3(1.0, 0.84, 0.52), maiaGold / max(pl, 0.0001));
    vec3 night = bg;
    night += starCol * starsI * middle;
    night += plCol * pl;
    night += GOLD * (L * 0.8 * middle + plLines + grat * (0.022 + 0.35 * reveal)) + vec3(1.0, 0.86, 0.55) * ring * 0.4;
    night += vec3(1.0, 0.95, 0.85) * met;
    night *= mix(0.6, 1.0, edge);
    night = 1.0 - exp(-night * 1.15);

    // Day: a vellum star chart, ink-blue stars, gold rules.
    vec3 page = vec3(0.953, 0.937, 0.894) * (1.0 + grain * 0.035) * (1.0 - 0.04 * (1.0 - edge));
    page -= vec3(0.02, 0.025, 0.03) * fbm(q / 300.0);
    float ink = clamp((starsI * 0.75 + pl * 0.9) * mix(0.55, 1.0, middle), 0.0, 1.0);
    vec3 chart = mix(page, BLUE_INK, ink * 0.85);
    chart = mix(chart, GOLD_INK, clamp(L * 0.7 * middle + plLines * 1.2 + grat * (0.09 + 0.35 * reveal) + ring * 0.3, 0.0, 1.0));
    chart = mix(chart, vec3(0.62, 0.42, 0.12), clamp(maiaGold * 0.8, 0.0, 1.0));
    chart = mix(chart, BLUE_INK, clamp(met * 0.8, 0.0, 1.0));

    c = mix(night, chart, day);
  } else {
    // The astrolabe: engraved brass by night, sepia on parchment by day.
    vec2 e = astrolabe(q, now);
    float ink = clamp((e.x * (0.42 + 0.45 * reveal) + e.y * reveal * 0.75) * middle, 0.0, 1.0);

    vec3 bg = mix(vec3(0.035, 0.04, 0.06), vec3(0.06, 0.068, 0.095), uv.y);
    bg += vec3(0.05, 0.04, 0.03) * pow(fbm(q / 380.0 + vec2(now * 0.003, 0.0)), 2.0);
    vec3 night = bg + vec3(0.8, 0.84, 1.0) * starsI * 0.55 * middle;
    night = mix(night, BRASS, ink * 0.9);
    night += BRASS * ink * 0.12;
    night += BRASS * ring * 0.3;
    night += vec3(1.0, 0.92, 0.75) * met;
    night *= mix(0.62, 1.0, edge);
    night = 1.0 - exp(-night * 1.15);

    vec3 page = vec3(0.937, 0.902, 0.824) * (1.0 + grain * 0.045) * (1.0 - 0.05 * (1.0 - edge));
    page -= vec3(0.05, 0.05, 0.06) * pow(fbm(q / 260.0), 2.0);
    vec3 sheet = mix(page, SEPIA_INK, clamp(starsI * 0.35 * middle, 0.0, 0.5));
    sheet = mix(sheet, SEPIA_INK, ink * 0.85);
    sheet = mix(sheet, SEPIA_INK, clamp(ring * 0.3 + met * 0.8, 0.0, 1.0));

    c = mix(night, sheet, day);
  }

  outColor = vec4(c, 1.0);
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

  const st = { w: 1, h: 1, dpr: 1, hx: -1e5, hy: -1e5, presence: 0, target: 0, over: 0, presses: [], fx: null, fw: null }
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
    /** The reading column (CSS px from the left, and its width); null for the whole canvas. */
    focus(cx, width) {
      st.fx = cx
      st.fw = width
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
      gl.uniform2f(u('uFocus'), st.fx ?? st.w / 2, st.fw ?? st.w)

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
  maia: { look: 0, sound: 'sky' },
  'maia-astrolabe': { look: 1, sound: 'astrolabe' }
}

const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif'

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

// Midnight navy, antique gold, silver starlight — Maia's own colours.
const CELESTIAL = palette({
  bg: '#070b1a', surface1: '#0c1226', surface2: '#101833', surface3: '#16203d', sidebar: '#050816',
  text: '#e8e4d8', secondary: '#c9cee0', muted: '#9aa3bd',
  accent: '#d4af5f', onAccent: '#070b1a', danger: '#e0605a',
  border: '#243052', userBg: '#141d3a', userBorder: '#3a4a7a'
})

const OBSERVATORY = palette({
  bg: '#f3efe4', surface1: '#ebe5d6', surface2: '#faf7ef', surface3: '#e6dfcd', sidebar: '#ece6d7',
  text: '#1c2440', secondary: '#2c3452', muted: '#5b6178',
  accent: '#8a6a24', onAccent: '#faf7ef', danger: '#b3403a',
  border: '#d6cdb6', userBg: '#e8e6f0', userBorder: '#b9bfd6'
})

const PARCHMENT = palette({
  bg: '#efe6d2', surface1: '#e7dcc4', surface2: '#f6efdf', surface3: '#e2d5b9', sidebar: '#e8dec6',
  text: '#2b2216', secondary: '#4a3c28', muted: '#6b5c44',
  accent: '#7a5a1e', onAccent: '#f6efdf', danger: '#a5452f',
  border: '#d2c29f', userBg: '#e9e0c8', userBorder: '#c4ae80'
})

const BRASS = palette({
  bg: '#0f1219', surface1: '#151a24', surface2: '#1a202c', surface3: '#222a38', sidebar: '#0b0e14',
  text: '#e6dcc6', secondary: '#cbbfa5', muted: '#a1977f',
  accent: '#c9a35a', onAccent: '#0f1219', danger: '#d9776c',
  border: '#2c3444', userBg: '#1d222c', userBorder: '#5a4a2a'
})

const scope = name => `:root[data-hermes-theme="${name}"]`
const classic = name => `:root:not([data-shell='portal'])[data-hermes-theme="${name}"]`

// ── The redesigned shell ("portal") ─────────────────────────────────────────
//
// The redesign builds every surface from a few primitives: one tint mixed into each veil and panel
// (--portal-raw-blue), the accent its buttons and selections wear, and the ink. A native theme
// re-points those and swaps the window artwork for this plugin's scene: the canvas sits behind the
// whole window and the redesign's own veils lie over it. Messages, cards and controls stay the
// redesign's own; the card styling above is classic's. `:root:root` outranks the artwork and
// accent rules (data-artwork-*, data-portal-accent), so the theme owns the look while it is on.
const portal = name => `:root:root[data-shell='portal'][data-hermes-theme="${name}"]`

/** One face of a theme in the redesign. Veil strengths are percentages of the ground. */
const portalFace = (name, mode, f) => {
  const sel = `${portal(name)}[data-hermes-mode="${mode}"]`
  const veil = a => `color-mix(in srgb, ${f.ground} ${a}%, transparent)`

  return `
${sel} {
  --portal-raw-blue: ${f.tint};
  --portal-raw-blue-ink-dark: ${f.inkDark};
  --portal-raw-accent: ${f.accent};
  --portal-raw-accent-on: ${f.on};
  --portal-raw-accent-ink-light: ${f.inkLight};
  --portal-raw-accent-ink-dark: ${f.inkDark};
  --portal-raw-elevated-dark: ${f.raised};
  --portal-raw-elevated-light: ${f.raised};
  --portal-skin-window: ${f.ground};
  --portal-surface-canvas: ${f.ground};
  --portal-surface-stage: ${f.ground};
  --portal-sidebar-background: ${f.raised};
  --portal-page-background: ${veil(f.stage - 22)};
  --portal-surface-stage-veil: ${veil(f.stage - 8)};
  --portal-surface-stage-veil-conversation: ${veil(f.stage - 22)};
  --theme-frost-fill: ${veil(f.stage + 10)};
  --theme-frost-edge: color-mix(in srgb, ${f.accent} 14%, transparent);
  --portal-sidebar-panel-background: ${veil(f.panel)};
  --portal-composer-fill: ${f.composer};
  --portal-font-display: ${f.display};
  --artwork-paint: linear-gradient(transparent);
  --artwork-panel-noise: linear-gradient(transparent);
  --artwork-stage-noise: linear-gradient(transparent);
  background-color: ${f.ground};
}`
}

/** Both faces, plus the painters made clear so the scene behind the window shows through. */
const portalLayer = (name, faces) => `
${portalFace(name, 'dark', faces.dark)}
${portalFace(name, 'light', faces.light)}
${portal(name)} :is([data-contrib-shell], [data-slot='sidebar-wrapper'], [data-overlay-surface][data-page-surface], [data-slot='page-toolbar'],
  [data-overlay-surface][data-page-surface] [data-glass-raised], [data-slot='aui_sticky-prompt-edge']) {
  background-color: transparent;
}
${portal(name)} [data-slot='composer-dock'][data-redesigned-composer]::before { background: none; }
/* Frosted cards: each reply and each prompt sits on its own frosted card, so the scene shows between
   and around messages but never behind the words. The sidebar and pages are frosted panels. */
${portal(name)} [data-slot='aui_assistant-message-content'] {
  box-sizing: border-box;
  /* Inset 2px: the message root clips at exactly this box, and sub-pixel rounding ate the outline. */
  margin-inline: 2px;
  padding: 0.875rem 1.125rem;
  border-radius: 0.875rem;
  background: var(--theme-frost-fill);
  box-shadow: inset 0 0 0 1px var(--theme-frost-edge);
  -webkit-backdrop-filter: blur(16px) saturate(1.2);
  backdrop-filter: blur(16px) saturate(1.2);
}
${portal(name)} [data-slot='aui_user-bubble-actions'] {
  --portal-conversation-fill: var(--theme-frost-fill);
  margin-inline-end: 2px;
}
${portal(name)} [data-slot='aui_user-bubble-actions'] .composer-human-message {
  box-shadow: inset 0 0 0 1px var(--theme-frost-edge);
  -webkit-backdrop-filter: blur(16px) saturate(1.2);
  backdrop-filter: blur(16px) saturate(1.2);
}
${portal(name)} :is([data-slot='sidebar'], [data-overlay-surface][data-page-surface]) {
  -webkit-backdrop-filter: blur(var(--theme-frost, 18px)) saturate(1.2);
  backdrop-filter: blur(var(--theme-frost, 18px)) saturate(1.2);
}
/* Window Glass makes <body> the window's one painter, which would cover the scene: the scene is
   the window here, so body stands down while the theme is on. */
${portal(name)} body { background: transparent; }
`

/** The chat floor goes clear so the backdrop shows; raised cards keep a fill. */
const clearFloor = name => `
${scope(name)} [data-chat-surface] [data-slot="composer-bounds"] { background: transparent; }
${scope(name)} [data-chat-surface] { --ui-chat-surface-background: transparent; }
${scope(name)} [data-chat-surface] [data-glass-raised],
${scope(name)} [data-chat-surface] [data-glass-opaque] { --ui-chat-surface-background: var(--maia-floor); }
/* Hide the built-in statue backdrop (core Chat Backdrop setting) only under these themes. */
${scope(name)} [data-chat-surface] > div[aria-hidden]:has(> img[src*="filler-bg"]),
${scope(name)} [data-chat-surface] img[src*="filler-bg"] { display: none !important; }
`

/** Two gold corner marks, drawn as four thin gradient bars. */
const corners = (len, weight) => `
    linear-gradient(var(--maia-gold), var(--maia-gold)) top left / ${len}px ${weight}px no-repeat,
    linear-gradient(var(--maia-gold), var(--maia-gold)) top left / ${weight}px ${len}px no-repeat,
    linear-gradient(var(--maia-gold), var(--maia-gold)) bottom right / ${len}px ${weight}px no-repeat,
    linear-gradient(var(--maia-gold), var(--maia-gold)) bottom right / ${weight}px ${len}px no-repeat`

const messages = (name, { body, size, lineHeight, blur }) => `
${classic(name)} [data-slot="aui_assistant-message-content"] {
  position: relative;
  padding: 16px 22px 16px 20px;
  font-family: ${body};
  font-size: ${size};
  line-height: ${lineHeight};
  border: 1px solid var(--maia-rule);
  border-radius: 2px;
  box-shadow: 0 0 22px var(--maia-glow), inset 0 0 0 3px var(--maia-inset);
  background: ${corners(14, 1.25)}, var(--maia-panel);
  ${blur ? '-webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px);' : ''}
}
${classic(name)} [data-slot="aui_assistant-message-content"]::before {
  content: '\\2726';
  position: absolute;
  top: 5px;
  right: 8px;
  font-size: 9px;
  line-height: 1;
  color: var(--maia-gold);
  opacity: 0.85;
  pointer-events: none;
}
${classic(name)} [data-slot="aui_assistant-message-content"] :is(h1, h2, h3, h4) {
  font-family: ${SERIF};
  font-variant: small-caps;
  letter-spacing: 0.05em;
  color: var(--maia-gold);
}
${classic(name)} [data-slot="aui_user-message-text"]::before {
  content: '\\2726';
  color: var(--maia-gold);
  font-size: 0.8em;
  margin-right: 0.55em;
}
`

const SKY_CSS = `
${clearFloor('maia')}
${scope('maia')}[data-hermes-mode="dark"] { --maia-gold: #d4af5f; --maia-panel: rgba(9, 14, 32, 0.78); --maia-rule: #243052; --maia-glow: rgba(212, 175, 95, 0.08); --maia-inset: rgba(212, 175, 95, 0.04); --maia-floor: #070b1a; }
${scope('maia')}[data-hermes-mode="light"] { --maia-gold: #8a6a24; --maia-panel: rgba(250, 247, 239, 0.88); --maia-rule: #d6cdb6; --maia-glow: rgba(138, 106, 36, 0.06); --maia-inset: rgba(138, 106, 36, 0.04); --maia-floor: #f3efe4; }
${messages('maia', { body: 'inherit', size: '1em', lineHeight: 'inherit', blur: true })}
`

const ASTROLABE_CSS = `
${clearFloor('maia-astrolabe')}
${scope('maia-astrolabe')}[data-hermes-mode="dark"] { --maia-gold: #c9a35a; --maia-panel: rgba(21, 26, 36, 0.82); --maia-rule: #3a3428; --maia-glow: rgba(201, 163, 90, 0.07); --maia-inset: rgba(201, 163, 90, 0.05); --maia-floor: #0f1219; }
${scope('maia-astrolabe')}[data-hermes-mode="light"] { --maia-gold: #7a5a1e; --maia-panel: rgba(246, 239, 223, 0.9); --maia-rule: #d2c29f; --maia-glow: rgba(60, 40, 10, 0.06); --maia-inset: rgba(122, 90, 30, 0.05); --maia-floor: #efe6d2; }
${messages('maia-astrolabe', { body: SERIF, size: '1.06em', lineHeight: '1.6', blur: false })}
`

const THEMES = [
  {
    name: 'maia',
    label: 'Maia',
    description: 'Celestial by night, the observatory by day: the Pleiades, slow stars, gold lines',
    colors: OBSERVATORY,
    darkColors: CELESTIAL,
    customCSS: SKY_CSS
  },
  {
    name: 'maia-astrolabe',
    label: 'Maia Astrolabe',
    description: 'An engraved astrolabe turning slowly: brass at night, sepia on parchment by day',
    colors: PARCHMENT,
    darkColors: BRASS,
    customCSS: ASTROLABE_CSS
  }
]

const SERIF_FACE = { display: SERIF }
const FACES = {
  maia: {
    dark: { ...SERIF_FACE, ground: '#070b1a', tint: '#2b3f9c', accent: '#d4af5f', on: '#070b1a', inkLight: '#8a6a24', inkDark: '#e3c47e', raised: '#101833', composer: '#0d1430', stage: 60, panel: 84 },
    light: { ...SERIF_FACE, ground: '#f3efe4', tint: '#8a6a24', accent: '#8a6a24', on: '#faf7ef', inkLight: '#8a6a24', inkDark: '#e3c47e', raised: '#faf7ef', composer: '#fbf9f3', stage: 62, panel: 84 }
  },
  'maia-astrolabe': {
    dark: { ...SERIF_FACE, ground: '#0f1219', tint: '#6b5426', accent: '#c9a35a', on: '#0f1219', inkLight: '#7a5a1e', inkDark: '#dcbc7c', raised: '#1a202c', composer: '#171c27', stage: 60, panel: 86 },
    light: { ...SERIF_FACE, ground: '#efe6d2', tint: '#7a5a1e', accent: '#7a5a1e', on: '#f6efdf', inkLight: '#7a5a1e', inkDark: '#dcbc7c', raised: '#f6efdf', composer: '#f8f2e5', stage: 62, panel: 86 }
  }
}

for (const theme of THEMES) {
  theme.customCSS += portalLayer(theme.name, FACES[theme.name])
}

// ── Sound: off until switched on from the titlebar ─────────────────────────

const PENTA = [440, 493.88, 554.37, 659.25, 739.99, 880, 987.77, 1108.73, 1318.51]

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

  // A short, soft echo for the chimes.
  const echo = ac.createDelay(1)
  echo.delayTime.value = 0.32
  const echoGain = ac.createGain()
  echoGain.gain.value = 0.28
  echo.connect(echoGain)
  echoGain.connect(echo)
  echoGain.connect(master)

  const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
  const data = noise.getChannelData(0)

  for (let i = 0; i < data.length; i++) {
    data[i] = Math.random() * 2 - 1
  }

  const stops = []
  const timers = []

  const pad = (hz, gain, detune) => {
    const f = ac.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 650
    const g = ac.createGain()
    g.gain.value = gain
    const swell = ac.createOscillator()
    swell.frequency.value = 0.05 + Math.random() * 0.04
    const swellDepth = ac.createGain()
    swellDepth.gain.value = gain * 0.4
    swell.connect(swellDepth)
    swellDepth.connect(g.gain)
    f.connect(g)
    g.connect(master)
    swell.start()
    stops.push(() => swell.stop())

    for (const cents of [-detune, detune]) {
      const o = ac.createOscillator()
      o.type = 'sine'
      o.frequency.value = hz
      o.detune.value = cents
      o.connect(f)
      o.start()
      stops.push(() => o.stop())
    }
  }

  const chime = (hz, gain, release) => {
    const t = ac.currentTime
    const g = ac.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + release)
    g.connect(master)
    g.connect(echo)

    for (const [mult, amp] of [[1, 1], [2.76, 0.35], [5.4, 0.12]]) {
      const o = ac.createOscillator()
      o.type = 'sine'
      o.frequency.value = hz * mult
      const og = ac.createGain()
      og.gain.value = amp
      o.connect(og)
      og.connect(g)
      o.start(t)
      o.stop(t + release + 0.05)
    }
  }

  const tick = gain => {
    const t = ac.currentTime
    const src = ac.createBufferSource()
    src.buffer = noise
    const f = ac.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = 3200
    f.Q.value = 4
    const g = ac.createGain()
    g.gain.setValueAtTime(gain, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.025)
    src.connect(f)
    f.connect(g)
    g.connect(master)
    src.start(t, Math.random() * 0.5, 0.05)
  }

  const scatter = (perSecond, fn) => {
    const next = () => {
      timers.push(setTimeout(() => {
        fn()
        next()
      }, (-Math.log(1 - Math.random()) / perSecond) * 1000))
    }
    next()
  }

  const pick = list => list[Math.floor(Math.random() * list.length)]

  if (kind === 'astrolabe') {
    // A quiet clockwork: a low hum, a slow escapement, the odd bell.
    pad(55, 0.022, 4)
    pad(82.41, 0.012, 6)
    let beat = 0
    timers.push(setInterval(() => tick(beat++ % 2 ? 0.01 : 0.014), 1000))
    scatter(0.04, () => chime(pick(PENTA.slice(0, 5)), 0.025, 2.6))
  } else {
    // The night sky: an open fifth, slowly breathing, and glassy far-off chimes.
    pad(110, 0.02, 5)
    pad(164.81, 0.014, 7)
    pad(220, 0.006, 9)
    scatter(0.09, () => chime(pick(PENTA) * 2, 0.018, 3))
  }

  return {
    kind,
    click() {
      chime(pick(PENTA.slice(3)) * (kind === 'astrolabe' ? 1 : 2), 0.05, 1.6)
    },
    resume() {
      if (ac.state === 'suspended') {
        ac.resume()
      }
    },
    close() {
      timers.forEach(clearTimeout)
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
// The redesign's single, whole-window host.
const WINDOW = 'window'

function createBackdrops(onError) {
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

  const uniforms = () => ({ uDay: day, uLook: look.look })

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
    // 30 fps is plenty for a sky this slow.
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

  // The redesign paints its artwork behind the whole window and lays its panels over it as
  // veils, so there the scene is ONE canvas behind everything. Classic gets one per chat surface.
  const attach = host => {
    const whole = host === WINDOW
    const canvas = document.createElement('canvas')
    canvas.dataset.maiaSky = VERSION
    canvas.setAttribute('aria-hidden', 'true')
    Object.assign(canvas.style, {
      position: whole ? 'fixed' : 'absolute',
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

    ;(whole ? document.body : host).prepend(canvas)

    const entry = { canvas, engine, dirty: true }

    const box = () => (whole ? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight, bottom: window.innerHeight } : host.getBoundingClientRect())

    // The reading column of a chat: its transcript and composer, padded, inside the chat's own box.
    const column = chat => {
      const box = chat.getBoundingClientRect()

      if (!box.width || !box.height) {
        return null
      }

      let left = Infinity
      let right = -Infinity

      for (const el of chat.querySelectorAll('[data-slot="aui_thread-content"], [data-slot="composer-root"]')) {
        const r = el.getBoundingClientRect()

        if (r.width) {
          left = Math.min(left, r.left)
          right = Math.max(right, r.right)
        }
      }

      if (!(right > left)) {
        return null
      }

      const pad = 28
      const l = Math.max(box.left + 8, left - pad)
      const rr = Math.min(box.right - 8, right + pad)

      return { left: l, top: box.top + 8, width: rr - l, height: box.height - 16 }
    }

    let frostQueued = false
    const watch = new ResizeObserver(() => {
      if (!frostQueued) {
        frostQueued = true
        requestAnimationFrame(() => {
          frostQueued = false
          refocus()
        })
      }
    })

    // Where the conversation column is, so the scene calms down behind the text.
    const refocus = () => {
      if (!whole) {
        return
      }

      const chats = [...document.querySelectorAll('[data-chat-surface]')].filter(c => c.getClientRects().length && !c.closest('[data-route-covered]'))
      const main = chats.find(c => c.matches('[data-composer-target="main"]')) || chats[0]
      const cols = new Map(chats.map(c => [c, column(c)]))
      const r = main && cols.get(main)
      engine.focus(r ? r.left + r.width / 2 : null, r ? r.width : null)
      chats.forEach(c => watch.observe(c))
    }

    const fit = () => {
      const r = box()
      refocus()
      engine.resize(r.width, r.height, Math.min(window.devicePixelRatio || 1, 1.5))
      entry.dirty = true
      kick()
      if (reduce.matches) {
        drawAll(true)
      }
    }

    const local = ev => {
      const r = box()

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
      if (whole && ev.target?.closest?.("[data-slot='sidebar'], [data-overlay-surface][data-page-surface], [data-glass-raised]")) {
        return
      }

      if (ev.button !== 0 || ev.target?.closest?.(INTERACTIVE)) {
        return
      }

      const [x, y] = local(ev)
      engine.press(x, y, clock())
      sound?.resume()
      sound?.click()
      kick()
    }

    const target = whole ? window : host
    const leaveTarget = whole ? document.documentElement : host
    const ro = new ResizeObserver(fit)
    ro.observe(whole ? document.documentElement : host)
    target.addEventListener('pointermove', onMove, { passive: true })
    leaveTarget.addEventListener('pointerleave', onLeave, { passive: true })
    target.addEventListener('pointerdown', onDown, { passive: true })
    fit()
    entry.refocus = refocus

    entry.dispose = () => {
      ro.disconnect()
      watch.disconnect()
      target.removeEventListener('pointermove', onMove)
      leaveTarget.removeEventListener('pointerleave', onLeave)
      target.removeEventListener('pointerdown', onDown)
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

    let changed = next !== look || nextDay !== day
    look = next
    day = nextDay

    if (failed) {
      return
    }

    const portal = root.dataset.shell === 'portal'

    for (const [host, e] of entries) {
      const stale = host === WINDOW ? !portal : portal || !host.isConnected

      if (stale || !e.canvas.isConnected) {
        e.dispose()
        entries.delete(host)
        changed = true
      }
    }

    const hosts = portal ? [WINDOW] : [...document.querySelectorAll('[data-chat-surface]')].slice(0, MAX_SURFACES)

    for (const host of hosts) {
      if (!entries.has(host)) {
        const entry = attach(host)

        if (entry) {
          entries.set(host, entry)
        }
      }
    }

    for (const e of entries.values()) {
      e.refocus?.()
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
    label: soundOn ? 'Maia Sky: sound on' : 'Maia Sky: sound off',
    children: jsx('button', {
      type: 'button',
      'aria-label': soundOn ? 'Turn Maia Sky sound off' : 'Turn Maia Sky sound on',
      'aria-pressed': soundOn,
      className: 'inline-flex size-7 items-center justify-center rounded-md text-(--ui-text-tertiary) transition-colors hover:bg-(--chrome-action-hover) hover:text-foreground',
      onClick: toggle,
      children: jsx(Codicon, { name: soundOn ? 'unmute' : 'mute' })
    })
  })
}

const PALETTE_LOOKS = [
  ['celestial', 'Celestial', 'maia', 'dark'],
  ['observatory', 'Observatory', 'maia', 'light'],
  ['sky-auto', 'Sky, following the system', 'maia', 'system'],
  ['brass', 'Astrolabe, brass at night', 'maia-astrolabe', 'dark'],
  ['parchment', 'Astrolabe, parchment', 'maia-astrolabe', 'light'],
  ['astrolabe-auto', 'Astrolabe, following the system', 'maia-astrolabe', 'system']
]

export default {
  id: ID,
  name: 'Maia Sky',
  register(ctx) {
    storage = ctx.storage

    for (const theme of THEMES) {
      ctx.register({ id: theme.name, area: THEMES_AREA, data: theme })
    }

    backdrops = createBackdrops(err => {
      host.notify?.({ kind: 'error', message: `Maia Sky could not start its backdrop: ${err?.message || err}` })
    })
    ctx.onDispose(() => {
      backdrops?.dispose()
      backdrops = null
    })

    Promise.resolve(ctx.storage.get('sound')).then(on => {
      if (on) {
        $soundOn.set(true)
        backdrops?.setSound(true)
      }
    })

    ctx.register({ id: 'control', area: TITLEBAR_AREAS.right, order: 901, render: () => jsx(TitlebarControl, {}) })

    for (const [id, label, theme, mode] of PALETTE_LOOKS) {
      ctx.register({
        id: `look-${id}`,
        area: PALETTE_AREA,
        data: {
          id: `look-${id}`,
          label: `Maia: ${label}`,
          keywords: ['maia', 'theme', 'stars', 'pleiades', 'astrolabe', 'look', id],
          run: () => {
            if (!requestTheme(theme)) {
              host.notify?.({ kind: 'error', message: `Maia Sky: the ${theme} theme is not registered.` })

              return
            }

            $pendingMode.set(mode)
          }
        }
      })
    }
  }
}
