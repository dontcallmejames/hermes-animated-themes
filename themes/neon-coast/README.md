# Neon Coast

A painted Florida coast behind your conversation, under the real sky. The sun and moon are where they actually are for you right now, and the moon shows tonight's phase. As the sun goes down the city's windows come on one by one and its neon trim lights up. The bay mirrors the sky and glitters, the palms stir, and clouds drift past.

![The live sky at sunset](previews/sunset-live.jpg)

## The looks

Five themes. Pick one in **Settings → Appearance**. The app's Light / Dark / System switch sets the colours of the window around the scene. You can also use the `Neon Coast: …` commands in `Ctrl+K` / `⌘K`.

- **Neon Coast**: the live sky. Day, sunset, dusk, night and dawn arrive when they really do where you are.
- **Neon Coast Sunset**: a sunset that never quite ends. The sun sinks behind the city over twelve minutes, then starts again.
- **Neon Coast Day**, **Neon Coast Dusk**, **Neon Coast Night**: the sky held at one time of day, whatever the clock says. Dusk has a young crescent moon over the city and Night a bright gibbous moon; each drifts a little. The water, clouds, palms and city lights keep moving as usual.

| Day | Dusk | Night |
|---|---|---|
| ![Neon Coast Day](previews/held-day.jpg) | ![Neon Coast Dusk](previews/held-dusk.jpg) | ![Neon Coast Night](previews/held-night.jpg) |

### The live sky through a day

| | |
|---|---|
| ![Midday](previews/day.jpg)<br>**Neon Coast**, early afternoon | ![Sunset](previews/sunset-live.jpg)<br>**Neon Coast**, sunset |
| ![Night, with the moon](previews/night-moon.jpg)<br>**Neon Coast**, night with a waning moon | ![Before dawn](previews/before-dawn.jpg)<br>**Neon Coast**, before dawn |
| ![Neon Coast Sunset](previews/sunset-theme.jpg)<br>**Neon Coast Sunset** | |

### Where the sky comes from

The sun and moon positions are worked out on your computer from the date, the time and roughly where you are. "Roughly where you are" comes from your computer's time zone, so no location permission is asked for and nothing leaves the machine. Sunset lands within a few minutes of the real one. The view faces west-southwest across the bay, so the sun sets behind the city, and the sky is widened so the moon stays in view from moonrise to moonset.

## In the redesigned interface

In Hermes Desktop's redesigned interface the scene is the window's artwork, behind the rails, sidebar and chat, under the redesign's own veils. The theme recolours the redesign's tint and accent and sets its display face, and each message sits on its own frosted card so the scene shows around the text without getting in its way. In classic, the scene plays behind the chat and replies get the cards shown above.

| | |
|---|---|
| ![Neon Coast Night](previews/redesign-neon-coast.jpg)<br>Neon Coast Night | ![Neon Coast Sunset, light window](previews/redesign-neon-coast-sunset.jpg)<br>Neon Coast Sunset, light window |

## Playing with it

- **Hover** over the background for a little heat shimmer and a warm glow.
- **Click** the background: patrol lights wash over the whole window, red from the lower left and blue from the lower right, as if a car had pulled up behind you. They fade after a few seconds.
- **Sound**: the speaker button in the titlebar gives surf on the sand under a slow synth pad. It's off until you turn it on.

Replies sit on signboard cards with a two-colour neon edge. Headings are set big and chunky, and your messages get a small ▸.

With **Reduce Motion** on, the scene holds still but the sky still keeps time, redrawn once a minute, and a click gives one soft pulse.

## The heading font

Headings use **Pricedown** if it's installed on your computer. It's the classic chunky retro face, free to install on your own machine under the Typodermic Desktop License. It isn't bundled here: that licence allows installing it on your own computer but not shipping the font inside a plug-in or sharing the file. Without it, headings use **Rammetto One**, an SIL Open Font License face loaded from Google Fonts.

To get Pricedown:

1. Download it from [Typodermic](https://typodermicfonts.com/pricedown/) or [DaFont](https://www.dafont.com/pricedown.font) (an authorised source).
2. Unzip it, right-click **Pricedown Bl.otf**, and choose **Install** (Windows) or open it and click **Install Font** (macOS).
3. Quit and reopen Hermes Desktop. It reads the list of installed fonts when it starts.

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

_The pictures in **The looks** are renders of the theme's own shader; the redesign pictures are screenshots of the real app. The coast is original artwork made for this theme with an image model, then relit and animated live by the shader. Neon Coast is not affiliated with or endorsed by any game publisher._

The plugin file is about 900 KB because the painting is built into it.
