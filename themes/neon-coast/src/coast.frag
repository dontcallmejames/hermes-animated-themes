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
// Where the sun and moon are, in degrees (altitude above the horizon,
// compass bearing), and the moon's phase: 0 new, 0.25 first quarter,
// 0.5 full, 0.75 last quarter.
uniform float uSunAlt;
uniform float uSunAz;
uniform float uMoonAlt;
uniform float uMoonAz;
uniform float uMoonPhase;
// The painted scene: the coast by day, the same coast's lights at night, and
// a mask of it (r = sky, b = water).
uniform sampler2D uDayTex;
uniform sampler2D uNightTex;
uniform sampler2D uMaskTex;
out vec4 outColor;

const float TAU = 6.28318530718;
const vec2 IMG = vec2(1600.0, 800.0);
const float HORIZON = 0.355;   // the water's far edge, as a fraction of the painting's height
const float FOV = 90.0;        // degrees of view across the painting
// The sky is drawn wider than the painting so the sun and moon are in view
// for nearly all their arc: bearings from east round to north map across the width.
const float VIEW_AZ = 230.0;
const float SKY_FOV = 300.0;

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

// A value keyed on the sun's altitude through the stages of a day: high
// day, low sun, sunset, dusk, deep twilight, night.
vec3 byAlt(float h, vec3 day, vec3 low, vec3 set, vec3 dusk, vec3 deep, vec3 night) {
  if (h >= 20.0) return day;
  if (h >= 6.0) return mix(low, day, (h - 6.0) / 14.0);
  if (h >= 0.0) return mix(set, low, h / 6.0);
  if (h >= -5.0) return mix(dusk, set, (h + 5.0) / 5.0);
  if (h >= -11.0) return mix(deep, dusk, (h + 11.0) / 6.0);
  if (h >= -18.0) return mix(night, deep, (h + 18.0) / 7.0);
  return night;
}

float azToX(float az) {
  float d = mod(az - VIEW_AZ + 540.0, 360.0) - 180.0;
  return 0.5 + d / SKY_FOV;
}

// Height on screen of something alt degrees up.
float bodyY(float alt, float horizonY, float pxPerDeg, float avail) {
  if (alt <= 0.0) return horizonY + alt * pxPerDeg;
  float k = min(pxPerDeg, avail / 25.0);
  return horizonY + avail * (1.0 - exp(-alt * k / avail)) / (1.0 - exp(-90.0 * k / avail));
}

void main() {
  vec2 point = gl_FragCoord.xy / uDpr;
  vec2 uv = point / uSize;
  float now = uTime;
  float sunH = uSunAlt;

  // The painting always covers the window, centred, cropping whichever
  // edges don't fit, so its top edge (palm crowns) is never seen.
  float s = max(uSize.x / IMG.x, uSize.y / IMG.y);
  vec2 D = IMG * s;
  vec2 o = (uSize - D) * vec2(0.5, 0.0);
  float horizonY = HORIZON * D.y;
  float pxPerDeg = D.x / FOV;
  // The sun and moon climb a compressed sky so their whole path fits: low
  // down they set behind the city at true scale, higher up they ease into
  // the open sky above the towers.
  float avail = uSize.y - horizonY - 40.0;

  // The pointer: heat shimmer where it rests.
  float glow = sst(220.0, 0.0, length(point - uHover.xy)) * uHover.z * (1.0 - 0.5 * uOver);
  vec2 q = point;
  q.x += sin(q.y * 0.12 + now * 2.6) * 1.4 * glow;

  vec2 iuv = (q - o) / D;
  float inImg = step(0.0, iuv.x) * step(iuv.x, 1.0) * step(iuv.y, 1.0);
  // ── Wind in the palms and grass ──
  // The mask's green channel marks the foreground plants; a blurred read of
  // it moves each plant as one piece. Palms bend in slow gusts, more the
  // higher up (the crowns swing, the trunks barely move), and their leaves
  // flutter. Grass ripples quickly in place.
  vec2 cuv = clamp(iuv, 0.0, 1.0);
  float plant = textureLod(uMaskTex, cuv, 4.0).g * inImg;
  vec2 tuv = iuv;
  if (plant > 0.002) {
    float up = sst(0.1, 0.95, iuv.y);
    float gust = 0.55 + 0.45 * sin(now * 0.31 + iuv.x * 2.0) * sin(now * 0.17 + 1.3);
    float bend = sin(now * 0.85 + iuv.x * 3.0) * 0.65 + sin(now * 1.6 + iuv.y * 5.0 + iuv.x * 4.0) * 0.35;
    vec2 fl = vec2(vnoise(iuv * vec2(70.0, 45.0) + now * vec2(2.6, 1.9)), vnoise(iuv * vec2(55.0, 70.0) - now * vec2(2.1, 2.7))) - 0.5;
    vec2 d = vec2(bend * gust * up * 0.0085, -abs(bend) * gust * up * up * 0.0022);
    d += fl * vec2(0.0022, 0.0016) * up * (0.6 + gust);
    float grass = sst(0.16, 0.04, iuv.y);
    d.x += grass * (sin(now * 2.3 + iuv.x * 47.0) * 0.003 + fl.x * 0.0035);
    tuv -= d * plant;
  }

  // Water moves: a ripple across the bay that grows toward the viewer.
  float waterHere = texture(uMaskTex, clamp(tuv, 0.0, 1.0)).b * inImg;
  float depth = clamp((HORIZON - iuv.y) / HORIZON, 0.0, 1.0);
  float wave = vnoise(vec2(q.x * 0.012, q.y * (0.25 / (0.06 + depth)) + now * 0.6)) - 0.5;
  tuv.x += wave * 0.006 * (0.25 + depth) * waterHere;
  tuv.y += wave * 0.002 * depth * waterHere;
  tuv = clamp(tuv, 0.0, 1.0);

  vec4 mk = texture(uMaskTex, tuv);
  float sky = iuv.y > 1.0 ? 1.0 : mix(1.0, sst(0.35, 0.75, mk.r), inImg);
  float water = sst(0.35, 0.75, mk.b) * inImg;
  vec3 dayPx = texture(uDayTex, tuv).rgb;
  vec3 nightPx = texture(uNightTex, tuv).rgb;

  // ── The sky, from the sun ──
  float elev = (q.y - horizonY) / pxPerDeg;
  float altN = clamp(elev / 60.0, 0.0, 1.0);
  vec3 zen = byAlt(sunH, vec3(0.2, 0.48, 0.86), vec3(0.27, 0.45, 0.78), vec3(0.24, 0.26, 0.52), vec3(0.11, 0.1, 0.3), vec3(0.035, 0.04, 0.13), vec3(0.008, 0.01, 0.035));
  vec3 hor = byAlt(sunH, vec3(0.68, 0.84, 0.96), vec3(1.0, 0.8, 0.55), vec3(1.0, 0.5, 0.3), vec3(0.88, 0.36, 0.42), vec3(0.3, 0.14, 0.3), vec3(0.06, 0.05, 0.11));
  vec3 skyCol = mix(hor, zen, pow(altN, 0.55));

  // A glow round the sun's bearing, strongest low down at sunset.
  vec2 sunP = vec2(o.x + azToX(uSunAz) * D.x, bodyY(sunH, horizonY, pxPerDeg, avail));
  float sunDist = length(q - sunP);
  float lowSun = sst(25.0, 0.0, sunH) * sst(-10.0, -1.0, sunH);
  float bearing = exp(-pow((q.x - sunP.x) / (D.x * 0.35), 2.0)) * exp(-max(elev, 0.0) / 18.0);
  skyCol += vec3(1.0, 0.55, 0.3) * bearing * lowSun * 0.55;
  skyCol += vec3(1.0, 0.92, 0.8) * exp(-sunDist / (pxPerDeg * 3.0)) * sst(-3.0, 2.0, sunH) * 0.6;

  // The city's glow on the horizon after dark.
  float lightsOn = sst(3.0, -4.0, sunH);
  skyCol += vec3(0.5, 0.22, 0.35) * exp(-max(elev, 0.0) / 6.0) * lightsOn * 0.22;

  // Stars, washed out near the horizon by the city.
  float dark = sst(-8.0, -16.0, sunH);
  vec2 sc = floor(q / 2.5);
  float star = step(0.9975, hash(sc.x, sc.y, 21.0)) * (0.6 + 0.4 * sin(now * 0.8 + hash(sc.x, sc.y, 22.0) * TAU));
  skyCol += vec3(0.9, 0.92, 1.0) * star * dark * sst(4.0, 25.0, elev) * 0.8;

  // Clouds: soft banks drifting along, lit by whatever light there is.
  vec2 cp = vec2(q.x / pxPerDeg * 0.09 + now * 0.004, elev * 0.22);
  float cl = fbm(cp + vec2(0.0, 3.0));
  float band = sst(2.0, 10.0, elev) * sst(45.0, 18.0, elev);
  float cover = sst(0.52, 0.78, cl) * band;
  vec3 cloudLit = byAlt(sunH, vec3(1.0), vec3(1.0, 0.86, 0.7), vec3(1.0, 0.55, 0.45), vec3(0.75, 0.38, 0.5), vec3(0.2, 0.12, 0.22), vec3(0.07, 0.07, 0.1));

  // The sun's disc, half hidden by any cloud in front.
  float sunR = pxPerDeg * 1.1 * (1.0 + 0.3 * sst(8.0, 0.0, sunH));
  vec3 sunDisc = mix(vec3(1.0, 0.45, 0.25), vec3(1.0, 0.98, 0.9), sst(0.0, 12.0, sunH));
  skyCol = mix(skyCol, sunDisc, sst(sunR + 1.0, sunR - 1.0, sunDist) * step(-1.5, sunH));

  // The moon, in its phase.
  vec2 moonP = vec2(o.x + azToX(uMoonAz) * D.x, bodyY(uMoonAlt, horizonY, pxPerDeg, avail));
  float moonR = pxPerDeg * 1.25;
  vec2 mrel = (q - moonP) / moonR;
  float md = length(mrel);
  float moonUp = sst(-1.0, 1.0, uMoonAlt);
  float daylight = sst(-4.0, 10.0, sunH);
  if (md < 1.2) {
    float waxing = step(uMoonPhase, 0.5);
    float tx = cos(TAU * uMoonPhase) * sqrt(max(1.0 - mrel.y * mrel.y, 0.0));
    float side = mix(-mrel.x, mrel.x, waxing);
    float lit = sst(tx - 0.05, tx + 0.05, side);
    float disc = sst(1.0 + 1.5 / moonR, 1.0 - 1.5 / moonR, md);
    float maria = 0.84 + 0.16 * fbm(mrel * 2.2 + 4.0);
    vec3 moonCol = vec3(0.96, 0.95, 0.9) * maria;
    // Once it is properly dark, the unlit part of the moon hides the stars
    // behind it; in twilight it simply vanishes into the sky.
    vec3 unlit = mix(skyCol, zen * 0.9, 0.85 * dark);
    skyCol = mix(skyCol, mix(unlit, moonCol, lit * mix(1.0, 0.4, daylight)), disc * moonUp);
  }
  float fullness = 1.0 - abs(uMoonPhase - 0.5) * 2.0;
  float moonBright = moonUp * fullness * dark;
  skyCol += vec3(0.6, 0.65, 0.8) * exp(-max(md - 1.0, 0.0) * 2.5) * 0.12 * moonBright * step(1.0, md);

  skyCol = mix(skyCol, cloudLit * (0.85 + 0.3 * cl) + vec3(0.25, 0.1, 0.18) * lightsOn * 0.4, cover * 0.85);

  // ── The painting, relit ──
  vec3 amb = byAlt(sunH, vec3(1.0), vec3(1.0, 0.84, 0.66) * 0.96, vec3(0.98, 0.62, 0.5) * 0.74, vec3(0.6, 0.45, 0.62) * 0.4, vec3(0.26, 0.24, 0.42) * 0.17, vec3(0.16, 0.18, 0.3) * 0.075);
  amb += vec3(0.45, 0.5, 0.65) * moonBright * 0.05;
  // Windows come on through dusk, unevenly, and twinkle a little.
  vec2 wc = floor(tuv * vec2(420.0, 210.0));
  float onAt = 0.1 + 0.9 * hash(wc.x, wc.y, 7.0);
  float wins = sst(onAt - 0.06, onAt + 0.06, lightsOn * 1.1) * (0.82 + 0.18 * vnoise(wc * 0.37 + now * 0.25));
  vec3 land = dayPx * amb + nightPx * wins * 1.15;

  // ── The water: a moving mirror of the sky over the painted bay ──
  float mirrorElev = (horizonY - q.y) / pxPerDeg * 1.2;
  vec3 reflSky = mix(hor, zen, pow(clamp(mirrorElev / 60.0, 0.0, 1.0), 0.55));
  reflSky += vec3(1.0, 0.55, 0.3) * exp(-pow((q.x - sunP.x) / (D.x * 0.3), 2.0)) * lowSun * 0.45;
  vec3 waterCol = mix(dayPx * amb, reflSky * 0.85, 0.45 + 0.3 * depth);
  // Sun and moon glitter on the water, broken up by the waves.
  float glints = sst(0.62, 0.86, vnoise(vec2(q.x * 0.08, q.y * (0.9 / (0.08 + depth)) + now * 1.2)));
  float sunPath = exp(-pow((q.x - sunP.x) / (pxPerDeg * (1.5 + 8.0 * depth)), 2.0)) * sst(-2.0, 3.0, sunH) * (1.0 - sst(30.0, 60.0, sunH));
  float moonPath = exp(-pow((q.x - moonP.x) / (pxPerDeg * (1.0 + 6.0 * depth)), 2.0)) * moonBright;
  waterCol += mix(vec3(1.0, 0.7, 0.4), vec3(1.0, 0.95, 0.85), sst(0.0, 15.0, sunH)) * glints * sunPath * 0.9;
  waterCol += vec3(0.85, 0.88, 0.95) * glints * moonPath * 0.55;
  waterCol += nightPx * wins * 1.1 * (0.75 + 0.5 * glints);

  vec3 c = mix(land, waterCol, water);
  c = mix(c, skyCol, sky);

  // ── Hover: a little warm light ──
  c += vec3(1.0, 0.45, 0.6) * 0.06 * glow * mix(0.6, 1.4, lightsOn);

  // ── A click: patrol lights somewhere behind you ──
  // No source on screen: red washes in from the lower left, blue from the
  // lower right, strongest on the sand and palms nearest you.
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
    vec3 red = vec3(1.0, 0.12, 0.16) * mix(1.25, 0.45, uv.x) * swing;
    vec3 blue = vec3(0.14, 0.32, 1.0) * mix(0.45, 1.25, uv.x) * (1.0 - swing);
    float near = (1.0 - sky) * (1.0 - water) * sst(HORIZON, 0.05, iuv.y);
    c += (red + blue) * fromBehind * siren * (mix(0.11, 0.24, lightsOn) + near * 0.2);
  }

  // Calmer behind the reading column, darker toward the corners.
  float middle = sst(0.32, 0.08, abs(point.x - uFocus.x) / max(uFocus.y, 1.0));
  float edge = sst(1.3, 0.3, length((uv - 0.5) * vec2(1.0, 1.3)));
  float bright = sst(-6.0, 6.0, sunH);
  c = mix(c, vec3(1.0, 0.97, 0.94), middle * 0.12 * bright);
  c *= 1.0 - middle * 0.25 * (1.0 - bright);
  c *= mix(mix(0.6, 0.86, bright), 1.0, edge);

  outColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
