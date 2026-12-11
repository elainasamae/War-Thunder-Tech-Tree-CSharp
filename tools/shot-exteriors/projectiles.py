"""Render side-on replay artwork from the installed client's models and colour textures.

Uses the exteriors helper built by rebuild.py, NumPy and Pillow.
"""
import argparse
import json
import struct
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
TYPE_ART = {
    "ap_i_ball": "ac_ap", "ap_i_t_ball": "ac_ap", "ap_i_t_ball_M20": "ac_ap",
    "apcbc_tank": "tank_shell_apcbc", "apcr": "tank_shell_apcr",
    "apds_fs_long_tank": "tank_shell_apdsfs_long",
    "apds_fs_tungsten_l10_l15_tank": "tank_shell_apdsfs_ld_13",
    "he_frag_fs_tank": "tank_shell_he_fs", "he_frag_radio_fuse": "tank_shell_he_vt",
    "he_frag_tank": "tank_shell_he", "he_or_tank": "tank_shell_he",
    "heat_fs_tank": "tank_shell_heat_fs", "heat_mp_vt_tank": "tank_shell_heat_mp_vt_fs",
    "hesh_tank": "tank_shell_hesh", "sap_hei_t": "ac_he",
    "sap_hei_tank": "tank_shell_sap", "sap_tank": "tank_shell_sap", "sapcbc_tank": "tank_shell_sap",
}
FAMILIES = {key: "tank_shell_" + suffix for key, suffix in {
    "apfsds": "apdsfs", "apds": "apds", "apcr": "apcr", "ap": "ap",
    "aphe": "apcbc", "heat": "heat", "hesh": "hesh", "he": "he",
}.items()}


def catalogue():
    data = ROOT / "Data"
    site = json.loads((data / "shot/attackers.json").read_bytes())
    rows = {s["bullet"]: s for a in site["attackers"] if a.get("rank", 0) >= 7
            for s in a["shells"] if s.get("bullet")}
    names = {key.rsplit("@", 1)[0] for key in rows}
    index = json.loads((data / "datamine/ammunition/index.json").read_bytes())
    documents, exact = {}, {}
    for entry in index["entries"]:
        if entry.get("bulletName") not in names:
            continue
        path = data / entry["detailUrl"].lstrip("/")
        if path not in documents:
            documents[path] = json.loads(path.read_bytes())
        raw = documents[path]
        for key in entry["path"]:
            raw = raw[key]
        if isinstance(raw, list):
            raw = next((b for b in raw if isinstance(b, dict) and b.get("bulletName") == entry["bulletName"]), {})
        rocket = raw.get("rocket") or {}
        bullet = {**raw, **rocket}
        # Use the existing attackers.json identity, including its disambiguating suffix.
        speed = next((bullet[k] for k in ("speed", "endSpeed", "startSpeed") if bullet.get(k) is not None), None)
        key = entry["bulletName"] + "@" + str(speed).removesuffix(".0")
        if key not in rows:
            continue
        model = rocket.get("mesh") or raw.get("modelName") or raw.get("gbufferModelName")
        sabot = (raw.get("sabot") or {}).get("modelName", "")
        if not model and sabot.startswith("tank_sabot_"):
            model = "tank_shell_" + sabot.removeprefix("tank_sabot_")
        if model:
            if exact.get(key, model) != model:
                raise ValueError(f"Ambiguous game artwork for {key}")
            exact[key] = model
    rounds = {key: exact.get(key) or TYPE_ART.get(site["bullets"][key]["bt"]) or FAMILIES[s["family"]]
              for key, s in rows.items()}
    print(f"{len(rounds)} round identities, {len(exact)} direct or paired model bindings")
    return rounds


def render(stage, name):
    folder = stage / "geometry" / name
    doc = json.loads((folder / (name + ".gltf")).read_bytes())
    materials = json.loads((folder / "materials.json").read_bytes())
    binary = (folder / doc["buffers"][0]["uri"]).read_bytes()

    def accessor(index):
        a = doc["accessors"][index]
        view = doc["bufferViews"][a["bufferView"]]
        offset = view.get("byteOffset", 0) + a.get("byteOffset", 0)
        cols = {"VEC3": 3, "VEC2": 2, "SCALAR": 1}[a["type"]]
        dtype = {5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]]
        return np.frombuffer(binary, dtype, a["count"] * cols, offset).reshape(-1, cols)

    primitives = [p for mesh in doc["meshes"] for p in mesh["primitives"]]
    # These game models point along +X. Roll the view slightly so opposite fins separate.
    up = np.array([0., .95, -.31225])
    front = np.array([0., .31225, .95])
    def project(vertices):
        return np.column_stack((vertices[:, 0], -(vertices @ up), vertices @ front))

    screens = [project(accessor(p["attributes"]["POSITION"])) for p in primitives]
    vertices = np.vstack(screens)
    low, high = vertices.min(axis=0), vertices.max(axis=0)
    scale = min(600 / max(high[0]-low[0], 1e-6), 292 / max(high[1]-low[1], 1e-6))
    width, height = np.ceil((high-low)[:2] * scale).astype(int) + 5
    rgba = np.zeros((height, width, 4), np.uint8)
    depth = np.full((height, width), -np.inf)
    light = np.array([.23, .78, .58])
    for p, pos in zip(primitives, screens):
        pos[:, :2] = (pos[:, :2] - low[:2]) * scale + 2
        attrs = p["attributes"]
        uv, normals = accessor(attrs["TEXCOORD_0"]), accessor(attrs["NORMAL"])
        raw = (stage / "raw" / (materials[p["material"]]["color"] + ".rgba")).read_bytes()
        tw, th = struct.unpack_from("<II", raw)
        texture = np.frombuffer(raw, np.uint8, offset=8).reshape(th, tw, 4)
        for ids in accessor(p["indices"]).reshape(-1, 3):
            tri = pos[ids]
            x0, y0 = np.floor(tri[:, :2].min(axis=0)).astype(int)
            x1, y1 = np.ceil(tri[:, :2].max(axis=0)).astype(int) + 1
            a, b, c = tri[:, :2]
            ab, ac = b-a, c-a
            det = ab[0]*ac[1] - ab[1]*ac[0]
            if abs(det) < 1e-7:
                continue
            y, x = np.mgrid[y0:y1, x0:x1]
            x, y = x + .5 - a[0], y + .5 - a[1]
            v, w = (x*ac[1]-y*ac[0])/det, (ab[0]*y-ab[1]*x)/det
            u = 1-v-w
            z = u*tri[0,2] + v*tri[1,2] + w*tri[2,2]
            tile = depth[y0:y1, x0:x1]
            mask = (u >= 0) & (v >= 0) & (w >= 0) & (z > tile)
            if not mask.any():
                continue
            tile[mask] = z[mask]
            weights = np.column_stack((u[mask], v[mask], w[mask]))
            tex = weights @ uv[ids]
            rgb = texture[(tex[:,1]*th).astype(int) % th, (tex[:,0]*tw).astype(int) % tw, :3]
            n = weights @ normals[ids]
            n /= np.maximum(1e-6, np.linalg.norm(n, axis=1, keepdims=True))
            luminance = .68 + .55 * np.maximum(0, n @ light)
            shine = 28 * np.maximum(0, n @ ((front+light) / np.linalg.norm(front+light)))**10
            result = rgba[y0:y1, x0:x1]
            result[mask, :3] = np.clip(rgb*luminance[:,None]+shine[:,None], 0, 255).astype(np.uint8)
            result[mask, 3] = 255
    im = Image.fromarray(rgba)
    im.thumbnail((152, 76), Image.Resampling.LANCZOS)
    return im.crop(im.getchannel("A").getbbox())


def atlas(stage, output, rounds):
    models = sorted(set(rounds.values()) | set(FAMILIES.values()))
    sheet = Image.new("RGBA", (160 * 6, 80 * ((len(models)+5)//6)))
    sprites = {}
    for i, name in enumerate(models):
        im = render(stage, name)
        x, y = i % 6 * 160 + 3, i // 6 * 80 + 2
        sheet.paste(im, (x, y))
        # Native silhouette for the brief texture load or an unavailable image.
        mask = np.asarray(im.getchannel("A")) >= 80
        edge = []
        for c in np.linspace(0, im.width-1, 19).astype(int):
            ys = np.flatnonzero(mask[:, c])
            if len(ys):
                edge.append([int(c), int(ys[0]), int(ys[-1])+1])
        sprites[name] = {"rect": [x, y, im.width, im.height], "edge": edge}
    sheet.save(output / "projectile-sprites.webp", lossless=True, method=6)
    (output / "projectile-sprites.json").write_text(json.dumps({
        "rounds": dict(sorted(rounds.items())), "families": FAMILIES, "sprites": sprites,
    }, separators=(",", ":")) + "\n", encoding="utf8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game", type=Path, required=True)
    parser.add_argument("--exporter", type=Path, required=True)
    args = parser.parse_args()
    rounds = catalogue()
    with tempfile.TemporaryDirectory() as scratch:
        stage = Path(scratch)
        pack = args.game / "content/base/res/tanks/tanks.grp"
        models = sorted(set(rounds.values()) | set(FAMILIES.values()))
        (stage / "job.json").write_text(json.dumps({"extras": [], "packs": {m: str(pack) for m in models}}))
        subprocess.run([args.exporter, args.game, stage], check=True)
        atlas(stage, ROOT / "src/shot", rounds)
