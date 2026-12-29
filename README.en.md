# Mamiya C3

[简体中文](README.md) · [Live camera model](https://c3.elio2026.me/?lang=en) · [Phone camera](https://c3.elio2026.me/mobile/?lang=en) · [3D downloads](https://github.com/a1581105331-afk/mamiya-c3/releases/tag/v1.0.0)

[![Mamiya C3 twin-lens reflex camera with Kodak Ektachrome E100](docs/images/C3-share.jpg)](https://c3.elio2026.me/?lang=en)

Open the waist-level finder, focus through the upper lens and expose a 6 × 6 frame through the lower one. The camera keeps track of the shutter, bellows, lens board and twelve exposures on a roll of 120 film.

## Try the camera

- [Explore the body](https://c3.elio2026.me/?lang=en#showcase) and switch between the 80 mm and 105 mm lens pairs.
- [Load a roll](https://c3.elio2026.me/?lang=en#film-demo) or use the [interactive guide](https://c3.elio2026.me/?lang=en#guide) to locate the 31 numbered controls.
- [Shoot a roll](https://c3.elio2026.me/?lang=en#e100) and export the slides, contact sheet and exposure log. In the street scene, keep the aperture fixed and try 1/500, 1/250 and 1/125 second. Compare the highlights on the car with the folds in the curtains.

![Street scene at three shutter speeds](docs/images/E100-bracket.png)

[Phone mode](https://c3.elio2026.me/mobile/?lang=en) uses the device camera or a photo you select. Camera access begins when you tap the camera button. The exposure controls change the simulation. The phone retains control over its physical camera. Download your photos before closing the tab.

The interface supports English, Simplified Chinese and Japanese.

## Run locally

Use Node.js 22 and a WebGL 2 browser.

```sh
git clone https://github.com/a1581105331-afk/mamiya-c3.git
cd mamiya-c3
npm ci
npm run dev
```

Open [the main site](http://127.0.0.1:4174/) or [phone mode](http://127.0.0.1:4174/mobile/). Restart the command after editing the source. To deploy, publish only the contents of `dist/` to a static host. Camera access requires HTTPS or a loopback origin.

## Model downloads

The interactive site builds its parts procedurally in [Three.js](src/camera/model.mjs). The browser runs the [mechanics](src/camera/mechanics.mjs), [optics](src/optics/glass-path.mjs) and [film transport](src/camera/transport/winding.mjs). The following static GLBs are optional, in metres, and can be imported into a 3D editor.

| Download | Size | View |
| --- | ---: | --- |
| [C3-80mm.glb](https://github.com/a1581105331-afk/mamiya-c3/releases/download/v1.0.0/C3-80mm.glb) | 150 MiB | Standard 80 mm pair |
| [C3-105mm.glb](https://github.com/a1581105331-afk/mamiya-c3/releases/download/v1.0.0/C3-105mm.glb) | 149 MiB | 105 mm pair |
| [C3-open.glb](https://github.com/a1581105331-afk/mamiya-c3/releases/download/v1.0.0/C3-open.glb) | 144 MiB | Open back with the empty spool below |

[SHA-256 checksums](https://github.com/a1581105331-afk/mamiya-c3/releases/download/v1.0.0/SHA256SUMS.txt) cover the published files. Independently generated files may embed the same textures in a different order.

With Google Chrome installed, run `npm run export:models` for all three GLBs and preview images, or `npm run export:models -- ./my-models` to choose an output directory. Set `CHROME_PATH` if Chrome is outside its default macOS location.

## Source guide

| Directory | Start here |
| --- | --- |
| [src/](src/) | The [web entry point](src/main.mjs) connects the [camera](src/camera/), [optics](src/optics/), [lights](src/render/) and [E100 simulation](src/film/). |
| [小红书/](小红书/) | The [mobile entry point](小红书/src/app.mjs) serves both mobile browsers and the Xiaohongshu mini tool. |
| [assets/](assets/) | Scenes, the initial camera frame and mechanical sound effects. |
| [scripts/](scripts/) | [Build the site](scripts/build.mjs), serve it locally or [export GLBs](scripts/export-models.mjs). |
| [tests/](tests/) | Unit, clearance, rendering and browser tests. |
| [docs/](docs/) | [Camera guide](docs/使用说明.md), [mechanical references](docs/结构核对.md), [model checks](docs/建模与验证.md) and [film simulation](docs/E100.md) in Chinese. |

## Builds and tests

| Command | Output |
| --- | --- |
| `npm run build:web` | Static site and mobile camera in `dist/` |
| `npm run build` | Two copies of the offline app, `index.html` and `展厅.html` |
| `npm run build:technical` | Local study tools in `.lab/` and a dimensions page |
| `npm run build:mini` | Xiaohongshu mini tool in `小红书/Mamiya-C3-E100.zip` |
| `npm test` | Mechanics, geometry, optics and exposure response |
| `npm run test:mobile` | Viewfinder quality, exposure and slide colour |
| `npm run test:site` | Chrome interaction tests after the offline build |
| `npm run test:share` | Social preview and compressed files after the web build |

This independent educational reconstruction uses measurements and visual estimates. It is unsuitable for manufacturing. The E100 rendering approximates published curves. Camera processing and display characteristics affect the result.

[MIT license](LICENSE) · [Third-party notices](docs/THIRD_PARTY.md) · [Scene sources and film model](docs/E100.md) · [Modelling notes](docs/建模与验证.md)
