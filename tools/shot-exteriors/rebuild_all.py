"""Export exterior garage models for ALL selectable ground vehicles from an installed War Thunder client.

Adapted from rebuild.py (which limited the export to rank >= 7 vehicles):
- exports every target in targets.json that has a unit record and an exterior model pack;
- keeps going when a single model or texture is missing (logged, skipped);
- can reuse a persistent work directory for inspection/resume.
"""

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
ROOT = TOOLS.parents[1]
REVISION = "36f334a038fbc1011a4e0516ed0a758b3879dfcc"


def skin_rules(skin, field):
    rows = skin.get(field, [])
    if isinstance(rows, dict):
        rows = [rows]
    return {
        row["from"].split("*")[0]: row["to"].split("*")[0]
        for row in rows
        if "from" in row
        and "to" in row
        and (field != "set_tex" or row.get("param", "camo_skin_tex") == "camo_skin_tex")
    }


def scan_packs(reader, paths, models, packs):
    def inspect(path):
        try:
            listing = subprocess.check_output(
                [reader, "grp", str(path)], text=True, encoding="utf8", errors="replace"
            )
        except Exception:
            return path, set()
        names = [
            line.split()[-1]
            for line in listing.splitlines()
            if line.startswith("B4B7D9C4 ")
        ]
        return path, models.intersection(names)

    todo = [p for p in paths if models - packs.keys()]
    if not todo:
        return
    with ThreadPoolExecutor(8) as pool:
        for path, names in pool.map(inspect, todo):
            for name in names:
                if name not in packs:
                    packs[name] = str(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game", required=True, type=Path)
    parser.add_argument("--wt-unpack", required=True, help="wt-unpack Git checkout or clone path/URL")
    parser.add_argument("--gltfpack", required=True, help="Path to the gltfpack executable")
    parser.add_argument("--targets", type=Path, default=ROOT / "Data/shot/targets.json")
    parser.add_argument("--output", required=True, type=Path, help="New directory for the exterior model catalogue")
    parser.add_argument("--work-parent", type=Path, help="Temporary disk space for decoding game textures")
    parser.add_argument("--work", type=Path, help="Persistent work directory (kept after the run)")
    args = parser.parse_args()
    game, output = args.game.resolve(), args.output.resolve()
    if output.exists():
        parser.error("--output must be a new directory")
    tool = shutil.which(args.gltfpack)
    if not tool:
        parser.error("gltfpack executable not found")

    scratch = None
    if args.work:
        work = args.work.resolve()
        work.mkdir(parents=True, exist_ok=True)
    else:
        scratch = tempfile.TemporaryDirectory(dir=args.work_parent, prefix="wt-garage-")
        work = Path(scratch.name)

    try:
        src = work / "wt-unpack"
        if not (src / "Cargo.toml").exists():
            subprocess.run(["git", "clone", "--quiet", "--no-checkout", str(args.wt_unpack), str(src)], check=True)
            subprocess.run(["git", "checkout", "--quiet", "--detach", REVISION], cwd=src, check=True)
            subprocess.run(["git", "apply", str(TOOLS / "wt-unpack.patch")], cwd=src, check=True)
            shutil.copyfile(TOOLS / "exteriors.rs", src / "examples/exteriors.rs")
            ex = src / "examples/exteriors.rs"
            s = ex.read_text(encoding="utf-8")
            old = 'anyhow::bail!("MODEL {model}: {e:#}");'
            assert old in s
            ex.write_text(s.replace(old, 'eprintln!("MODEL {model}: {e:#}");'), encoding="utf-8")
        t0 = time.time()
        subprocess.run(
            ["cargo", "build", "--locked", "--release", "--bin", "wt-unpack", "--example", "exteriors"],
            cwd=src,
            check=True,
        )
        print(f"built exporter in {time.time() - t0:.0f}s", flush=True)
        binaries = (Path(os.environ.get("CARGO_TARGET_DIR", src / "target")).resolve() / "release")
        suffix = ".exe" if os.name == "nt" else ""
        reader = binaries / ("wt-unpack" + suffix)
        exteriors = binaries / "examples" / ("exteriors" + suffix)

        config = work / "config"
        archive = game / "aces.vromfs.bin"
        if not (config / "gamedata/units/tankmodels").exists():
            subprocess.run(
                [str(reader), "extract", "--out", str(config), "--blk", "json", "--filter", "gamedata/units/tankmodels/", str(archive)],
                check=True,
            )
        targets = json.loads(args.targets.read_bytes())["targets"]
        units, extra, hidden_tracks, skipped = {}, set(), {}, []
        for target in targets:
            uid = target["id"]
            rec = config / "gamedata/units/tankmodels" / (uid + ".blk.json")
            if not rec.exists():
                skipped.append((uid, "no unit record"))
                continue
            try:
                record = json.loads(rec.read_bytes())
            except Exception as e:
                skipped.append((uid, "bad unit record: " + repr(e)[:80]))
                continue
            model = record.get("model")
            if not model:
                skipped.append((uid, "no model"))
                continue
            skin = record.get("default_skin") or {}
            for mod in record.get("modifications", {}).values():
                if not isinstance(mod, dict):
                    continue
                nodes = mod.get("disableModEffects", {}).get("hideNodes", {}).get("node", [])
                if isinstance(nodes, str):
                    nodes = [nodes]
                for node in nodes:
                    if node.startswith("track_"):
                        hidden_tracks.setdefault(model, set()).add(node)
            replacements, decals = skin_rules(skin, "replace_tex"), skin_rules(skin, "set_tex")
            units[uid] = {"model": model, "replace": replacements, "decals": decals}
            extra.update(replacements.values())
            extra.update(decals.values())
        print(f"targets {len(targets)} units {len(units)} models {len({u['model'] for u in units.values()})} skipped {len(skipped)}", flush=True)
        models = {unit["model"] for unit in units.values()}
        packs = {}
        tank_dirs = ["content/base/res/tanks", "patch/content/base/res/tanks"]
        scan_packs(reader, sorted(p for d in tank_dirs for p in (game / d).glob("*.grp")), models, packs)
        if models - packs.keys():
            res_dirs = ["content/base/res", "patch/content/base/res"]
            scan_packs(reader, sorted(p for d in res_dirs for p in (game / d).glob("*.grp")), models, packs)
        missing_models = models - packs.keys()
        if missing_models:
            print("missing packs for models:", sorted(missing_models)[:20], "count", len(missing_models), flush=True)
        units = {uid: u for uid, u in units.items() if u["model"] in packs}
        print(f"exportable units {len(units)} models {len({u['model'] for u in units.values()})}", flush=True)
        (work / "job.json").write_text(
            json.dumps(
                {
                    "units": units,
                    "extras": sorted(extra),
                    "packs": {m: packs[m] for m in sorted({u["model"] for u in units.values()})},
                    "hiddenTracks": {model: sorted(nodes) for model, nodes in hidden_tracks.items()},
                }
            )
        )
        t0 = time.time()
        subprocess.run([str(exteriors), str(game), str(work)], check=True)
        print(f"geometry/textures exported in {time.time() - t0:.0f}s", flush=True)

        output.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=output.parent, prefix=".wt-garage-") as stage:
            ready = Path(stage) / "exterior"
            t0 = time.time()
            subprocess.run([sys.executable, str(TOOLS / "pack_all.py"), str(work), tool, str(ready)], check=True)
            print(f"packed in {time.time() - t0:.0f}s", flush=True)
            ready.rename(output)
    finally:
        if scratch is not None:
            scratch.cleanup()


if __name__ == "__main__":
    main()
