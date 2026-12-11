# Aircraft radar details

## Rebuild

`node tools/update-aircraft-radars.mjs --details-only --data-dir Data --snapshot-dir artifacts/game-sync-loadouts-20261111/Data --commit 767c72fc466cceabc712767201af03ac343c3458`

`node --test tests/aircraft-radars.test.mjs`

Without `--commit`, the generator uses the selected snapshot index and local aircraft definitions; sensor files are fetched from exactly that index commit. With `--commit`, all aircraft definitions and sensors are fetched at that immutable commit and the version file is read at the same commit. `--snapshot-dir` selects the input snapshot Data directory; `--data-dir` selects local aviation trees and output. All fetched JSON is cached under a commit-specific artifacts directory. Network or invalid-source failures abort before writing output. Default invocation retains the legacy radar map generation then produces detailed data. `--details-only` never overwrites `Data/aircraft-radars.json`.

## Scope and provenance

The checked-in rich snapshot covers exact IDs from the ten local aviation trees, not helicopters or ground vehicles. It is independently versioned from the older local tree/datamine snapshot. Every aircraft is recorded, including confirmed empty radar arrays. Aircraft source paths use the indexed aircraft definition or an exact ID file path whose successful fetch validates existence; no aircraft-to-radar mapping is guessed.

Base sensors, modification sensor overrides, and optional WeaponSlots preset sensors are checked. `configurations` records `base`, a modification ID, or a WeaponSlots JSON path. Different configurations are alternatives, not a claim that all sensors are installed together. The interface must label non-base radar entries conditional. All referenced sensors are read, including excluded receivers, before output is emitted. RWR, optical/IRST-only sensors, and passive `radarIntercept` ESM receivers are excluded. A combined radar/IRST file contributes only radio modes. Gun-ranging radar remains included.

`source` is a commit-pinned GitHub file URL. `sourcePointer` and `sourceRefs.*.pointer` identify JSON locations separately, not fictitious GitHub anchors. The displayed `model` and `modelZh` use the exact `sensors/<sensor filename stem>` key in the same-commit `units_modifications.csv`; `modelSource` and `modelSourceKey` record that evidence. `configName` retains the raw sensor name, which is frequently an inherited generic label (for example APG-70 internally calls itself APG-63). If localization lacks an exact key, modelSource is null and the interface must label the fallback configuration name, not assert a verified model. Mode names preserve configured game names.

## Semantics

- `referenceDetection.rangeM` is transceiver `range` against `rcsM2`; it is a nominal game reference, not a guarantee at all aspects/altitudes. `rangeMax` and display scale are not detection range.
- `rangeScalesM` comes only from a resolved scope range set or global scopeRanges. An empty array means unresolved/missing.
- `azimuthLimitsDeg` / `elevationLimitsDeg` are angular steering limits, not instantaneous search width. `configuredWidthDeg`, `barHeightDeg`, `bars`, `rowMajor`, and pattern type expose original scan geometry. No unverified width-to-full-angle formula is applied; derived `azimuthWidthDeg`/`elevationHeightDeg` remain null. A `type=no` pattern has no swept raster.
- Target categories come from explicit aircraft/groundVehicles/ships flags. Empty means unspecified, not incapable.
- Tracking count uses explicit `matchTargetsOfInterest.limit` or `updateTargetOfInterest.limit` in activated tracking FSMs. Weapon target count is separately `weaponTargetsMax` and is never presented as simultaneous tracking capacity.
- IFF comes from `friendFoeId`; PD indicates explicit Doppler speed processing; TWS requires an explicit TWS pattern or activated TWS FSM. Missing booleans remain null, not false.
- Action templates are expanded recursively. The parser associates explicit transmitter and signal settings, plus inherited activation-context settings where there is a single known value. It does not simulate every game state. State-dependent BVR bindings not proven by these settings appear in `unresolvedModes` with a reason. UI must indicate this partial mode coverage.

## Schema

Root: `{schemaVersion:1, repository, commit, version, generatedAt, coverage, vehicles}`.

Each vehicle: `{version, commit, source, radars}`. Each radar includes `model`, `sensorPath`, `source`, `configurations`, target/capability summaries, separate tracking/weapon limits, `modes`, and `unresolvedModes`. Each mode includes its source pointer, explicit transceiver/signal, raw or resolved mode name, kind, target flags, capabilities, range scales, nominal detection reference, and scan patterns. Null is an explicit unknown. Values are game configuration data, not real-world specifications.

`scanPatternContext=possible activation contexts` means the listed scan patterns are alternative explicitly configured parent activation contexts (for example track versus HMD track), not simultaneous combined coverage.
