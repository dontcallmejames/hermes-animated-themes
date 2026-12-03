/**
 * Neon Coast for Hermes Desktop.
 *
 * A painted Florida coast behind the conversation, lit by the real sky: the
 * sun and moon are where they actually are for you right now, the moon in
 * tonight's phase. The city's windows and neon come on as the sun goes down,
 * the bay mirrors the sky and glitters, palms stir and clouds drift. Hover
 * for heat shimmer; click the background and patrol lights wash the window,
 * as if a car had pulled up behind you.
 *
 * Two themes. The app's Light / Dark / System switch picks the colours of
 * the window around the scene; the scene itself follows the sky.
 *   neon-coast         the live sky
 *   neon-coast-sunset  a sunset that never quite ends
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
const VERSION = '0.3.0'

// ENGINE-BEGIN
const FRAG = `__FRAG__`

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

  // The painted layers. Each starts as one dark pixel until its image loads.
  const units = {}
  const texture = (name, unit) => {
    const tex = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]))
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.uniform1i(u(name), unit)
    units[name] = { tex, unit }
  }

  const st = { w: 1, h: 1, dpr: 1, hx: -1e5, hy: -1e5, presence: 0, target: 0, over: 0, presses: [], fx: null, fw: null }
  const pressBuf = new Float32Array(16)

  return {
    /** Make a sampler uniform available, then fill it from an image when ready. */
    texture,
    upload(name, img) {
      const t = units[name]
      gl.activeTexture(gl.TEXTURE0 + t.unit)
      gl.bindTexture(gl.TEXTURE_2D, t.tex)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
      // Mipmaps give the shader cheap blurred reads (the plants' wind weight).
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    },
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

// ── Where the sun and moon are ─────────────────────────────────────────────
//
// Low-precision formulas (after Meeus, as used by SunCalc): good to a fraction
// of a degree, plenty for a sky. Angles out are degrees; azimuth is a compass
// bearing, 0 north, 90 east.

const RAD = Math.PI / 180
const E = RAD * 23.4397

function skyNow(date, lat, lon) {
  const d = date.valueOf() / 86400000 - 0.5 + 2440588 - 2451545
  const lw = RAD * -lon
  const phi = RAD * lat
  const ra = (l, b) => Math.atan2(Math.sin(l) * Math.cos(E) - Math.tan(b) * Math.sin(E), Math.cos(l))
  const dec = (l, b) => Math.asin(Math.sin(b) * Math.cos(E) + Math.cos(b) * Math.sin(E) * Math.sin(l))
  const sidereal = RAD * (280.16 + 360.9856235 * d) - lw
  const place = (r, dc) => {
    const H = sidereal - r
    const alt = Math.asin(Math.sin(phi) * Math.sin(dc) + Math.cos(phi) * Math.cos(dc) * Math.cos(H))
    const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dc) * Math.cos(phi))
    return [alt / RAD, ((az / RAD + 180) % 360 + 360) % 360]
  }

  // Sun
  const M = RAD * (357.5291 + 0.98560028 * d)
  const C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M))
  const sunL = M + C + RAD * 102.9372 + Math.PI
  const sunRa = ra(sunL, 0)
  const sunDec = dec(sunL, 0)
  const [sunAlt, sunAz] = place(sunRa, sunDec)

  // Moon
  const Lm = RAD * (218.316 + 13.176396 * d)
  const Mm = RAD * (134.963 + 13.064993 * d)
  const F = RAD * (93.272 + 13.22935 * d)
  const ml = Lm + RAD * 6.289 * Math.sin(Mm)
  const mb = RAD * 5.128 * Math.sin(F)
  const mRa = ra(ml, mb)
  const mDec = dec(ml, mb)
  let [moonAlt, moonAz] = place(mRa, mDec)
  moonAlt += 0.017 / Math.tan((moonAlt + 10.26 / (moonAlt + 5.1)) * RAD) // refraction

  // Phase from the sun-moon elongation: 0 new, 0.5 full.
  const phi2 = Math.acos(Math.sin(sunDec) * Math.sin(mDec) + Math.cos(sunDec) * Math.cos(mDec) * Math.cos(sunRa - mRa))
  const inc = Math.atan2(149598000 * Math.sin(phi2), 385001 - 149598000 * Math.cos(phi2))
  const angle = Math.atan2(Math.cos(sunDec) * Math.sin(sunRa - mRa), Math.sin(sunDec) * Math.cos(mDec) - Math.cos(sunDec) * Math.sin(mDec) * Math.cos(sunRa - mRa))
  const moonPhase = 0.5 + (0.5 * inc * (angle < 0 ? -1 : 1)) / Math.PI

  return { uSunAlt: sunAlt, uSunAz: sunAz, uMoonAlt: moonAlt, uMoonAz: moonAz, uMoonPhase: moonPhase }
}
// ENGINE-END

// The painted coast (original artwork made for this theme), inlined by build.py.
const ART = { uDayTex: '__ART_DAY__', uNightTex: '__ART_NIGHT__', uMaskTex: '__ART_MASK__' }

// ── Where you are, roughly ─────────────────────────────────────────────────
//
// The live sky needs a latitude and longitude. Nothing is asked for and
// nothing leaves the machine: it is read from the computer's time zone, which
// is close enough for sunset to land within a few minutes.

const ZONES = {
  'America/New_York': [40.7, -74], 'America/Detroit': [42.3, -83], 'America/Toronto': [43.7, -79.4],
  'America/Chicago': [41.9, -87.6], 'America/Denver': [39.7, -105], 'America/Phoenix': [33.4, -112],
  'America/Los_Angeles': [34.05, -118.2], 'America/Vancouver': [49.3, -123.1], 'America/Anchorage': [61.2, -149.9],
  'Pacific/Honolulu': [21.3, -157.9], 'America/Mexico_City': [19.4, -99.1], 'America/Sao_Paulo': [-23.5, -46.6],
  'America/Argentina/Buenos_Aires': [-34.6, -58.4], 'Europe/London': [51.5, -0.1], 'Europe/Dublin': [53.3, -6.3],
  'Europe/Paris': [48.9, 2.35], 'Europe/Berlin': [52.5, 13.4], 'Europe/Madrid': [40.4, -3.7], 'Europe/Rome': [41.9, 12.5],
  'Europe/Amsterdam': [52.4, 4.9], 'Europe/Stockholm': [59.3, 18.1], 'Europe/Moscow': [55.8, 37.6], 'Africa/Cairo': [30, 31.2],
  'Africa/Johannesburg': [-26.2, 28], 'Asia/Dubai': [25.2, 55.3], 'Asia/Kolkata': [19.1, 72.9], 'Asia/Singapore': [1.35, 103.8],
  'Asia/Shanghai': [31.2, 121.5], 'Asia/Hong_Kong': [22.3, 114.2], 'Asia/Tokyo': [35.7, 139.7], 'Asia/Seoul': [37.6, 127],
  'Australia/Sydney': [-33.9, 151.2], 'Australia/Melbourne': [-37.8, 145], 'Australia/Perth': [-31.95, 115.9],
  'Pacific/Auckland': [-36.85, 174.8]
}

function whereAmI() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''

  if (ZONES[zone]) {
    return ZONES[zone]
  }

  // Unknown zone: longitude from the standard offset, a temperate latitude
  // on the right side of the equator.
  const jan = new Date(new Date().getFullYear(), 0, 1).getTimezoneOffset()
  const jul = new Date(new Date().getFullYear(), 6, 1).getTimezoneOffset()
  const south = /^(Australia|Antarctica|Pacific\/(Auckland|Fiji))|America\/(Argentina|Santiago|Sao_Paulo|Montevideo)|Africa\/(Johannesburg|Maputo)/.test(zone)

  return [south ? -33 : 38, -Math.max(jan, jul) / 4]
}

// ── Looks ───────────────────────────────────────────────────────────────────
//
// live: the sky follows the real sun and moon where you are.
// sunset: the sun is always going down, slowly, over and over.
// day, dusk, night: the sky held at one time of day. Everything else in the
// scene (water, clouds, palms, lights) keeps moving.

const LOOKS = {
  'neon-coast': { sky: 'live', sound: 'coast' },
  'neon-coast-sunset': { sky: 'sunset', sound: 'sunset' },
  'neon-coast-day': { sky: 'day', sound: 'coast' },
  'neon-coast-dusk': { sky: 'dusk', sound: 'sunset' },
  'neon-coast-night': { sky: 'night', sound: 'coast' }
}

// The held skies. The moon drifts a few degrees back and forth over twenty
// minutes so it's alive without wandering off.
const HELD = {
  day: () => ({ uSunAlt: 38, uSunAz: 195, uMoonAlt: -20, uMoonAz: 90, uMoonPhase: 0.5 }),
  dusk: s => ({ uSunAlt: -6.5, uSunAz: 250, uMoonAlt: 19 + 1.5 * s, uMoonAz: 226 + 3 * s, uMoonPhase: 0.16 }),
  night: s => ({ uSunAlt: -32, uSunAz: 330, uMoonAlt: 26 + 2 * s, uMoonAz: 205 + 5 * s, uMoonPhase: 0.6 })
}

/** The sky's uniforms for a look at a moment. */
function skyFor(look, date, place) {
  const real = skyNow(date, place[0], place[1])

  if (look.sky === 'live') {
    return real
  }

  if (HELD[look.sky]) {
    return HELD[look.sky](Math.sin((date.valueOf() / 1000 / 1200) * Math.PI * 2))
  }

  // A held sunset: the sun sinks from 9 degrees to 4 below over twelve
  // minutes, then the scene fades back to the start, low in the west. The
  // moon keeps its real phase and sits up in the south-east.
  const cycle = (date.valueOf() / 1000 / 720) % 1
  return { uSunAlt: 9 - 13 * cycle, uSunAz: 262, uMoonAlt: 24, uMoonAz: 140, uMoonPhase: real.uMoonPhase }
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
${classic(name)} [data-slot="aui_assistant-message-content"] {
  padding: 16px 20px;
  border: 1.5px solid var(--nc-edge);
  border-radius: 10px;
  box-shadow: 0 0 0 1px var(--nc-edge2) inset, 0 0 18px var(--nc-glow), 0 0 2px var(--nc-edge);
  background: ${cardFill('var(--nc-card)')};
  ${frost}
}
${classic(name)} [data-slot="aui_assistant-message-content"] :is(h1, h2, h3) {
  font-family: ${DISPLAY};
  font-weight: 400;
  letter-spacing: 0.02em;
  color: var(--nc-head);
  text-shadow: 2px 2px 0 var(--nc-shadow), 0 0 12px var(--nc-glow);
}
${classic(name)} [data-slot="aui_assistant-message-content"] h4 {
  font-family: ${SCRIPT};
  font-size: 1.5em;
  font-weight: 400;
  color: var(--nc-edge2);
}
/* The display face where it is always seen: the big lettering across an
   empty chat, and dialog titles. */
${classic(name)} .wordmark {
  font-family: ${DISPLAY};
  font-weight: 400;
  letter-spacing: 0.03em;
  color: var(--nc-head);
  mix-blend-mode: normal;
  text-shadow: 3px 3px 0 var(--nc-shadow), 0 0 22px var(--nc-glow);
}
${classic(name)} [data-slot="dialog-title"] {
  font-family: ${DISPLAY};
  font-weight: 400;
  letter-spacing: 0.02em;
  color: var(--nc-head);
}
${classic(name)} [data-slot="aui_user-message-text"]::before {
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

// The held looks reuse the live and sunset cards.
const recolour = (css, from, to) => css.split(`"${from}"`).join(`"${to}"`)
const DAY_CSS = recolour(COAST_CSS, 'neon-coast', 'neon-coast-day')
const NIGHT_CSS = recolour(COAST_CSS, 'neon-coast', 'neon-coast-night')
const DUSK_CSS = recolour(SUNSET_CSS, 'neon-coast-sunset', 'neon-coast-dusk')

const TYPE = { fontUrl: FONT_URL }

const THEMES = [
  {
    name: 'neon-coast',
    label: 'Neon Coast',
    description: 'A painted coast under the real sky: live sun, moon and city lights',
    colors: DAYLIGHT,
    darkColors: NIGHT,
    typography: TYPE,
    customCSS: COAST_CSS
  },
  {
    name: 'neon-coast-sunset',
    label: 'Neon Coast Sunset',
    description: 'The painted coast at sunset, the sun forever going down',
    colors: GOLDEN,
    darkColors: DUSK,
    typography: TYPE,
    customCSS: SUNSET_CSS
  },
  {
    name: 'neon-coast-day',
    label: 'Neon Coast Day',
    description: 'The painted coast held at midday: bright sun, drifting clouds',
    colors: DAYLIGHT,
    darkColors: NIGHT,
    typography: TYPE,
    customCSS: DAY_CSS
  },
  {
    name: 'neon-coast-dusk',
    label: 'Neon Coast Dusk',
    description: 'The painted coast just after sunset, the city lighting up under a crescent moon',
    colors: GOLDEN,
    darkColors: DUSK,
    typography: TYPE,
    customCSS: DUSK_CSS
  },
  {
    name: 'neon-coast-night',
    label: 'Neon Coast Night',
    description: 'The painted coast at night: the city in neon, the moon over the bay',
    colors: DAYLIGHT,
    darkColors: NIGHT,
    typography: TYPE,
    customCSS: NIGHT_CSS
  }
]

const COAST_FACES = {
  dark: { display: DISPLAY, ground: '#0d0820', tint: '#7b2cff', accent: '#ff3ea5', on: '#0d0820', inkLight: '#d12a73', inkDark: '#ff7cc4', raised: '#1a1036', composer: '#170d30', stage: 60, panel: 82 },
  light: { display: DISPLAY, ground: '#fff4ea', tint: '#19a9b8', accent: '#d12a73', on: '#ffffff', inkLight: '#d12a73', inkDark: '#ff7cc4', raised: '#ffffff', composer: '#ffffff', stage: 62, panel: 80 }
}
const SUNSET_FACES = {
  dark: { display: DISPLAY, ground: '#1a0f2e', tint: '#a03a8a', accent: '#ff9e5e', on: '#1a0f2e', inkLight: '#c2410c', inkDark: '#ffb27f', raised: '#2a1843', composer: '#24153c', stage: 60, panel: 84 },
  light: { display: DISPLAY, ground: '#fff0d9', tint: '#f0703a', accent: '#c2410c', on: '#fffaf1', inkLight: '#c2410c', inkDark: '#ffb27f', raised: '#fffaf1', composer: '#fffaf1', stage: 62, panel: 80 }
}
const FACES = {
  'neon-coast': COAST_FACES,
  'neon-coast-day': COAST_FACES,
  'neon-coast-night': COAST_FACES,
  'neon-coast-sunset': SUNSET_FACES,
  'neon-coast-dusk': SUNSET_FACES
}

for (const theme of THEMES) {
  theme.customCSS += portalLayer(theme.name, FACES[theme.name])
}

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
// The redesign's single, whole-window host.
const WINDOW = 'window'

function createBackdrops(onError, onPress) {
  const entries = new Map() // surface -> entry
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
  const start = performance.now()
  let look = null
  let day = 0
  const place = whereAmI()
  let skyCache = null
  let skyAt = 0
  // Decode the painted layers once, then share them with every canvas.
  const art = Object.entries(ART).map(([name, src]) => {
    const img = new Image()
    const entry = { name, img, ready: false }
    img.onload = () => {
      entry.ready = true
      for (const e of entries.values()) {
        e.engine.upload(name, img)
        e.dirty = true
      }
      drawAll(true)
    }
    img.src = src
    return entry
  })
  let raf = 0
  let last = 0
  let failed = false
  let sound = null
  let soundOn = false

  const clock = () => (performance.now() - start) / 1000

  // The sun moves a quarter of a degree a minute, so ten seconds is fine.
  const uniforms = () => {
    const ms = Date.now()
    if (!skyCache || ms - skyAt > 10000 || skyCache.look !== look) {
      skyCache = { look, values: skyFor(look, new Date(ms), place) }
      skyAt = ms
    }
    return skyCache.values
  }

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

  // The redesign paints its artwork behind the whole window and lays its panels over it as
  // veils, so there the scene is ONE canvas behind everything. Classic gets one per chat surface.
  const attach = host => {
    const whole = host === WINDOW
    const canvas = document.createElement('canvas')
    canvas.dataset.neonCoast = VERSION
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

    for (const a of art) {
      engine.texture(a.name, Object.keys(ART).indexOf(a.name))
      if (a.ready) {
        engine.upload(a.name, a.img)
      }
    }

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
      onPress?.({ day, reduced: reduce.matches })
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
  // With Reduce Motion the scene is a still, but the sky still keeps time.
  const skyTimer = setInterval(() => {
    if (reduce.matches && look) {
      drawAll(true)
    }
  }, 60000)
  sync()

  return {
    active: () => !!look,
    setSound,
    dispose() {
      clearInterval(timer)
      clearInterval(skyTimer)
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
  ['live-dark', 'Live sky, dark window', 'neon-coast', 'dark'],
  ['live-light', 'Live sky, light window', 'neon-coast', 'light'],
  ['live-auto', 'Live sky, following the system', 'neon-coast', 'system'],
  ['sunset-light', 'Sunset, golden window', 'neon-coast-sunset', 'light'],
  ['sunset-dark', 'Sunset, dusk window', 'neon-coast-sunset', 'dark'],
  ['sunset-auto', 'Sunset, following the system', 'neon-coast-sunset', 'system'],
  ['day', 'Day', 'neon-coast-day', 'system'],
  ['dusk', 'Dusk', 'neon-coast-dusk', 'system'],
  ['night', 'Night', 'neon-coast-night', 'dark']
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
