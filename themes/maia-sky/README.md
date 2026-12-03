# Maia Sky

A living sky for Maia, eldest of the Pleiades. Stars drift slowly over deep navy, with her sisters in the upper right and Maia's own star touched with gold. Constellation lines draw themselves, hold, and fade. A second theme turns the sky into an engraved astrolabe that rotates slowly.

![Celestial](previews/celestial.jpg)

## The looks

Two themes, each with a light face and a dark face. Pick the theme in **Settings → Appearance**, and the app's Light / Dark / System switch picks the face. You can also use the `Maia: …` commands in `Ctrl+K` / `⌘K`.

| Light | Dark |
|---|---|
| ![Observatory](previews/observatory.jpg)<br>**Maia**: the observatory, a vellum star chart | ![Celestial](previews/celestial.jpg)<br>**Maia**: celestial |
| ![Parchment astrolabe](previews/astrolabe-parchment.jpg)<br>**Maia Astrolabe**: sepia engraving on parchment | ![Brass astrolabe](previews/astrolabe-brass.jpg)<br>**Maia Astrolabe**: brass at night |

## In the redesigned interface

In Hermes Desktop's redesigned interface the scene is the window's artwork, behind the rails, sidebar and chat, under the redesign's own veils. The theme recolours the redesign's tint and accent and sets its display face, and each message sits on its own frosted card so the scene shows around the text without getting in its way. In classic, the scene plays behind the chat and replies get the cards shown above.

| | |
|---|---|
| ![Maia, dark](previews/redesign-maia.jpg)<br>Maia, dark | ![Maia Astrolabe, light](previews/redesign-maia-astrolabe.jpg)<br>Maia Astrolabe, light |

## Playing with it

- **Hover** over the background: the hidden star chart, its fainter stars and every constellation line come up around your pointer. On the astrolabe, the fine engraving sharpens.
- **Click** the background: a ripple of light runs outward and a shooting star falls from where you clicked.
- **Sound**: the speaker button in the titlebar. The sky gives a slow, breathing open fifth with far-off glassy chimes; the astrolabe, a quiet clockwork with the odd bell. It's off until you turn it on.

Replies sit on panels with gold corner marks and a small ✦, and your messages begin with a ✦. On the astrolabe, replies are set in serif.

The astrolabe is drawn procedurally: limb, hour ring, tropics, and almucantars for latitude 40°, with a rete of star pointers and a rule that turn in opposite directions.

## Install

**Windows (PowerShell)**

```powershell
$d = "$env:LOCALAPPDATA\hermes\desktop-plugins\maia-sky"
New-Item -ItemType Directory -Force $d | Out-Null
Invoke-WebRequest https://raw.githubusercontent.com/dontcallmejames/hermes-animated-themes/main/themes/maia-sky/plugin.js -OutFile "$d\plugin.js"
```

**macOS / Linux**

```bash
mkdir -p ~/.hermes/desktop-plugins/maia-sky
curl -fsSL https://raw.githubusercontent.com/dontcallmejames/hermes-animated-themes/main/themes/maia-sky/plugin.js -o ~/.hermes/desktop-plugins/maia-sky/plugin.js
```

Hermes Desktop picks the plugin up within a few seconds; no restart needed. If your Hermes home is somewhere else (a named profile, or `HERMES_HOME`), use **Settings → Plugins → reveal folder** to find the right `desktop-plugins` directory.

_The pictures in **The looks** are renders of the theme's own shader; the redesign pictures are screenshots of the real app._
