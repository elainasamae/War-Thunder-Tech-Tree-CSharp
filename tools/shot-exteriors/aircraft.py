"""Prepare the aircraft exterior job (VII+ for the garage, --rank 1 for the paint workshop) and publish its packed
model catalogue."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
from pathlib import Path
import shutil
import struct
import subprocess

ROOT = Path(__file__).resolve().parents[2]


def prepare(work, game, reader, rank=7, trees=ROOT / "Data"):
    units, items, extras = {}, [], set()
    configs = work / "config"
    subprocess.run([reader, "extract", "--out", configs, "--blk", "json", "--filter",
                    "gamedata/flightmodels/", game / "aces.vromfs.bin"], check=True)
    for kind in ["aviation", "helicopter"]:
        for path in sorted(trees.glob("*-" + kind + ".json")):
            tree = json.loads(path.read_bytes())
            for vehicle in tree["vehicles"]:
                if vehicle["rank_number"] < rank:
                    continue
                uid = vehicle["unit_id"]
                cfg = json.loads((configs / "gamedata/flightmodels" / (uid + ".blk.json")).read_bytes())
                rules = (cfg.get("default_skin") or {}).get("replace_tex", [])
                if isinstance(rules, dict):
                    rules = [rules]
                replacements = {r["from"].rstrip("*"): r["to"].rstrip("*") for r in rules if r.get("from") and r.get("to")}
                units[uid] = dict(model=cfg["model"], replace=replacements, decals={})
                extras.update(replacements.values())
                items.append(dict(id=uid, name=vehicle["vehicle"], nation=tree["country"], rank=vehicle["rank"], kind=kind))
    wanted = {unit["model"] for unit in units.values()}

    def inspect(pack):
        listing = subprocess.check_output([reader, "grp", pack], text=True)
        return {s.split()[-1]: str(pack) for s in listing.splitlines() if s.startswith("B4B7D9C4 ") and s.split()[-1] in wanted}

    packs = {}
    with ThreadPoolExecutor(6) as pool:
        for prefix in ["content", "patch/content"]:
            folder = game / prefix / "base/res"
            files = list((folder / "aircrafts").glob("*.grp")) + list(folder.glob("heliaircrafts*.grp")) + list(folder.glob("aces.grp"))
            for found in pool.map(inspect, files):
                packs.update(found)
    if wanted != packs.keys():
        raise ValueError(f"Missing exterior models: {sorted(wanted - packs.keys())}")
    (work / "job.json").write_text(json.dumps(dict(aircraft=True, paint=rank < 7, units=units, packs=packs, extras=sorted(extras))))
    (work / "items.json").write_text(json.dumps(items, ensure_ascii=False), encoding="utf8")


def publish(work, output):
    packed = work / "ready"
    mapping = json.loads((packed / "index.json").read_bytes())
    items = json.loads((work / "items.json").read_bytes())
    if {v["id"] for v in items} != mapping.keys() or len(items) != len(mapping):
        raise ValueError("Packed models do not match the selection list")
    output.mkdir(parents=True, exist_ok=True)
    (output / "textures").mkdir(exist_ok=True)
    textures = set()
    for name in set(mapping.values()):
        data = (packed / name).read_bytes()
        if not name.endswith(sha256(data).hexdigest()[:12] + ".glb"):
            raise ValueError(name)
        doc = json.loads(data[20:20 + struct.unpack_from("<I", data, 12)[0]])
        if not any(mesh["primitives"] for mesh in doc["meshes"]):
            raise ValueError(name)
        textures.update(image["uri"] for image in doc["images"])
        shutil.copyfile(packed / name, output / name)
    for texture in textures:
        path = Path(texture)
        data = (packed / path).read_bytes()
        if path.parent != Path("textures") or path.stem != sha256(data).hexdigest()[:24]:
            raise ValueError(texture)
        (output / path).write_bytes(data)
    for item in items:
        item["file"] = mapping[item["id"]]
    (output / "index.json").write_text(json.dumps(items, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8")
    print(f"{len(items)} aircraft, {len(textures)} shared textures")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    steps = parser.add_subparsers(dest="action", required=True)
    job = steps.add_parser("prepare")
    job.add_argument("work", type=Path)
    job.add_argument("game", type=Path)
    job.add_argument("reader", type=Path)
    job.add_argument("--rank", type=int, default=7)
    job.add_argument("--trees", type=Path, default=ROOT / "Data")
    output = steps.add_parser("publish")
    output.add_argument("work", type=Path)
    output.add_argument("output", type=Path)
    args = parser.parse_args()
    if args.action == "prepare":
        args.work.mkdir(parents=True, exist_ok=True)
        prepare(args.work, args.game, args.reader, args.rank, args.trees)
    else:
        publish(args.work, args.output)
