# Round models for /models/

## Replay sprite atlas

From the repository root run `node tools/shot-exteriors/build-round-atlas.mjs <rounds-dir> [published-attackers.json]`.
Use the matching published `shot/rounds/index.json` and GLBs in that directory. This adds art for
all ranks in the local and specified catalogues, checks the GLB hashes, and leaves existing sprite
rectangles and pixels intact. Missing gun shells may use a registered type profile. An unrecognised
type stops the build. Review both `src/shot/projectile-sprites.*` files together and run
`node --import tsx --test tests/shot-hit-replay.test.ts` before releasing the model page.
The older `projectiles.py` creates the initial sheet for the original high-rank subset only.

## Model files

The shot animation on /models/ shows a round's own game model when `/shot/rounds/index.json` maps its
bullet key (`attackers.json` shells' `bullet`) to a `.glb` (`file`, or `file#scale` for the generic
gun-shell models, which are 100 mm across and scaled by calibre / 0.1 m, darts by the penetrator
diameter); other rounds keep the drawn shell. 311 rounds on 2026-12-16 (missiles, rockets, gun shells).

**Nightly since 2026-12-16:** `tools/sync-round-models.mjs` is a SITE_DATA step of the datamine update
(after sync-shot-models.mjs). It only looks up bullet keys without a model, so most runs download nothing;
a failure keeps the live index. It needs the exporter at `/opt/wt-datamine-update/bin/wt-unpack`: the
exteriors exporter with `wt-unpack-round-models.patch`, cross-built on Windows with
`rustup target add x86_64-unknown-linux-musl` and
`CARGO_TARGET_X86_64_UNKNOWN_LINUX_MUSL_LINKER=rust-lld cargo build --release --target x86_64-unknown-linux-musl --bin wt-unpack`
(pure Rust, static). Cache: `/var/lib/wt-datamine-update/round-models` (pack headers by SHA-1, tried keys).

The manual steps below were the first build and are kept for reference.

No game client is needed: packs come from Gaijin's YUP web seeds (as `tools/sync-shot-models.mjs`).

1. On the server, in a work folder with `attackers.json` (live) and `loaded.txt` (any list, may be empty):
   `node meshes.mjs` – the model each bullet names (`mesh` / `modelName` / `gbufferModelName` / sabot).
2. `node probe.mjs` – reads only the headers of every `.grp` and the base `.dxp.bin` packs → `index.json`
   (model → pack, texture → pack). About a minute.
3. `node plan.mjs` – `plan.json`: bullet key → model (`_deployed` fins preferred; launcher files that name a
   rocket one level up are listed in the script), and the packs to fetch.
4. `node fetch.mjs game <pack>...` – downloads packs (patch copies too, SHA-1 checked), also
   `content/base/res/dynModelDesc.bin` and the texture packs the export reports missing
   (`gm.dxp.bin`, `gm-hq.dxp.bin`, `ussr_gm_bq`, `it_gm_bq`, `aircrafts/weaponry` in 2026-12).
5. Locally: wt-unpack (the exteriors exporter checkout) with `wt-unpack-round-models.patch`
   (prints missing textures, writes each primitive's node in `extras.node`), then
   `python build_rounds.py <repo>` with `plan.json`, `game/` and the built exporter next to it.
   Canisters and their caps (`container`, `cap_N`) are removed: they stay on the launcher.
6. Publish `rounds/*` as `shot/rounds/` of a release (publish-models.py overlay).
