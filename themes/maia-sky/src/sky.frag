#version 300 es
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
