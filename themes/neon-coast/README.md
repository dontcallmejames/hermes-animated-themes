# Neon Coast

A sun-soaked Florida coast drawn live behind your conversation. Palms sway on the beach and the ocean is full of glints. Across the bay, a skyline's windows and neon trim come on as the sun goes down.

![Golden hour](previews/golden-hour.jpg)

## The looks

Two themes, each with a light face and a dark face. Pick the theme in **Settings → Appearance**, and the app's Light / Dark / System switch picks the face. You can also use the `Neon Coast: …` commands in `Ctrl+K` / `⌘K`.

| Light | Dark |
|---|---|
| ![Daylight beach](previews/daylight.jpg)<br>**Neon Coast**: daylight beach | ![Neon night](previews/neon-night.jpg)<br>**Neon Coast**: neon night |
| ![Golden hour](previews/golden-hour.jpg)<br>**Neon Coast Sunset**: golden hour | ![Dusk](previews/dusk.jpg)<br>**Neon Coast Sunset**: dusk |

## Playing with it

- **Hover** over the background for a little heat shimmer and a glow, and the skyline's neon brightens near your pointer.
- **Click** the background: patrol lights wash over the whole window, red from the lower left and blue from the lower right, as if a car had pulled up behind you. They fade after a few seconds.
- **Sound**: the speaker button in the titlebar gives surf on the sand under a slow synth pad. It's off until you turn it on.

Replies sit on signboard cards with a two-colour neon edge that glows at night. Headings are set big and chunky, and your messages get a small ▸.

## The heading font

Headings use **Pricedown** if it's installed on your computer. It's the classic chunky retro face, and it's free to download from [Typodermic](https://typodermicfonts.com/pricedown/) for use on your own machine. It isn't bundled here, because its licence doesn't allow redistributing the font file. Without it, headings use **Rammetto One**, an SIL Open Font License face loaded from Google Fonts.

## Install

**Windows (PowerShell)**

```powershell
$d = "$env:LOCALAPPDATA\hermes\desktop-plugins\neon-coast"
New-Item -ItemType Directory -Force $d | Out-Null
Invoke-WebRequest https://raw.githubusercontent.com/dontcallmejames/hermes-animated-themes/main/themes/neon-coast/plugin.js -OutFile "$d\plugin.js"
```

**macOS / Linux**

```bash
mkdir -p ~/.hermes/desktop-plugins/neon-coast
curl -fsSL https://raw.githubusercontent.com/dontcallmejames/hermes-animated-themes/main/themes/neon-coast/plugin.js -o ~/.hermes/desktop-plugins/neon-coast/plugin.js
```

Hermes Desktop picks the plugin up within a few seconds; no restart needed. If your Hermes home is somewhere else (a named profile, or `HERMES_HOME`), use **Settings → Plugins → reveal folder** to find the right `desktop-plugins` directory.

_The pictures are renders of the theme's own shader, not screenshots of the app. Neon Coast is an original scene, not affiliated with or endorsed by any game publisher._
