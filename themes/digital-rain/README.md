# Digital Rain

Falling columns of glyphs behind your conversation, drawn live on the GPU. This is the Hermes Desktop version of [claude-digital-rain](https://github.com/dontcallmejames/claude-digital-rain): the same shader math and the same 24 original glyphs, ported to WebGL.

![Green rain](previews/green-rain.jpg)

## The looks

Four themes, each with a light face and a dark face. Pick the theme in **Settings → Appearance**, and the app's Light / Dark / System switch picks the face. You can also use the `Digital Rain: …` commands in `Ctrl+K` / `⌘K`.

| Light | Dark |
|---|---|
| ![The white room](previews/white-room.jpg)<br>**Digital Rain**: the white room | ![Green rain](previews/green-rain.jpg)<br>**Digital Rain**: green rain |
| ![Paper](previews/paper.jpg)<br>**Digital Rain Paper**: warm grey e-ink | ![Night paper](previews/night-paper.jpg)<br>**Digital Rain Paper**: night paper |
| ![Sepia](previews/sepia.jpg)<br>**Digital Rain Paper, Sepia** | ![Sepia night](previews/sepia-night.jpg)<br>**Digital Rain Paper, Sepia**: at night |
| ![Slate](previews/slate.jpg)<br>**Digital Rain Paper, Slate** | ![Slate night](previews/slate-night.jpg)<br>**Digital Rain Paper, Slate**: at night |

## In the redesigned interface

In Hermes Desktop's redesigned interface the scene is the window's artwork, behind the rails, sidebar and chat, under the redesign's own veils. The theme recolours the redesign's tint and accent and sets its display face, and each message sits on its own frosted card so the scene shows around the text without getting in its way. In classic, the scene plays behind the chat and replies get the cards shown above.

| | |
|---|---|
| ![Digital Rain, dark](previews/redesign-digital-rain.jpg)<br>Digital Rain, dark | ![Digital Rain Paper, light](previews/redesign-digital-rain-paper.jpg)<br>Digital Rain Paper, light |

## Playing with it

- **Hover** over the background: the hidden glyphs between the drops come up around your pointer.
- **Click** the background: a ripple runs out through the rain and a burst of fast drops falls from where you clicked.
- **Sound**: the speaker button in the titlebar. With the rain you get a low machine-room hum and data ticks; on paper, a hush of room tone. It's off until you turn it on.

On the rain looks, replies become readout panels with corner brackets and your messages get a `>` caret. On paper, replies are paper cards set in a bookish serif.

## Install

**Windows (PowerShell)**

```powershell
$d = "$env:LOCALAPPDATA\hermes\desktop-plugins\digital-rain"
New-Item -ItemType Directory -Force $d | Out-Null
Invoke-WebRequest https://raw.githubusercontent.com/dontcallmejames/hermes-animated-themes/main/themes/digital-rain/plugin.js -OutFile "$d\plugin.js"
```

**macOS / Linux**

```bash
mkdir -p ~/.hermes/desktop-plugins/digital-rain
curl -fsSL https://raw.githubusercontent.com/dontcallmejames/hermes-animated-themes/main/themes/digital-rain/plugin.js -o ~/.hermes/desktop-plugins/digital-rain/plugin.js
```

Hermes Desktop picks the plugin up within a few seconds; no restart needed. If your Hermes home is somewhere else (a named profile, or `HERMES_HOME`), use **Settings → Plugins → reveal folder** to find the right `desktop-plugins` directory.

_The pictures in **The looks** are renders of the theme's own shader; the redesign pictures are screenshots of the real app._
