# Third-party notices

This is an unofficial community project. It is not endorsed by or affiliated
with Gaijin Entertainment.

War Thunder and related names, vehicle names, images, and trademarks belong to
their respective owners. The MIT license in this repository applies to the
project's original source code and project files only; it does not grant rights
to third-party data or assets.

The exterior hit marks in `src/shot/hit-marks.webp` use four tiles (0, 1, 8,
12) from the War Thunder client's `fx.dxp.bin` texture `bullet_holes_diff`.

`Data/fonts/wt-symbol.woff2` is the game's `ttfs/symbols_skyquake.ttf`
from `ui/fonts.vromfs.bin`, compressed for web delivery. The original font
(SHA-256 `11f5cc31afe1afa266317cf2e94b5955b8af2af698086b402a2406ad5a91bf7a`)
and its vehicle insignia belong to Gaijin Entertainment.

The files under `Data/` contain generated or transformed reference data. Source
metadata is retained inside the relevant JSON files. Principal upstream sources
include:

- [War Thunder Wiki](https://wiki.warthunder.com/)
- [War Thunder Datamine](https://github.com/gszabi99/War-Thunder-Datamine)

Replay mission translations and vehicle country mappings under `src/replays/`
retain their pinned game-data source URLs. Country flag SVGs under
`src/replays/flags/` come from the War Thunder Wiki country icons.

Vehicle class SVGs under `Data/vehicle-class-icons/` come from the official
War Thunder Wiki's `/static/class_icon/` assets. Their source URLs and SHA-256
hashes are recorded in that directory's `manifest.json`. These game symbols
remain third-party assets and are not covered by the project's MIT license.

Ground battle maps under `/map/` use mission areas from the War Thunder Datamine.
The tactical map images in `Data/maps/ground/` are exported from the game's own
texture packs and remain the property of Gaijin Entertainment. The export tool
(`tools/build-ground-map-images.mjs`) runs locally and is not part of the published
site; its Oodle Leviathan decoder (`tools/oodle.mjs`) follows the structure of
[ooz](https://github.com/powzix/ooz) (GPL-3.0).

Air-map ground target symbols in `src/maps/air-symbols/` use Gaijin Entertainment's
game UI atlas. Ground-unit glyphs and their display sizes follow the in-match
`radar.mapIcons` entries in `config/hud.blk` from game data snapshot
`3f84b451d8d4d9e2f6dded7c0797a681b8764a62`.

Users redistributing the data are responsible for complying with the terms and
rights that apply to the corresponding upstream sources.

The UID listing under `/blacklist/` uses publicly published JSON from
[WarThunderUIDGuard](https://github.com/elainasamae/WarThunderUIDGuard).
Application information is sent through [FormSubmit](https://formsubmit.co/),
whose [privacy policy](https://formsubmit.co/privacy.pdf) governs its handling.

The 3D trajectory page uses [Three.js](https://threejs.org/), distributed under
the MIT license. Its license is preserved in `Data/licenses/three-LICENSE.txt`
and included in the static output under `/licenses/three-LICENSE.txt`.

The market page (`/market/`) draws its charts with TradingView
[Lightweight Charts](https://www.tradingview.com/lightweight-charts/) (Copyright TradingView,
Inc.), distributed under the Apache License 2.0. Its license is preserved in
`Data/licenses/lightweight-charts-LICENSE.txt` and included in the static output under
`/licenses/lightweight-charts-LICENSE.txt`. Market prices come from the Gaijin Market
(trade.gaijin.net) and remain Gaijin Entertainment's data.

The Barlow Condensed font is bundled locally through Fontsource under the SIL
Open Font License 1.1. Its license is included at `/licenses/barlow-condensed-LICENSE.txt`.

The standalone replay authorization service uses [Tough Cookie](https://github.com/salesforce/tough-cookie),
under the BSD-3-Clause license. Its license is included at `/licenses/tough-cookie-LICENSE.txt`.
Its TLDts dependencies use the MIT license, preserved at `/licenses/tldts-LICENSE.txt`.

Replay timeline wire-format handling, including the ground vehicle state sync used for the
replay tracks on `/map/` and the experimental replay analysis on `/replays/`, is based on the documented formats in
[WrplReplayParser](https://github.com/LivingTheDagor/WrplReplayParser), BSD-3-Clause.
Its notice is retained at `/licenses/WrplReplayParser-LICENSE.txt`. The net delta decoding
(`src/replays/timeline-tracks.ts`) follows the Dagor Engine sources bundled with it
([DagorEngine](https://github.com/GaijinEntertainment/DagorEngine), BSD-3-Clause).
Zstandard decompression uses [fzstd](https://github.com/101arrowz/fzstd), MIT,
with its license at `/licenses/fzstd-LICENSE.txt`.
The tech tree image export uses [html-to-image](https://github.com/bubkoo/html-to-image), MIT,
with its license at `/licenses/html-to-image-LICENSE.txt`.
The tech tree image API (`/api/tree/image`) draws on the server with
[@napi-rs/canvas](https://github.com/Brooooooklyn/canvas), MIT, using the fonts
[Noto Sans SC](https://github.com/notofonts/noto-cjk) (SIL Open Font License 1.1) and Barlow Condensed
(SIL Open Font License 1.1, `/licenses/barlow-condensed-LICENSE.txt`).
