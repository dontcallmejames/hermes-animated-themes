/**
 * Digital Rain for Hermes Desktop.
 *
 * A Hermes port of github.com/dontcallmejames/claude-digital-rain: falling
 * columns of glyphs behind the conversation, drawn live on the GPU. Hover
 * brings up the glyphs between the drops; a click on the background sends a
 * ripple and a burst of fast drops.
 *
 * Four themes, each with a light and a dark face, so the app's own
 * Light / Dark / System switch picks the look:
 *   digital-rain          white room (light)      / green rain (dark)
 *   digital-rain-paper    warm grey paper (light) / night paper (dark)
 *   digital-rain-sepia    sepia paper (light)     / sepia night (dark)
 *   digital-rain-slate    slate paper (light)     / slate night (dark)
 *
 * Plain ESM, loaded uncompiled. Built from src/ by build.py, which inlines
 * the shader. Edit src/, not plugin.js.
 */

import { Codicon, host, PALETTE_AREA, requestTheme, THEMES_AREA, TITLEBAR_AREAS, Tip, useTheme, atom, useValue } from '@hermes/plugin-sdk'
import { useEffect } from 'react'
import { jsx } from 'react/jsx-runtime'

const ID = 'digital-rain'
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
  'digital-rain': { paper: 0, tone: 0 },
  'digital-rain-paper': { paper: 1, tone: 0 },
  'digital-rain-sepia': { paper: 1, tone: 1 },
  'digital-rain-slate': { paper: 1, tone: 2 }
}

const MONO = '"JetBrains Mono", "Cascadia Mono", Consolas, ui-monospace, monospace'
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

const RAIN_DARK = palette({
  bg: '#020604',
  surface1: '#06100a',
  surface2: '#09160e',
  surface3: '#0c1c12',
  sidebar: '#010402',
  text: '#d2f7da',
  secondary: '#9fdcb0',
  muted: '#71b886',
  accent: '#22e05a',
  onAccent: '#020604',
  danger: '#ff3b3b',
  border: '#163a22',
  userBg: '#062010',
  userBorder: '#1d6b38'
})

const RAIN_LIGHT = palette({
  bg: '#e9eeea',
  surface1: '#f1f5f2',
  surface2: '#f8faf8',
  surface3: '#dfe8e2',
  sidebar: '#e1e8e3',
  text: '#0b1a10',
  secondary: '#2c4634',
  muted: '#4c6555',
  accent: '#0a7a34',
  onAccent: '#f8faf8',
  danger: '#c62828',
  border: '#c3d1c7',
  userBg: '#e3f3e8',
  userBorder: '#9fcfb0'
})

const TONES = {
  paper: {
    label: 'Digital Rain Paper',
    day: { bg: '#e4e0d6', surface1: '#ebe8df', surface2: '#f3f1ea', surface3: '#dedad0', sidebar: '#dcd8cd', text: '#1f2622', secondary: '#434b45', muted: '#5c645e', accent: '#3f7a55', onAccent: '#f3f1ea', danger: '#a8453b', border: '#cdc8bb', userBg: '#e2e7df', userBorder: '#b5c2b4' },
    night: { bg: '#1a1a18', surface1: '#21211e', surface2: '#282825', surface3: '#2f2f2b', sidebar: '#161614', text: '#e2dfd6', secondary: '#bdb9ae', muted: '#9e9a8f', accent: '#8fc29c', onAccent: '#1a1a18', danger: '#d9776c', border: '#3a3a35', userBg: '#25302a', userBorder: '#46574b' },
    msg: { dayCard: '#f5f2eb', nightCard: '#22221f' }
  },
  sepia: {
    label: 'Digital Rain Paper, Sepia',
    day: { bg: '#e6dcc6', surface1: '#ede5d2', surface2: '#f5efe1', surface3: '#e0d5bd', sidebar: '#ddd2b9', text: '#2a2118', secondary: '#4d4033', muted: '#66594a', accent: '#5a7a3c', onAccent: '#f5efe1', danger: '#a5452f', border: '#d0c3a6', userBg: '#e4e2cb', userBorder: '#c2bc95' },
    night: { bg: '#1d1914', surface1: '#241f19', surface2: '#2b251e', surface3: '#322b23', sidebar: '#191510', text: '#e9e0cf', secondary: '#c4b8a3', muted: '#a59984', accent: '#a9bf80', onAccent: '#1d1914', danger: '#d98b70', border: '#3d352a', userBg: '#2a2a1e', userBorder: '#545238' },
    msg: { dayCard: '#f7f1e3', nightCard: '#26211b' }
  },
  slate: {
    label: 'Digital Rain Paper, Slate',
    day: { bg: '#dde2e5', surface1: '#e5e9ec', surface2: '#eff2f4', surface3: '#d6dce0', sidebar: '#d4dade', text: '#1b2228', secondary: '#3d4750', muted: '#56616a', accent: '#2f7768', onAccent: '#eff2f4', danger: '#a54848', border: '#c3cbd1', userBg: '#dde8e4', userBorder: '#a9c4bc' },
    night: { bg: '#171a1d', surface1: '#1d2125', surface2: '#24282c', surface3: '#2a2f34', sidebar: '#131619', text: '#dde3e7', secondary: '#b6bec5', muted: '#969fa7', accent: '#7cc0b0', onAccent: '#171a1d', danger: '#d77b7b', border: '#343a40', userBg: '#1f2b2a', userBorder: '#3f5552' },
    msg: { dayCard: '#f2f5f6', nightCard: '#1f2327' }
  }
}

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

// How much of the rain shows through a reply card, the same in every look:
// enough to see the rain moving behind the words, never enough to compete
// with them. One knob for all eight looks.
const CARD_OPACITY = 90 // percent
const CARD_BLUR = '2px'
const cardFill = color => `color-mix(in srgb, ${color} ${CARD_OPACITY}%, transparent)`
const frost = `-webkit-backdrop-filter: blur(${CARD_BLUR}); backdrop-filter: blur(${CARD_BLUR});`

/** CSS shared by every look: the chat floor goes clear so the backdrop shows. */
const clearFloor = name => `
${scope(name)} [data-chat-surface] [data-slot="composer-bounds"] { background: transparent; }
${scope(name)} [data-chat-surface] { --ui-chat-surface-background: transparent; }
${scope(name)} [data-chat-surface] [data-glass-raised],
${scope(name)} [data-chat-surface] [data-glass-opaque] { --ui-chat-surface-background: var(--dr-floor); }
/* Hide the built-in statue backdrop (core Chat Backdrop setting) only under these themes. */
${scope(name)} [data-chat-surface] > div[aria-hidden]:has(> img[src*="filler-bg"]),
${scope(name)} [data-chat-surface] img[src*="filler-bg"] { display: none !important; }
`

/** Corner brackets drawn as four thin gradient bars, two corners. */
const brackets = (len, weight) => `
    linear-gradient(var(--dr-accent), var(--dr-accent)) top left / ${len}px ${weight}px no-repeat,
    linear-gradient(var(--dr-accent), var(--dr-accent)) top left / ${weight}px ${len}px no-repeat,
    linear-gradient(var(--dr-accent), var(--dr-accent)) bottom right / ${len}px ${weight}px no-repeat,
    linear-gradient(var(--dr-accent), var(--dr-accent)) bottom right / ${weight}px ${len}px no-repeat`

// Green rain and the white room: replies are readouts on smoked glass with
// glowing corner brackets; the person's lines are operator input with a caret.
const RAIN_CSS = `
${clearFloor('digital-rain')}
${scope('digital-rain')}[data-hermes-mode="dark"] { --dr-accent: #22e05a; --dr-panel: #030a05; --dr-rule: #163a22; --dr-glow: rgba(0, 255, 85, 0.13); --dr-floor: #020604; }
${scope('digital-rain')}[data-hermes-mode="light"] { --dr-accent: #0a7a34; --dr-panel: #fdfefd; --dr-rule: #c3d1c7; --dr-glow: rgba(10, 122, 52, 0.08); --dr-floor: #e9eeea; }
${classic('digital-rain')} [data-slot="aui_assistant-message-content"] {
  padding: 14px 18px;
  font-family: ${MONO};
  font-size: 0.94em;
  border: 1px solid var(--dr-rule);
  box-shadow: 0 0 18px var(--dr-glow);
  background: ${brackets(13, 1.5)}, ${cardFill('var(--dr-panel)')};
  ${frost}
}
${classic('digital-rain')} [data-slot="aui_assistant-message-content"] :is(h1, h2, h3, h4) {
  font-family: ${MONO};
  letter-spacing: 0.08em;
  color: var(--dr-accent);
}
${classic('digital-rain')} [data-slot="aui_user-message-text"] { font-family: ${MONO}; }
${classic('digital-rain')} [data-slot="aui_user-message-text"]::before {
  content: '>';
  color: var(--dr-accent);
  font-weight: 700;
  margin-right: 0.6em;
}
`

// Paper: replies are paper cards set in a bookish serif with ink brackets;
// the person's lines stay operator input in monospace.
const paperCss = (name, tone) => `
${clearFloor(name)}
${scope(name)}[data-hermes-mode="light"] { --dr-accent: ${tone.day.accent}; --dr-card: ${tone.msg.dayCard}; --dr-rule: ${tone.day.border}; --dr-shadow: rgba(42, 34, 20, 0.1); --dr-floor: ${tone.day.bg}; }
${scope(name)}[data-hermes-mode="dark"] { --dr-accent: ${tone.night.accent}; --dr-card: ${tone.msg.nightCard}; --dr-rule: ${tone.night.border}; --dr-shadow: rgba(0, 0, 0, 0.3); --dr-floor: ${tone.night.bg}; }
${classic(name)} [data-slot="aui_assistant-message-content"] {
  padding: 16px 20px;
  font-family: ${SERIF};
  font-size: 1.06em;
  line-height: 1.6;
  border: 1px solid var(--dr-rule);
  box-shadow: 0 1px 3px var(--dr-shadow);
  background: ${brackets(11, 1.2)}, ${cardFill('var(--dr-card)')};
  ${frost}
}
${classic(name)} [data-slot="aui_assistant-message-content"] :is(h1, h2, h3, h4) {
  font-family: ${MONO};
  letter-spacing: 0.06em;
  color: var(--dr-accent);
}
${classic(name)} [data-slot="aui_user-message-text"] { font-family: ${MONO}; }
${classic(name)} [data-slot="aui_user-message-text"]::before {
  content: '>';
  color: var(--dr-accent);
  font-weight: 700;
  margin-right: 0.6em;
}
`

const THEMES = [
  {
    name: 'digital-rain',
    label: 'Digital Rain',
    description: 'Green rain on black glass by night, the white room by day',
    colors: RAIN_LIGHT,
    darkColors: RAIN_DARK,
    typography: { fontMono: MONO },
    customCSS: RAIN_CSS
  },
  ...['paper', 'sepia', 'slate'].map(key => {
    const tone = TONES[key]
    const name = key === 'paper' ? 'digital-rain-paper' : `digital-rain-${key}`

    return {
      name,
      label: tone.label,
      description: 'The rain as e-ink: paper by day, night paper in dark mode',
      colors: palette(tone.day),
      darkColors: palette(tone.night),
      typography: { fontMono: MONO },
      customCSS: paperCss(name, tone)
    }
  })
]

const MONO_FACE = { display: MONO, inkLight: '#0a7a34', inkDark: '#4cf07e' }
const FACES = {
  'digital-rain': {
    dark: { ...MONO_FACE, ground: '#020604', tint: '#00a83a', accent: '#22e05a', on: '#020604', raised: '#07120b', composer: '#06110a', stage: 66, panel: 86 },
    light: { ...MONO_FACE, ground: '#e9eeea', tint: '#0a7a34', accent: '#0a7a34', on: '#f8faf8', raised: '#f8faf8', composer: '#fbfdfb', stage: 62, panel: 84 }
  },
  ...Object.fromEntries(['paper', 'sepia', 'slate'].map(key => {
    const t = TONES[key]
    const name = key === 'paper' ? 'digital-rain-paper' : `digital-rain-${key}`
    const ink = { display: MONO, inkLight: t.day.accent, inkDark: t.night.accent }

    return [name, {
      dark: { ...ink, ground: t.night.bg, tint: t.night.accent, accent: t.night.accent, on: t.night.onAccent, raised: t.night.surface2, composer: t.msg.nightCard, stage: 60, panel: 88 },
      light: { ...ink, ground: t.day.bg, tint: t.day.accent, accent: t.day.accent, on: t.day.onAccent, raised: t.day.surface2, composer: t.msg.dayCard, stage: 62, panel: 86 }
    }]
  }))
}

for (const theme of THEMES) {
  theme.customCSS += portalLayer(theme.name, FACES[theme.name])
}

// ── Sound: off until switched on from the titlebar ─────────────────────────

const NOTE = { G5: 783.99, A4: 440, C5: 523.25, D5: 587.33, E5: 659.25, A5: 880, C6: 1046.5, E6: 1318.51 }

function makeSound(paper) {
  const AC = window.AudioContext || window.webkitAudioContext

  if (!AC) {
    return null
  }

  const ac = new AC()
  const master = ac.createGain()
  master.gain.value = 0
  master.connect(ac.destination)
  master.gain.linearRampToValueAtTime(0.9, ac.currentTime + 1.5)

  const noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate)
  const data = noise.getChannelData(0)
  let b = 0

  for (let i = 0; i < data.length; i++) {
    // A gently low-passed white noise: close enough to pink for room tone.
    b = 0.97 * b + 0.03 * (Math.random() * 2 - 1)
    data[i] = b * 6
  }

  const stops = []
  const timers = []

  const drone = (type, hz, gain, filterHz) => {
    const o = ac.createOscillator()
    o.type = type
    o.frequency.value = hz
    const g = ac.createGain()
    g.gain.value = gain
    let node = o

    if (filterHz) {
      const f = ac.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = filterHz
      o.connect(f)
      node = f
    }

    node.connect(g)
    g.connect(master)
    o.start()
    stops.push(() => o.stop())

    return g
  }

  const burst = (type, hz, gain, dur) => {
    const src = ac.createBufferSource()
    src.buffer = noise
    const f = ac.createBiquadFilter()
    f.type = type
    f.frequency.value = hz
    const g = ac.createGain()
    const t = ac.currentTime
    g.gain.setValueAtTime(gain, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(f)
    f.connect(g)
    g.connect(master)
    src.start(t, Math.random() * 1.5, dur + 0.05)
  }

  const tone = (type, hz, gain, release, glide = 0) => {
    const o = ac.createOscillator()
    o.type = type
    const t = ac.currentTime
    o.frequency.setValueAtTime(hz, t)

    if (glide) {
      o.frequency.exponentialRampToValueAtTime(hz * Math.pow(2, glide / 12), t + release)
    }

    const f = ac.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 2600
    const g = ac.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, t + release)
    o.connect(f)
    f.connect(g)
    g.connect(master)
    o.start(t)
    o.stop(t + release + 0.05)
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

  if (paper) {
    // A hush of room tone, the odd soft tick, a rare rounded note.
    const src = ac.createBufferSource()
    src.buffer = noise
    src.loop = true
    const f = ac.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 900
    const g = ac.createGain()
    g.gain.value = 0.02
    src.connect(f)
    f.connect(g)
    g.connect(master)
    src.start()
    stops.push(() => src.stop())
    scatter(0.6, () => burst('bandpass', 2500, 0.02, 0.03))
    scatter(0.05, () => tone('sine', [NOTE.A4, NOTE.C5, NOTE.E5, NOTE.G5][Math.floor(Math.random() * 4)], 0.03, 0.8))
  } else {
    // A machine room through a wall: low hum, faint whine, data ticks, far blips.
    drone('sawtooth', 55, 0.05, 260)
    drone('sawtooth', 82.41, 0.04, 320)
    drone('sine', NOTE.E6, 0.006)
    scatter(2, () => burst('highpass', 4000, 0.03, 0.03))
    scatter(0.15, () => tone('square', [NOTE.A5, NOTE.C6, NOTE.E6, NOTE.G5][Math.floor(Math.random() * 4)], 0.02, 0.06))
  }

  return {
    paper,
    click() {
      const notes = [NOTE.A4, NOTE.C5, NOTE.D5, NOTE.E5, NOTE.G5, NOTE.A5]
      tone('sine', notes[Math.floor(Math.random() * notes.length)], paper ? 0.12 : 0.16, paper ? 0.1 : 0.09, paper ? 0 : -5)
    },
    resume() {
      if (ac.state === 'suspended') {
        ac.resume()
      }
    },
    close() {
      timers.forEach(clearTimeout)
      master.gain.linearRampToValueAtTime(0, ac.currentTime + 0.3)
      setTimeout(() => {
        stops.forEach(stop => {
          try {
            stop()
          } catch {}
        })
        ac.close()
      }, 400)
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

// Click diagnostics: a small readout in the chat's corner. Off in releases.
const DEBUG_CLICKS = false
const describe = el => {
  if (!el || !el.tagName) return String(el)
  const slot = el.getAttribute('data-slot')
  const role = el.getAttribute('data-role') || el.getAttribute('role')
  return el.tagName.toLowerCase() + (slot ? `[slot=${slot}]` : '') + (role ? `[role=${role}]` : '')
}
const debugLog = []
let debugBox = null
const debug = line => {
  if (!DEBUG_CLICKS) return
  debugLog.unshift(`${(performance.now() / 1000).toFixed(2)} ${line}`)
  debugLog.length = Math.min(debugLog.length, 12)
  if (!debugBox || !debugBox.isConnected) {
    debugBox = document.createElement('pre')
    Object.assign(debugBox.style, { position: 'fixed', left: '8px', bottom: '8px', zIndex: '99999', pointerEvents: 'none', margin: '0', padding: '6px 8px', font: '11px/1.35 Consolas, monospace', background: 'rgba(0,0,0,0.82)', color: '#7CFC9A', maxWidth: '760px', whiteSpace: 'pre-wrap' })
    document.body.appendChild(debugBox)
  }
  debugBox.textContent = debugLog.join('\n')
}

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

  const uniforms = () => ({ uDay: day, uPaper: look.paper, uTone: look.tone })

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
    // 30 fps is plenty for rain that moves a cell at a time.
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
    canvas.dataset.digitalRain = VERSION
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

      const blocker = ev.target?.closest?.(INTERACTIVE)
      debug(`surface down: target=${describe(ev.target)} button=${ev.button} ${blocker ? 'BLOCKED by ' + describe(blocker) : 'FIRE'}`)

      if (ev.button !== 0 || blocker) {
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
    const wantPaper = !!look?.paper

    if (sound && (!on || !look || sound.paper !== wantPaper)) {
      sound.close()
      sound = null
    }

    if (on && look && !sound) {
      sound = makeSound(wantPaper)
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
  const onWindowDown = ev => debug(`window down: target=${describe(ev.target)} inSurface=${!!ev.target?.closest?.('[data-chat-surface]')}`)
  if (DEBUG_CLICKS) window.addEventListener('pointerdown', onWindowDown, true)
  const timer = setInterval(sync, 500)
  sync()

  return {
    active: () => !!look,
    setSound,
    dispose() {
      clearInterval(timer)
      window.removeEventListener('pointerdown', onWindowDown, true)
      debugBox?.remove()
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
    label: soundOn ? 'Digital Rain: sound on' : 'Digital Rain: sound off',
    children: jsx('button', {
      type: 'button',
      'aria-label': soundOn ? 'Turn Digital Rain sound off' : 'Turn Digital Rain sound on',
      'aria-pressed': soundOn,
      className: 'inline-flex size-7 items-center justify-center rounded-md text-(--ui-text-tertiary) transition-colors hover:bg-(--chrome-action-hover) hover:text-foreground',
      onClick: toggle,
      children: jsx(Codicon, { name: soundOn ? 'unmute' : 'mute' })
    })
  })
}

const PALETTE_LOOKS = [
  ['green', 'Green rain', 'digital-rain', 'dark'],
  ['white', 'The white room', 'digital-rain', 'light'],
  ['rain-auto', 'Rain, following the system', 'digital-rain', 'system'],
  ['paper', 'Paper (warm grey)', 'digital-rain-paper', 'light'],
  ['sepia', 'Paper (sepia)', 'digital-rain-sepia', 'light'],
  ['slate', 'Paper (slate)', 'digital-rain-slate', 'light'],
  ['night', 'Night paper (keeps your tone)', null, 'dark'],
  ['paper-auto', 'Paper, following the system', null, 'system']
]

export default {
  id: ID,
  name: 'Digital Rain',
  register(ctx) {
    storage = ctx.storage

    for (const theme of THEMES) {
      ctx.register({ id: theme.name, area: THEMES_AREA, data: theme })
    }

    backdrops = createBackdrops(err => {
      host.notify?.({ kind: 'error', message: `Digital Rain could not start its backdrop: ${err?.message || err}` })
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

    ctx.register({ id: 'control', area: TITLEBAR_AREAS.right, order: 900, render: () => jsx(TitlebarControl, {}) })

    for (const [id, label, theme, mode] of PALETTE_LOOKS) {
      ctx.register({
        id: `look-${id}`,
        area: PALETTE_AREA,
        data: {
          id: `look-${id}`,
          label: `Digital Rain: ${label}`,
          keywords: ['digital rain', 'theme', 'matrix', 'paper', 'look', id],
          run: () => {
            let name = theme

            if (!name) {
              // Night paper / paper auto keep whichever paper tone is showing.
              const current = document.documentElement.dataset.hermesTheme
              name = LOOKS[current]?.paper ? current : 'digital-rain-paper'
            }

            if (!requestTheme(name)) {
              host.notify?.({ kind: 'error', message: `Digital Rain: the ${name} theme is not registered.` })

              return
            }

            $pendingMode.set(mode)
          }
        }
      })
    }
  }
}
