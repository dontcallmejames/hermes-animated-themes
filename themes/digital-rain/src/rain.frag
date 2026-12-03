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
uniform float uPaper;
uniform float uTone;
out vec4 outColor;

const float W = 15.0;
const float H = 19.2;
const vec4 STROKES[96] = vec4[96](
  vec4(0.2,0.12,0.8,0.12),
  vec4(0.25,0.5,0.8,0.5),
  vec4(0.2,0.88,0.8,0.88),
  vec4(0.8,0.12,0.8,0.88),
  vec4(0.4,0.18,0.14,0.82),
  vec4(0.6,0.18,0.88,0.82),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(0.26,0.26,0.74,0.26),
  vec4(0.12,0.78,0.88,0.78),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(0.15,0.32,0.85,0.27),
  vec4(0.12,0.63,0.88,0.58),
  vec4(0.44,0.08,0.58,0.94),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(0.14,0.24,0.26,0.46),
  vec4(0.42,0.2,0.5,0.4),
  vec4(0.86,0.2,0.36,0.92),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(0.15,0.12,0.85,0.12),
  vec4(0.85,0.12,0.4,0.9),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(0.15,0.12,0.85,0.12),
  vec4(0.85,0.12,0.15,0.88),
  vec4(0.15,0.88,0.85,0.88),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(0.2,0.1,0.2,0.9),
  vec4(0.8,0.1,0.8,0.9),
  vec4(0.2,0.1,0.8,0.1),
  vec4(0.2,0.9,0.8,0.9),
  vec4(0.18,0.15,0.82,0.15),
  vec4(0.82,0.15,0.82,0.85),
  vec4(0.18,0.85,0.82,0.85),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(0.1,0.36,0.9,0.36),
  vec4(0.6,0.08,0.42,0.92),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(0.76,0.1,0.2,0.92),
  vec4(0.3,0.4,0.86,0.86),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(0.55,0.08,0.55,0.92),
  vec4(0.55,0.08,0.3,0.3),
  vec4(0.32,0.92,0.78,0.92),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(0.3,0.15,0.3,0.6),
  vec4(0.72,0.1,0.68,0.6),
  vec4(0.68,0.6,0.4,0.92),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(0.15,0.15,0.35,0.28),
  vec4(0.12,0.45,0.32,0.58),
  vec4(0.2,0.9,0.88,0.34),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(0.46,0.08,0.15,0.45),
  vec4(0.4,0.22,0.85,0.22),
  vec4(0.85,0.22,0.35,0.92),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(0.2,0.15,0.8,0.15),
  vec4(0.5,0.15,0.5,0.85),
  vec4(0.12,0.85,0.88,0.85),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(0.12,0.38,0.88,0.28),
  vec4(0.88,0.28,0.7,0.55),
  vec4(0.3,0.08,0.55,0.92),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(0.2,0.12,0.8,0.12),
  vec4(0.2,0.12,0.2,0.5),
  vec4(0.2,0.5,0.8,0.5),
  vec4(0.8,0.12,0.8,0.9),
  vec4(0.25,0.1,0.25,0.88),
  vec4(0.25,0.46,0.8,0.32),
  vec4(0.25,0.88,0.85,0.88),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(0.12,0.3,0.88,0.3),
  vec4(0.5,0.08,0.5,0.92),
  vec4(0.3,0.55,0.12,0.82),
  vec4(0.7,0.55,0.88,0.82),
  vec4(0.2,0.15,0.8,0.15),
  vec4(0.1,0.48,0.9,0.48),
  vec4(0.4,0.15,0.4,0.85),
  vec4(0.4,0.85,0.88,0.85),
  vec4(0.25,0.12,0.75,0.12),
  vec4(0.15,0.38,0.85,0.38),
  vec4(0.85,0.38,0.4,0.92),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(0.5,0.1,0.5,0.9),
  vec4(0.2,0.35,0.8,0.35),
  vec4(0.3,0.7,0.7,0.7),
  vec4(-9.0,-9.0,-9.0,-9.0),
  vec4(0.5,0.22,0.5,0.3),
  vec4(0.16,0.5,0.84,0.5),
  vec4(0.5,0.7,0.5,0.78),
  vec4(-9.0,-9.0,-9.0,-9.0)
);

const vec3 DARK = vec3(0.0, 0.012, 0.006);
const vec3 DEEP = vec3(0.0, 0.3, 0.1);
const vec3 GREEN = vec3(0.12, 0.96, 0.42);
const vec3 HEAD = vec3(0.8, 1.0, 0.88);
const vec3 AIR = vec3(0.955, 0.965, 0.958);
const vec3 MIST = vec3(0.56, 0.67, 0.6);
const vec3 INK = vec3(0.04, 0.46, 0.2);
const vec3 PAGE_DAY[3] = vec3[3](vec3(0.918, 0.906, 0.871), vec3(0.925, 0.886, 0.8), vec3(0.878, 0.894, 0.906));
const vec3 INK_DAY[3] = vec3[3](vec3(0.17, 0.2, 0.18), vec3(0.24, 0.18, 0.12), vec3(0.14, 0.18, 0.22));
const vec3 HEAD_DAY[3] = vec3[3](vec3(0.2, 0.42, 0.29), vec3(0.3, 0.42, 0.22), vec3(0.13, 0.42, 0.37));
const vec3 PAGE_NIGHT[3] = vec3[3](vec3(0.105, 0.105, 0.098), vec3(0.118, 0.102, 0.082), vec3(0.094, 0.106, 0.118));
const vec3 INK_NIGHT[3] = vec3[3](vec3(0.78, 0.77, 0.72), vec3(0.83, 0.77, 0.66), vec3(0.74, 0.79, 0.82));
const vec3 HEAD_NIGHT[3] = vec3[3](vec3(0.56, 0.76, 0.61), vec3(0.68, 0.75, 0.5), vec3(0.5, 0.77, 0.71));

// smoothstep that also accepts reversed edges (GLSL's is undefined there).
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

float seg(vec2 q, vec2 a, vec2 b) {
  vec2 pa = q - a;
  vec2 ba = b - a;
  float t = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * t);
}

float rain(vec2 q, float reveal, float now, float paper) {
  float top = uSize.y - q.y;
  float col = floor(q.x / W);
  float row = floor(top / H);
  float fx = q.x / W - col;
  float fy = top / H - row;
  float rows = uSize.y / H;

  float column = hash(col, 7.0, 1.0);
  float speed = mix(5.0, 13.0, column);
  float period = rows + mix(10.0, 48.0, fract(column * 7.31));
  float run = now * speed + fract(column * 13.7) * period;
  float lit = 0.0;
  float lead = 0.0;

  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float along = run + fk * period * 0.5;
    float pass = floor(along / period);
    float head = along - pass * period - 3.0;
    float span = mix(6.0, 26.0, hash(col + 97.0 * fk, pass, 4.0));
    float d = floor(head) - row;
    float on = step(0.0, d) * step(d, span);
    float fade = max(1.0 - d / span, 0.0);
    float glide = head - row;
    float arrive = clamp(glide + 1.0, 0.0, 1.0);
    float fadeSmooth = max(1.0 - max(glide, 0.0) / span, 0.0);
    float onSmooth = arrive * step(glide, span);
    lit = max(lit, mix(on * fade * fade, onSmooth * fadeSmooth * fadeSmooth, paper));
    lead = max(lead, mix(on * step(d, 0.5), arrive * (1.0 - clamp(glide, 0.0, 1.0)), paper));
  }

  // A press starts fast drops in the five columns around it.
  float pace = 16.0 + 14.0 * fract(column * 5.13);
  for (int i = 0; i < 4; i++) {
    vec4 pr = uPress[i];
    if (pr.w < 0.5) continue;
    float pressCol = floor(pr.x / W);
    float pressRow = floor((uSize.y - pr.y) / H);
    float near = step(abs(col - pressCol), 2.5) * (1.0 - sst(0.7, 1.4, pr.z));
    float d = pressRow + floor(pr.z * pace) - row;
    float on = step(0.0, d) * step(d, 12.0) * near;
    float fade = max(1.0 - d / 12.0, 0.0);
    lit = max(lit, on * fade * fade);
    lead = max(lead, on * step(d, 0.5));
  }

  float cellHash = hash(col, row, 5.0);
  float changes = step(0.74, cellHash);
  float rate = mix(0.25, 1.1, fract(cellHash * 9.31));
  float era = floor(now * rate * changes + fract(cellHash * 17.7) * 64.0);
  int g = int(floor(hash(col * 31.0 + row, era, 8.0) * 24.0));
  float mirror = step(0.5, fract(cellHash * 29.3));
  float gx = mix(fx, 1.0 - fx, mirror);

  vec2 cell = vec2((gx - 0.5) * W, (fy - 0.5) * H);
  float gw = W * 0.68;
  float gh = H * 0.76;
  float nearD = 99.0;
  for (int s = 0; s < 4; s++) {
    vec4 r = STROKES[g * 4 + s];
    vec2 a = vec2((r.x - 0.5) * gw, (r.y - 0.5) * gh);
    vec2 b = vec2((r.z - 0.5) * gw, (r.w - 0.5) * gh);
    nearD = min(nearD, seg(cell, a, b));
  }

  float halfW = W * 0.072;
  float px = 1.0 / uDpr;
  float soft = px * 0.75 + W * mix(0.012, 0.03, paper);
  float ink = sst(halfW + soft, halfW - soft, nearD);
  float hold = sst(0.5, 0.3, abs(fx - 0.5)) * sst(0.5, 0.33, abs(fy - 0.5));
  float bloom = exp(-nearD / (W * 0.16)) * hold * mix(1.0, 0.25, paper);
  float tone = mix(0.68, 1.0, fract(cellHash * 41.9));
  float level = max(max(lit * tone, reveal * 0.34), paper * 0.035);

  return (ink * level + bloom * level * 0.5) * (1.0 - lead) + (ink * 1.35 + bloom * 1.1) * lead * 2.0;
}

float haze(vec2 q, float now) {
  float w = 9.0;
  float top = uSize.y - q.y;
  float col = floor(q.x / w);
  float fx = q.x / w - col - 0.5;
  float column = hash(col, 3.0, 2.0);
  float period = uSize.y / w + mix(10.0, 60.0, fract(column * 7.31));
  float head = mod(now * mix(2.5, 6.0, column) + fract(column * 13.7) * period, period) - 4.0;
  float span = mix(10.0, 34.0, fract(column * 3.17));
  float d = head - top / w;
  float trail = sst(-0.8, 0.4, d) * sst(span, 0.0, d);
  return trail * trail * exp(-fx * fx * 10.0) * step(0.45, fract(column * 5.71));
}

void main() {
  vec2 point = gl_FragCoord.xy / uDpr;
  vec2 q = point;
  float ring = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 pr = uPress[i];
    if (pr.w < 0.5) continue;
    float t = clamp(pr.z / 0.9, 0.0, 1.0);
    vec2 rel = point - pr.xy;
    float d = length(rel);
    float reach = 24.0 + 520.0 * (1.0 - (1.0 - t) * (1.0 - t));
    float off = (d - reach) / 16.0;
    float crest = exp(-off * off) * (1.0 - t);
    q += (rel / max(d, 0.001)) * crest * 12.0;
    ring = max(ring, crest);
  }

  float day = uDay;
  float paper = uPaper;
  float now = uTime;
  float reveal = sst(170.0, 0.0, length(point - uHover.xy)) * uHover.z * (1.0 - 0.5 * uOver);
  float light = rain(q, reveal, now, paper) + haze(q, now) * mix(0.3, 0.12, paper);
  float hot = sst(0.8, 1.9, light);
  vec2 uv = point / uSize;
  float middle = 1.0 - 0.38 * sst(0.3, 0.1, abs(point.x - uFocus.x) / max(uFocus.y, 1.0));
  float edge = sst(1.3, 0.3, length((uv - 0.5) * vec2(1.0, 1.3)));

  vec3 c = DARK + mix(DEEP, GREEN, sst(0.0, 0.8, light)) * light;
  c = mix(c, HEAD * light, hot * 0.85) + GREEN * ring * 0.22;
  c = c * middle * mix(0.5, 1.0, edge);
  vec3 night = 1.0 - exp(-c * 1.2);

  float floorShade = 1.0 - 0.07 * sst(0.6, 0.0, uv.y) - 0.05 * (1.0 - edge);
  vec3 air = AIR * floorShade;
  float print = clamp(light * 0.42 * middle, 0.0, 0.88);
  vec3 tint = mix(MIST, INK, hot);
  vec3 white = mix(mix(air, tint, print), INK, ring * 0.12);

  int tn = int(floor(uTone + 0.5));
  vec3 paperPage = mix(PAGE_NIGHT[tn], PAGE_DAY[tn], day);
  vec3 paperInk = mix(INK_NIGHT[tn], INK_DAY[tn], day);
  vec3 paperHead = mix(HEAD_NIGHT[tn], HEAD_DAY[tn], day);
  float grain = hash(floor(point.x / 1.4), floor(point.y / 1.4), 77.0) - 0.5;
  vec3 page = paperPage * (1.0 + grain * mix(0.08, 0.035, day)) * (1.0 - 0.05 * (1.0 - edge));
  float inked = clamp(light * mix(0.4, 0.5, day) * middle, 0.0, 0.9);
  vec3 sheet = mix(mix(page, mix(paperInk, paperHead, hot), inked), paperInk, ring * 0.14);

  outColor = vec4(mix(mix(night, white, day), sheet, paper), 1.0);
}
