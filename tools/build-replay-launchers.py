"""Build the small replay lookup from local War Thunder flight models and named presets."""
import argparse
import json
from pathlib import Path

def read(path):
    return json.loads(path.read_bytes())

def rows(value):
    return value if isinstance(value, list) else [value] if isinstance(value, dict) else []

def key(path):
    return path.split("/")[-1].split(".")[0].lower()

def weapons(block):
    return rows(block.get("Weapon")) + rows(block.get("weapon"))

def launchers(items):
    result = []
    for item in items:
        trigger = item.get("trigger")
        if trigger in ("aam", "agm", "atgm"):
            result.append([8 if trigger == "aam" else 7, key(item.get("blk", ""))])
    return result

def generate(models, presets, names, sensors):
    aircraft = {}
    for unit, file in sorted(models.items()):
        model = read(file)
        options = {}
        for station in rows(model.get("WeaponSlots", {}).get("WeaponSlot")):
            for option in rows(station.get("WeaponPreset")):
                options[f"{station['index']}/{option['name']}"] = [station.get("order", -1), launchers(weapons(option))]
        common = weapons(model.get("commonWeapons", {}))
        def selection(items):
            selected = []
            for item in items:
                if "slot" in item:
                    option = options.get(f"{item['slot']}/{item.get('preset', '')}")
                    if option is None:
                        return None
                    selected.append(option)
                else:
                    selected.append([-1, launchers([item])])
            return [r for _, group in sorted(selected, key=lambda pair: pair[0]) for r in group]
        fixed = {}
        for preset in rows(model.get("weapon_presets", {}).get("preset")):
            file = presets.get(key(preset.get("blk", "")))
            if file:
                sequence = selection(weapons(read(file)) + common)
                if sequence:
                    fixed[preset["name"]] = sequence
        if not fixed and not any(option[1] for option in options.values()):
            continue
        common_refs = [f"{i['slot']}/{i['preset']}" for i in common if 'slot' in i and 'preset' in i]
        aircraft[unit] = {"options": options, "fixed": fixed, "common": common_refs}
    return {"aircraft": aircraft, "names": names, "sensors": sensors}

if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--extra-models", type=Path, help="Additional cached flight model BLKX directory")
    args.add_argument("--presets", type=Path, required=True)
    args.add_argument("--weapons", type=Path, required=True, help="Cached rocket gun and container BLKX directory")
    args = args.parse_args()
    index = read(Path("Data/datamine/vehicles/index.json"))
    models = {e["id"]: Path("Data" + e["detailUrl"]) for e in index["entries"] if e["group"] == "aircraft"}
    if args.extra_models:
        for file in args.extra_models.glob("*__flightmodels__*.blkx"):
            unit = file.stem.split("__flightmodels__")[-1]
            if "__" not in unit:
                models[unit] = file
    presets = {p.stem.split("__")[-1].lower(): p for p in args.presets.glob("*.blkx")}
    names, sensors = {}, {}
    for catalog in ("air-to-air", "air-to-ground"):
        for m in read(Path(f"Data/{catalog}-ballistics.json"))["missiles"]:
            for alias in (m["id"].lower(), key(m["file"]), m["rocket"].get("bulletName", m["id"]).lower()):
                names[alias] = m["name"]
            sensors[m["name"]] = m["rocket"].get("guidanceType")
    aliases = {}
    for file in args.weapons.glob("*__weapons__*.blkx"):
        document = read(file)
        if not isinstance(document, dict):
            continue
        identifier = file.stem.split("__")[-1].lower()
        if document.get("container") and isinstance(document.get("blk"), str):
            aliases[identifier] = key(document["blk"])
        elif isinstance(document.get("rocket"), dict):
            bullet = document["rocket"].get("bulletName")
            if isinstance(bullet, str) and bullet.lower() in names:
                names[identifier] = names[bullet.lower()]
    for identifier, nested in aliases.items():
        seen = {identifier}
        while nested in aliases and nested not in seen:
            seen.add(nested)
            nested = aliases[nested]
        if nested in names:
            names[identifier] = names[nested]
    catalog = generate(models, presets, names, sensors)
    Path("src/replays/replay-launchers.json").write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":"))+"\n", encoding="utf8")
    print(len(catalog["aircraft"]), "aircraft with guided launchers")

