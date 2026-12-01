# Hermes Animated Themes

Animated, interactive themes for the [Hermes Agent](https://github.com/NousResearch/hermes-agent) desktop app. Each theme draws a living backdrop behind your conversation on the GPU, reacts to your pointer and restyles the chat to match.

Pick the ones you like. Every theme is a single self-contained file, and a theme's variants come together in one install.

## The themes

| | Theme | Looks | Install |
|---|---|---|---|
| [![Digital Rain](docs/digital-rain.jpg)](themes/digital-rain) | **[Digital Rain](themes/digital-rain)**<br>Falling columns of glyphs. Hover shows the code between the drops, and a click sends a ripple and a burst of fast drops. | Green rain, the white room, paper, sepia, slate and their night papers (8 looks) | [how](themes/digital-rain#install) |
| [![Maia Sky](docs/maia-sky.jpg)](themes/maia-sky) | **[Maia Sky](themes/maia-sky)**<br>A slow starfield with the Pleiades and constellation lines that draw themselves, plus an engraved astrolabe that turns. Hover shows the star chart, and a click sends a shooting star. | Celestial, observatory, brass astrolabe, parchment astrolabe (4 looks) | [how](themes/maia-sky#install) |
| [![Neon Coast](docs/neon-coast.jpg)](themes/neon-coast) | **[Neon Coast](themes/neon-coast)**<br>A painted Florida coast under the real sky: the sun and moon where they really are for you, the moon in tonight's phase, city lights coming on at dusk. A click washes the window in patrol lights from behind you. | Live sky, endless sunset, day, dusk, night (5 themes, light or dark window) | [how](themes/neon-coast#install) |

## How it works

Each theme is a [Hermes Desktop plugin](https://hermes-agent.nousresearch.com/docs) (one plain JavaScript file) that:

- registers its looks as normal themes, so they show in **Settings → Appearance** next to the built-in ones;
- pairs each light look with a dark one, so the app's **Light / Dark / System** switch moves between them;
- adds `⌘K` / `Ctrl+K` commands to jump straight to any look;
- puts a speaker button in the titlebar for an optional soundscape (**off** until you turn it on).

The motion is gentle on purpose. Nothing flickers faster than about once a second, and the backdrop dims behind the reading column. With **Reduce Motion** on in your OS, you get a still frame.

## Remove a theme

Delete its folder from `desktop-plugins`, or switch it off in **Settings → Plugins**. Your previous theme choice comes back.

## Good to know

Hermes Desktop has no official plugin slot behind the chat yet. These themes insert their canvas into the chat area themselves and make one layer above it transparent. If a Desktop update changes that layout, the animation can disappear. The colours and message styles keep working, and a fix here is usually one line. Each theme also hides Hermes's faint built-in statue backdrop, only while that theme is active.

## Making a theme

Every theme folder has the same shape:

| Path | What it holds |
|---|---|
| `plugin.js` | the built plugin, the only file people install |
| `src/plugin.src.js` | themes, message styles, backdrop manager, sound, commands |
| `src/*.frag` | the GLSL ES 3.0 shader |
| `src/harness.html` | a standalone page for rendering the shader in a browser |
| `build.py` | inlines the shader into `plugin.js` and writes `dev/harness.html` |
| `previews/` | a render of each look |

Edit `src/`, run `python build.py` and copy `plugin.js` into your `desktop-plugins/<theme>/` folder. To test the shader without the app, open `dev/harness.html?day=0&t=40&hx=300&hy=300&px=600&py=200`. `day` picks the light or dark face, `t` the time, `hx`/`hy` a hover point and `px`/`py` a click.

## License

MIT. See [LICENSE](LICENSE).
