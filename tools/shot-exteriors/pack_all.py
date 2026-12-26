from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageFilter, ImageChops
import numpy as np
import struct, json, shutil, sys, subprocess, hashlib, os
from io import BytesIO

p = Path(sys.argv[1]).resolve()
out = Path(sys.argv[3]).resolve()
out.mkdir(parents=True, exist_ok=True)
texdir = out / "textures"
texdir.mkdir(exist_ok=True)
build = Path(os.environ.get("WT_PACK_TMP", p / "packtmp"))
build.mkdir(exist_ok=True)
raw = p / "raw"
job = json.loads((p / "job.json").read_bytes())
units = job["units"]
pack = sys.argv[2]
reuse_textures = "--reuse-textures" in sys.argv[4:]
neutral = np.array([97, 113, 78], dtype=np.float32)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def rawimg(n):
    data = (raw / (n + ".rgba")).read_bytes()
    return Image.frombytes("RGBA", struct.unpack_from("<II", data), data[8:])


def encode(key):
    role, name, *more = key
    im = rawimg(name)
    if role == "paint" or role == "colour":
        decal = more[0] if more else None
        mode = more[1] if len(more) > 1 else "OPAQUE"
        if role == "paint":
            a = im.getchannel("A")
            closed = ImageChops.lighter(
                a, a.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
            )
            mask = closed.point([min(255, 3 * i) for i in range(256)])
            weight = np.asarray(mask, dtype=np.float32)[:, :, None] / 255.0
            rgb = np.asarray(im.convert("RGB"), dtype=np.float32)
            lum = rgb.mean(2)
            pool = lum[np.asarray(a) > 200]
            base = (
                max(1.0, float(pool.mean()))
                if pool.size
                else max(1.0, float(lum.mean()))
            )
            detail = 0.88 + 0.12 * np.clip(lum[:, :, None] / base, 0.1, 2.3)
            rgb = rgb * (1 - weight) + neutral * detail * weight
            im = Image.fromarray(np.rint(rgb.clip(0, 255)).astype("uint8")).convert(
                "RGBA"
            )
        if decal:
            skin = rawimg(decal).resize(im.size, Image.Resampling.BILINEAR)
            im = Image.alpha_composite(im, skin)
            if role == "paint":
                mask = ImageChops.multiply(
                    mask, ImageChops.invert(skin.getchannel("A"))
                )
        if role == "paint":
            im.putalpha(mask.point(lambda v: 128 + round(v * 127 / 255)))
        elif mode == "OPAQUE":
            im = im.convert("RGB")
    elif role == "normal":
        channels = np.asarray(im, dtype=np.float32)
        x = channels[:, :, 3] / 127.5 - 1.0
        y = 1.0 - channels[:, :, 1] / 127.5
        z = np.sqrt(np.maximum(0, 1 - x * x - y * y))
        im = Image.fromarray(np.uint8(np.rint((np.stack([x, y, z], 2) + 1) * 127.5)))
    elif role == "pbr":
        ch = np.asarray(im, dtype=np.float32)
        rough = 255.0 - ch[:, :, 0]
        metal = ch[:, :, 2]
        if more and more[0]:
            m = np.minimum(
                1.0,
                np.asarray(
                    rawimg(more[0]).getchannel("A").resize(im.size), dtype=np.float32
                )
                * 3
                / 255.0,
            )
            rough = rough + (184.0 - rough) * m * 0.80
            metal = metal * (1.0 - m)
        im = Image.fromarray(
            np.uint8(np.rint(np.stack([np.zeros_like(rough), rough, metal], 2)))
        )
    elif role == "ao":
        im = im.getchannel("R").convert("RGB")
    else:
        im = im.convert("RGB")
    dst = BytesIO()
    im.save(
        dst,
        "WEBP",
        quality=87 if role in ("paint", "colour", "tile") else 82,
        method=2,
        alpha_quality=100,
    )
    b = dst.getvalue()
    file = digest(b)[:24] + ".webp"
    path = texdir / file
    if not path.exists():
        path.write_bytes(b)
    return file


def available(name):
    return name and (raw / (name + ".rgba")).is_file()


def exterior_document(directory, model):
    doc = json.loads((directory / (model + ".gltf")).read_bytes())
    if job.get("aircraft"):
        materials = doc["materials"]
        # In the parked pose the solid blades replace the animated propeller discs.
        for mesh in doc["meshes"]:
            mesh["primitives"] = [
                prim for prim in mesh["primitives"]
                if not materials[prim["material"]]["name"].endswith(("_propeller_front", "_dynamic_null"))
            ]
        for material in materials:
            if material.get("alphaMode") == "BLEND" and "glass" in material["name"]:
                material["pbrMetallicRoughness"].update(
                    baseColorFactor=[0.45, 0.60, 0.69, 0.24], metallicFactor=0.16, roughnessFactor=0.16
                )
    return doc


plans = {}
keys = set()
missing = set()


def build_plan(uid, u):
    model = u["model"]
    dire = p / "geometry" / model
    g = exterior_document(dire, model)
    bindings = json.loads((dire / "materials.json").read_bytes())
    used = {v["material"] for v in g["meshes"][0]["primitives"]}
    plan = {}
    for i in sorted(used):
        dm = bindings[i]
        mat = g["materials"][i]
        mode = mat.get("alphaMode", "OPAQUE")
        rules = u["replace"]

        def field(k):
            orig = dm[k]
            name = rules.get(orig, orig)
            if name and not reuse_textures and not available(name):
                missing.add((uid, k, name))
                return None
            return name

        colour, camo, normal, ao = [field(k) for k in ("color", "camo", "normal", "ao")]
        decal = u["decals"].get(dm["color"])
        if decal and not reuse_textures and not available(decal):
            missing.add((uid, "decal", decal))
            decal = None
        painted = bool(camo and colour and mode == "OPAQUE")
        info = {}
        if colour:
            info["color"] = ("paint" if painted else "colour", colour, decal, mode)
        if painted:
            info["tile"] = ("tile", camo)
        if normal:
            info["pbr"] = ("pbr", normal, colour if painted else None)
            info["normal"] = ("normal", normal)
        if ao and all(
            "TEXCOORD_1" in v["attributes"]
            for v in g["meshes"][0]["primitives"]
            if v["material"] == i
        ):
            info["ao"] = ("ao", ao)
        plan[i] = info
        keys.update(info.values())
    return plan

for uid, u in units.items():
    try:
        plan = build_plan(uid, u)
        if plan is not None:
            plans[uid] = plan
    except Exception as e:
        print("PLAN FAILED", uid, repr(e)[:200], flush=True)
(p / "missing.json").write_text(json.dumps(sorted(missing)))
if missing:
    print(f"WARN missing {len(missing)} game textures; see {p / 'missing.json'}", flush=True)
keyfile = p / "encoded.json"
indexed = json.loads(keyfile.read_bytes()) if keyfile.exists() else {}


def cached(k):
    code = json.dumps(k)
    f = indexed.get(code)
    if f and (texdir / f).is_file():
        return k, f
    if reuse_textures:
        raise ValueError("Missing encoded texture: " + code)
    return k, encode(k)


with ThreadPoolExecutor(7) as pool:
    outputs = dict(pool.map(cached, sorted(keys, key=str)))
keyfile.write_text(json.dumps({json.dumps(k): v for k, v in outputs.items()}))
print(
    "textures ready",
    sum(f.stat().st_size for f in texdir.glob("*.webp")) // 1048576,
    "MiB",
    flush=True,
)


def split_mount_nodes(doc, directory, uid):
    """Keep switchable airframe fittings separate when the mesh compressor merges draws."""
    nodes, parts = json.loads((directory / "node-map.json").read_bytes())
    cfg = json.loads((p / "config/gamedata/flightmodels" / (uid + ".blk.json")).read_bytes())
    slots = cfg.get("WeaponSlots", {})
    def rows(value):
        return value if isinstance(value, list) else [value] if value else []
    def names(groups):
        return {n for group in rows(groups) for n in rows(group.get("node"))}
    # Fixed equipment participates in the empty-load appearance. Some choices
    # also hide a normally visible fitting when they show its replacement.
    common = cfg.get("commonWeapons", {})
    fixed = {(w.get("slot"), w.get("preset")) for w in rows(common.get("Weapon"))}
    default_hidden = names(slots.get("HideNodes"))
    fixed_shown = set()
    fixed_hidden = names(common.get("HideNodes")) | names(common.get("hideNodes"))
    conditional_hidden = set()
    for slot in rows(slots.get("WeaponSlot")):
        for option in rows(slot.get("WeaponPreset")):
            hidden = names(option.get("HideNodes"))
            if (slot["index"], option["name"]) in fixed:
                fixed_shown.update(names(option.get("ShowNodes")))
                fixed_hidden.update(hidden)
            conditional_hidden.update(hidden)
    default_hidden = (default_hidden - fixed_shown) | fixed_hidden
    optional = default_hidden | conditional_hidden
    parts = [part for part in parts if not doc["materials"][part[1]]["name"].endswith(("_propeller_front", "_dynamic_null"))]
    groups = {}
    for prim, (node, material, vertices, indices) in zip(doc["meshes"][0]["primitives"], parts, strict=True):
        if (prim["material"] != material or doc["accessors"][prim["indices"]]["count"] != indices
                or doc["accessors"][prim["attributes"]["POSITION"]]["count"] != vertices):
            raise ValueError("Source mesh differs from its node map: " + uid)
        label = None
        while node is not None:
            name, node = nodes[node]
            if name in optional:
                label = name
                break
        groups.setdefault(label, []).append(prim)
    if not any(label is not None for label in groups):
        return
    doc["nodes"], doc["meshes"] = [], []
    for label, prims in groups.items():
        node = {"mesh": len(doc["meshes"])}
        if label is not None:
            node.update(name=label, extras={"aircraftMount": label})
            if label not in default_hidden:
                node["extras"]["aircraftMountDefault"] = True
        doc["nodes"].append(node)
        doc["meshes"].append({"primitives": prims})
    doc["scenes"][0]["nodes"] = list(range(len(groups)))


def texcoord_flags(doc, binary, painted):
    """How finely gltfpack keeps the texture coordinates.

    It spreads its steps over all repeats of a material's texture. With the usual 12 bits a texture that runs over sixteen
    repeats is off by one to two centimetres on the vehicle, which shows in exported skins (/paint/). Each repeat gets 4096
    steps here. Painted parts also keep the second coordinates, those of the camouflage, where no occlusion map uses them.
    """
    widest, loose, spans = 1.0, False, {}
    data = np.memmap(binary, dtype=np.uint8, mode="r")
    for prim in (v for mesh in doc["meshes"] for v in mesh["primitives"]):
        if prim["material"] not in painted:
            continue
        if "occlusionTexture" not in doc["materials"][prim["material"]]:
            loose = loose or "TEXCOORD_1" in prim["attributes"]
        for name in ("TEXCOORD_0", "TEXCOORD_1"):
            if name not in prim["attributes"]:
                continue
            accessor = doc["accessors"][prim["attributes"][name]]
            view = doc["bufferViews"][accessor["bufferView"]]
            if accessor["componentType"] != 5126 or view.get("byteStride", 8) != 8:
                raise ValueError("Unexpected texture coordinates")
            start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
            uv = data[start : start + accessor["count"] * 8].view(np.float32).reshape(-1, 2)
            spans.setdefault(prim["material"], []).append((uv.min(0), uv.max(0)))
    for ranges in spans.values():
        low = np.min([v[0] for v in ranges], 0)
        high = np.max([v[1] for v in ranges], 0)
        widest = max(widest, float((high - low).max()))
    bits = min(16, 12 + int(np.ceil(np.log2(widest / 1.05)))) if widest > 1.05 else 12
    return [*(["-vt", str(bits)] if bits > 12 else []), *(["-kv"] if loose else [])]


def variant(uid):
    u = units[uid]
    model = u["model"]
    dire = p / "geometry" / model
    g = exterior_document(dire, model)
    g["buffers"][0]["uri"] = Path(
        os.path.relpath(dire / (model + ".bin"), build)
    ).as_posix()
    imgs = []

    def texture(key):
        uri = "textures/" + outputs[key]
        if uri not in imgs:
            imgs.append(uri)
        return imgs.index(uri)

    for i, info in plans[uid].items():
        mat = g["materials"][i]
        pbr = mat["pbrMetallicRoughness"]
        if "color" in info:
            pbr["baseColorTexture"] = {"index": texture(info["color"])}
        if "pbr" in info:
            pbr.update(
                {
                    "metallicRoughnessTexture": {"index": texture(info["pbr"])},
                    "metallicFactor": 1.0,
                    "roughnessFactor": 1.0,
                }
            )
        if "normal" in info:
            mat["normalTexture"] = {"index": texture(info["normal"])}
        if "ao" in info:
            mat["occlusionTexture"] = {
                "index": texture(info["ao"]),
                "texCoord": 1,
                "strength": 0.78,
            }
        if "tile" in info:
            mat["extras"] = {"exteriorTileFile": outputs[info["tile"]]}
        if mat["name"].endswith("_water_cut_mask"):
            mat["alphaMode"] = "MASK"
            pbr["baseColorFactor"] = [1, 1, 1, 0]
    g["images"] = [{"uri": f} for f in imgs]
    g["textures"] = [
        {"extensions": {"EXT_texture_webp": {"source": i}}, "sampler": 0}
        for i in range(len(imgs))
    ]
    g["extensionsRequired"] = g["extensionsUsed"] = ["EXT_texture_webp"]
    if job.get("aircraft"):
        split_mount_nodes(g, dire, uid)
    src = build / ("work-" + uid + ".gltf")
    packed = build / ("work-" + uid + ".glb")
    src.write_text(json.dumps(g, separators=(",", ":")))
    subprocess.run(
        [
            pack,
            "-i",
            str(src),
            "-o",
            str(packed),
            "-cc",
            "-tr",
            "-ke",
            *(["-kn"] if job.get("aircraft") else []),
            "-km",
            "-vp",
            "16",
            *(
                []
                if job.get("aircraft") and not job.get("paint")
                # Any texture of an aircraft can be painted, but only those of the paint workshop's models are.
                else texcoord_flags(
                    g, dire / (model + ".bin"), {i for i, v in plans[uid].items() if ("color" if job.get("aircraft") else "tile") in v}
                )
            ),
        ],
        check=True,
        capture_output=True,
    )
    b = packed.read_bytes()
    jl = struct.unpack_from("<I", b, 12)[0]
    doc = json.loads(b[20 : 20 + jl])
    tail = b[20 + jl :]
    ids = {}
    for m in doc["materials"]:
        name = m.get("extras", {}).pop("exteriorTileFile", None)
        if not name:
            continue
        if name not in ids:
            ix = len(doc["images"])
            doc["images"].append({"uri": "textures/" + name})
            ids[name] = len(doc["textures"])
            doc["textures"].append({"extensions": {"EXT_texture_webp": {"source": ix}}})
        m["extras"] = {"exteriorPaintMask": True, "exteriorPaintTexture": ids[name]}
    if ids:
        doc["scenes"][doc.get("scene", 0)]["extras"] = {
            "exteriorPaint": {
                "texture": next(iter(ids.values())),
                "neutral": 0x61714E,
                "repeatsPerMeter": 0.36,
            }
        }
    assert doc.get("meshes") and any(v.get("primitives") for v in doc["meshes"])
    for im in doc.get("images", []):
        assert (out / im["uri"]).is_file(), im
    j = json.dumps(doc, separators=(",", ":")).encode()
    j += b" " * (-len(j) % 4)
    data = (
        struct.pack("<4sIII4s", b"glTF", 2, 20 + len(j) + len(tail), len(j), b"JSON")
        + j
        + tail
    )
    f = model + "-" + digest(data)[:12] + ".glb"
    if not (out / f).exists():
        (out / f).write_bytes(data)
    # work files kept under work/packtmp (bulk deletion is not permitted here)
    return uid, f


def safe_variant(uid):
    try:
        return variant(uid)
    except Exception as e:
        print("VARIANT FAILED", uid, repr(e)[:300], flush=True)
        return uid, None


with ThreadPoolExecutor(int(os.environ.get("WT_PACK_JOBS", 4))) as pool:
    result = {}
    for uid, f in pool.map(safe_variant, list(plans)):
        if f:
            result[uid] = f
print("units", len(units), "built", len(result), "skipped", len(units) - len(result), flush=True)
(out / "index.json").write_text(
    json.dumps(dict(sorted(result.items())), indent=2) + "\n"
)
print("built", len(result), "for", len(set(result.values())), "assets", flush=True)
