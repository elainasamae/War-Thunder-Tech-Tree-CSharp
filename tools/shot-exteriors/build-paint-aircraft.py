"""The aircraft of the paint workshop: python build-paint-aircraft.py <work> <paint_textures> <game> <units.csv>

After `aircraft.py prepare --rank 1`, exteriors.rs and `pack_all.py <work> <gltfpack> <work>/ready` this picks the textures
that a skin can paint, encodes them in full size (skins of aircraft replace a texture as a whole) into ready/textures and
writes src/paint/aircraft.json.
"""
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import csv, json, os, re, shutil, struct, subprocess, sys, unicodedata

import numpy as np
from PIL import Image

work, decoder, game, units = Path(sys.argv[1]), sys.argv[2], sys.argv[3], Path(sys.argv[4])
root = Path(__file__).resolve().parents[2]
ready = work / "ready"
job = json.loads((work / "job.json").read_bytes())
index = json.loads((ready / "index.json").read_bytes())
items = json.loads((work / "items.json").read_bytes())
CODES = {"美国": "us", "德国": "germ", "苏联": "ussr", "英国": "uk", "日本": "jp", "中国": "cn", "意大利": "it", "法国": "fr", "瑞典": "sw", "以色列": "il"}
RANKS = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"]
# Cockpits, seats and what is no surface of the aircraft.
INNER = re.compile(r"inside|interr?ior|cockpit|pilot|seat|helmet|propmask|rope|glass|sight|jet_flame|mesh\d")
# In square metres, and at most so many textures for one aircraft: each needs memory in the browser.
SMALL, MOST = 0.08, 8


def text(path):
    with open(path, encoding="utf-8") as f:
        rows = list(csv.reader(f, delimiter=";"))
    at = rows[0].index("<Chinese>")
    return {r[0]: r[at] for r in rows if len(r) > at}


def clean(name):
    name = name.replace("\u200b", "").replace("\u00a0", " ")
    while name and unicodedata.category(name[0]) in ("So", "Co", "Zs"):
        name = name[1:]
    return name.strip()


def surfaces(model):
    """Square metres and look of each material."""
    folder = work / "geometry" / model
    doc = json.loads((folder / (model + ".gltf")).read_bytes())
    data = np.memmap(folder / (model + ".bin"), np.uint8, "r")

    def values(i, kind, width):
        a = doc["accessors"][i]
        v = doc["bufferViews"][a["bufferView"]]
        start = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        return data[start : start + a["count"] * width * np.dtype(kind).itemsize].view(kind).reshape(-1, width)

    area = defaultdict(float)
    for mesh in doc["meshes"]:
        for p in mesh["primitives"]:
            order = doc["accessors"][p["indices"]]["componentType"]
            at = values(p["indices"], np.uint32 if order == 5125 else np.uint16, 1).reshape(-1, 3)
            corners = values(p["attributes"]["POSITION"], np.float32, 3)[at]
            sides = np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0])
            area[p["material"]] += float(np.linalg.norm(sides, axis=1).sum() / 2)
    source = json.loads((folder / "materials.json").read_bytes())
    return {m["name"]: (area[i], source[i].get("color")) for i, m in enumerate(doc["materials"]) if i in area}


def visible(file):
    """The materials that show without any chosen weapon and do not let through what is behind them."""
    data = (ready / file).read_bytes()
    doc = json.loads(data[20 : 20 + struct.unpack_from("<I", data, 12)[0]])
    found = set()

    def walk(i):
        node = doc["nodes"][i]
        extras = node.get("extras", {})
        if "aircraftMount" in extras and not extras.get("aircraftMountDefault"):
            return
        if "mesh" in node:
            for p in doc["meshes"][node["mesh"]]["primitives"]:
                m = doc["materials"][p["material"]]
                if m.get("alphaMode") != "BLEND" and "baseColorTexture" in m.get("pbrMetallicRoughness", {}):
                    found.add(m["name"])
        for child in node.get("children", []):
            walk(child)

    for i in doc["scenes"][doc.get("scene", 0)]["nodes"]:
        walk(i)
    return found


names = text(units)
with ThreadPoolExecutor(8) as pool:
    looks = dict(zip(job["packs"], pool.map(surfaces, job["packs"])))
rows, wanted = {}, set()
for item in items:
    uid = item["id"]
    if uid not in index:
        print("no model:", uid)
        continue
    unit = job["units"][uid]
    look, seen = looks[unit["model"]], visible(index[uid])
    areas = defaultdict(float)
    for material in seen:
        size, colour = look[material]
        if colour and not INNER.search(colour):
            areas[colour] += size
    parts = sorted((c for c in areas if areas[c] >= SMALL), key=lambda c: -areas[c])[:MOST]
    if not parts:
        print("nothing to paint:", uid)
        continue
    worn = {c: unit["replace"][c] for c in parts if unit["replace"].get(c, c) != c}
    wanted.update(worn.get(c, c) for c in parts)
    name = clean(names.get(uid + "_shop") or names.get(uid + "_0") or item["name"])
    rows[uid] = [name, CODES[item["nation"]], RANKS.index(item["rank"]), int(item["kind"] == "helicopter"), index[uid],
                 {m: look[m][1] for m in sorted(seen) if look[m][1] in parts}, worn, parts]

# In full size, as they are in the game. A few hundred at a time: they take 64 MB each while they wait.
book = work / "full.json"
images = json.loads(book.read_bytes()) if book.exists() else {}
raw = work / "full-raw"


def encode(name):
    file = raw / (name + ".rgba")
    if not file.exists():
        return name, None
    data = np.memmap(file, np.uint8, "r")
    width, height = struct.unpack("<II", data[:8].tobytes())
    pixels = np.asarray(data[8:]).reshape(height, width, 4)

    def save(image, **options):
        out = BytesIO()
        image.save(out, "WEBP", **options)
        value = out.getvalue()
        target = sha256(value).hexdigest()[:24] + ".webp"
        (ready / "textures" / target).write_bytes(value)
        return target

    row = [save(Image.fromarray(np.ascontiguousarray(pixels[:, :, :3])), quality=92, method=1), width, height]
    if pixels[:, :, 3].min() < 250:
        row.append(save(Image.fromarray(np.ascontiguousarray(pixels[:, :, 3])), quality=95, method=1))
    del data, pixels
    file.unlink()
    return name, row


todo = sorted(n for n in wanted if n not in images)
print(len(rows), "aircraft,", len(wanted), "textures,", len(todo), "to encode", flush=True)
with ThreadPoolExecutor(int(os.environ.get("WT_PACK_JOBS", 8))) as pool:
    for i in range(0, len(todo), 96):
        raw.mkdir(exist_ok=True)
        (work / "full-list.json").write_text(json.dumps(todo[i : i + 96]))
        subprocess.run([decoder, game, str(work / "full-list.json"), str(raw), "4096"], check=True, capture_output=True)
        images.update({n: r for n, r in pool.map(encode, todo[i : i + 96]) if r})
        book.write_text(json.dumps(images))
        print(min(i + 96, len(todo)), "of", len(todo), flush=True)
shutil.rmtree(raw, ignore_errors=True)

aircraft, used = {}, set()
for uid, (name, nation, rank, rotor, file, bindings, worn, parts) in sorted(rows.items()):
    parts = [p for p in parts if worn.get(p, p) in images]
    order = {m: p for p in parts for m, q in bindings.items() if q == p}
    if not order:
        print("no texture:", uid)
        continue
    worn = {p: w for p, w in worn.items() if p in parts}
    used.update(worn.get(p, p) for p in parts)
    aircraft[uid] = [name, nation, rank, rotor, file, order, *([worn] if worn else [])]
(root / "src/paint/aircraft.json").write_text(
    json.dumps({"images": {n: images[n] for n in sorted(used)}, "aircraft": aircraft}, ensure_ascii=False, separators=(",", ":")) + "\n",
    encoding="utf-8",
)
size = sum((ready / "textures" / f).stat().st_size for n in used for f in images[n] if isinstance(f, str))
print(len(aircraft), "aircraft,", len(used), "full textures,", size // 1000000, "MB")
