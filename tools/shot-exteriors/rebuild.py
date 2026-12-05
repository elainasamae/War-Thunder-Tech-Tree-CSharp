"""Export the selectable ground vehicles' garage models from an installed War Thunder client."""

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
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


def find_packs(reader, game, models):
    packs = {}

    def inspect(path):
        listing = subprocess.check_output([reader, "grp", path], text=True)
        names = [
            line.split()[-1]
            for line in listing.splitlines()
            if line.startswith("B4B7D9C4 ")
        ]
        return path, models.intersection(names)

    with ThreadPoolExecutor(4) as pool:
        for directory in ["content", "patch/content"]:
            for path, names in pool.map(
                inspect, sorted((game / directory / "base/res/tanks").glob("*.grp"))
            ):
                for name in names:
                    packs[name] = str(path)
    missing = models - packs.keys()
    if missing:
        raise ValueError(f"Game client is missing exterior models: {sorted(missing)}")
    return packs


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game", required=True, type=Path)
    parser.add_argument(
        "--wt-unpack", required=True, help="wt-unpack Git checkout or clone URL"
    )
    parser.add_argument(
        "--gltfpack", required=True, help="Path to the gltfpack executable"
    )
    parser.add_argument("--targets", type=Path, default=ROOT / "Data/shot/targets.json")
    parser.add_argument(
        "--output",
        required=True,
        type=Path,
        help="New directory for the model catalogue and its assets",
    )
    parser.add_argument(
        "--work-parent",
        type=Path,
        help="Temporary disk space for decoding game textures",
    )
    args = parser.parse_args()
    game, output = args.game.resolve(), args.output.resolve()
    if output.exists():
        parser.error("--output must be a new directory")
    tool = shutil.which(args.gltfpack)
    if not tool:
        parser.error("gltfpack executable not found")
    with tempfile.TemporaryDirectory(
        dir=args.work_parent, prefix="wt-garage-"
    ) as scratch:
        work = Path(scratch)
        src = work / "wt-unpack"
        subprocess.run(
            ["git", "clone", "--quiet", "--no-checkout", args.wt_unpack, src],
            check=True,
        )
        subprocess.run(
            ["git", "checkout", "--quiet", "--detach", REVISION], cwd=src, check=True
        )
        subprocess.run(
            ["git", "apply", str(TOOLS / "wt-unpack.patch")], cwd=src, check=True
        )
        shutil.copyfile(TOOLS / "exteriors.rs", src / "examples/exteriors.rs")
        subprocess.run(
            [
                "cargo",
                "build",
                "--locked",
                "--release",
                "--bin",
                "wt-unpack",
                "--example",
                "exteriors",
            ],
            cwd=src,
            check=True,
        )
        binaries = (
            Path(os.environ.get("CARGO_TARGET_DIR", src / "target")).resolve()
            / "release"
        )
        suffix = ".exe" if os.name == "nt" else ""
        reader = binaries / ("wt-unpack" + suffix)
        config = work / "config"
        archive = game / "aces.vromfs.bin"
        subprocess.run(
            [
                reader,
                "extract",
                "--out",
                config,
                "--blk",
                "json",
                "--filter",
                "gamedata/units/tankmodels/",
                archive,
            ],
            check=True,
        )
        targets = json.loads(args.targets.read_bytes())["targets"]
        units, extra, hidden_tracks = {}, set(), {}
        for target in targets:
            if (target.get("rank") or 0) < 7:
                continue
            uid = target["id"]
            record = json.loads(
                (
                    config / "gamedata/units/tankmodels" / (uid + ".blk.json")
                ).read_bytes()
            )
            skin = record.get("default_skin") or {}
            for mod in record.get("modifications", {}).values():
                if not isinstance(mod, dict):
                    continue
                nodes = mod.get("disableModEffects", {}).get("hideNodes", {}).get("node", [])
                if isinstance(nodes, str):
                    nodes = [nodes]
                for node in nodes:
                    if node.startswith("track_"):
                        hidden_tracks.setdefault(record["model"], set()).add(node)
            replacements, decals = (
                skin_rules(skin, "replace_tex"),
                skin_rules(skin, "set_tex"),
            )
            units[uid] = {
                "model": record["model"],
                "replace": replacements,
                "decals": decals,
            }
            extra.update(replacements.values())
            extra.update(decals.values())
        packs = find_packs(reader, game, {unit["model"] for unit in units.values()})
        (work / "job.json").write_text(
            json.dumps({
                "units": units,
                "extras": sorted(extra),
                "packs": packs,
                "hiddenTracks": {model: sorted(nodes) for model, nodes in hidden_tracks.items()},
            })
        )
        subprocess.run(
            [binaries / "examples" / ("exteriors" + suffix), game, work], check=True
        )
        # Publish only a complete generation. Construct the temporary directory on the output volume.
        output.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(
            dir=output.parent, prefix=".wt-garage-"
        ) as stage:
            ready = Path(stage) / "exterior"
            subprocess.run(
                [sys.executable, TOOLS / "pack.py", work, tool, ready], check=True
            )
            ready.rename(output)


if __name__ == "__main__":
    main()
