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
