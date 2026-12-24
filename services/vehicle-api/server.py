#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""WTWIKI vehicle data query API (read-only, stdlib only).

Serves the datamined / wiki vehicle datasets from
/srv/model-data/wtwiki-vehicle-data/snapshots/<snapshot>/data as JSON over HTTP.
Independent process on a loopback port; never writes to the data or the site.
"""
import argparse
import hmac
import json
import os
import re
import sys
import threading
import time
import unicodedata
from difflib import SequenceMatcher
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlsplit

SERVICE_NAME = "wtwiki-vehicle-api"
API_VERSION = "v1"
MAX_PATH_LEN = 2048
DETAIL_TABS_FALLBACK = ["equipment", "specifications", "ammunition", "loadouts", "radars"]
INCLUDE_KEYS = ("specifications", "ammunition", "loadouts", "details")
DEFAULT_INCLUDE = ("specifications", "ammunition")


def _norm_compact(s):
    if not s:
        return ""
    s = unicodedata.normalize("NFKC", str(s)).casefold()
    return "".join(ch for ch in s if ch.isalnum())


def missile_matches(items, query):
    key = _norm_compact(query)
    key = re.sub(r"(?:的)?(?:拆包数据|拆包参数|拆包|详细参数|参数|数据)$", "", key)
    if not key:
        return []
    ranked = []
    for item in items:
        names = [_norm_compact(item.get(field)) for field in ("id", "name", "nameZh", "nameEn")]
        if key in names:
            priority = 0
        elif any(value.startswith(key) for value in names):
            priority = 1
        elif any(key in value for value in names):
            priority = 2
        else:
            continue
        ranked.append((priority, item))
    return [m for _, m in sorted(ranked, key=lambda pair: pair[0])]


def missile_limit(raw):
    # The agent may serialize an optional integer as an empty value or "10.0".
    raw = raw.strip()
    if not raw or raw.lower() in ("null", "none", "undefined"):
        return 10
    if not re.fullmatch(r"[+-]?\d+(?:\.0+)?", raw):
        raise ValueError("invalid limit")
    value = int(raw.split(".")[0])
    return min(value, 50) if value > 0 else 10


def _norm_tokens(s):
    if not s:
        return []
    s = unicodedata.normalize("NFKC", str(s)).casefold()
    out, cur = [], []
    for ch in s:
        if ch.isalnum():
            cur.append(ch)
        elif cur:
            out.append("".join(cur))
            cur = []
    if cur:
        out.append("".join(cur))
    return out


def _read_json(path):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


class Dataset(object):
    def __init__(self, snapshot_hash, snapshot_dir, names_meta, spec, ammo, loadouts, detail_tabs, generated_at):
        self.snapshot = snapshot_hash
        self.snapshot_dir = snapshot_dir
        self.names_meta = names_meta
        self.generated_at = generated_at
        self.spec = spec
        self.ammo = ammo
        self.loadouts = loadouts
        self.detail_tabs = detail_tabs  # tab -> absolute dir (only existing dirs)
        self.ids = list(spec.keys())
        self.id_lower = {k.casefold(): k for k in self.ids}
        zh = names_meta.get("vehicles") or {}
        en = names_meta.get("english") or {}
        self.zh = zh
        self.en = en
        self.search_rows = []
        for vid in self.ids:
            z = zh.get(vid) or (spec.get(vid) or {}).get("vehicle") or vid
            e = en.get(vid) or (spec.get(vid) or {}).get("vehicle") or vid
            self.search_rows.append((
                vid,
                z,
                e,
                _norm_compact(vid),
                _norm_compact(z),
                _norm_compact(e),
                _norm_tokens(z) + _norm_tokens(e) + _norm_tokens(vid),
            ))
        # game version from fetch_status, e.g. "Game data 2.63.0.21"
        self.game_version = None
        for rec in spec.values():
            fs = rec.get("fetch_status") if isinstance(rec, dict) else None
            if isinstance(fs, str):
                m = re.search(r"(\d+(?:\.\d+){2,})", fs)
                if m:
                    self.game_version = m.group(1)
                    break
        self.loaded_at = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())

    def names(self, vid):
        z = self.zh.get(vid) or (self.spec.get(vid) or {}).get("vehicle") or vid
        e = self.en.get(vid) or (self.spec.get(vid) or {}).get("vehicle") or vid
        return z, e

    def resolve_id(self, raw):
        if raw in self.spec:
            return raw
        low = raw.casefold()
        if low in self.id_lower:
            return self.id_lower[low]
        return None

    def detail_file(self, tab, vid):
        d = self.detail_tabs.get(tab)
        if not d:
            return None, "tab_unavailable"
        p = os.path.join(d, vid + ".json")
        if not os.path.isfile(p):
            return None, "missing"
        try:
            with open(p, "r", encoding="utf-8") as f:
                return json.load(f), None
        except Exception:
            return None, "unreadable"

    def search(self, query, limit=10):
        qc = _norm_compact(query)
        qt = _norm_tokens(query)
        if not qc:
            return []
        scored = []
        for vid, z, e, nid, nzh, nen, toks in self.search_rows:
            score = 0.0
            field = None
            best = 0.0
            for name, val in (("id", nid), ("name_zh", nzh), ("name_en", nen)):
                if val == qc:
                    s = 1000.0
                elif val.startswith(qc):
                    s = 700.0 - min(120.0, (len(val) - len(qc)) * 6.0)
                elif qc in val:
                    s = 400.0 - min(120.0, (len(val) - len(qc)) * 4.0)
                else:
                    s = 0.0
                if s > best:
                    best = s
                    field = name
            if best <= 0 and qt:
                # all query tokens match the beginning of some vehicle token
                if all(any(t.startswith(q) for t in toks) for q in qt):
                    best = 300.0 - min(80.0, (len("".join(toks)) - len(qc)) * 2.0)
                    field = "tokens"
                else:
                    joined = " ".join(toks)
                    if all(q in joined for q in qt):
                        best = 180.0
                        field = "tokens"
            if best <= 0 and len(qc) >= 3:
                r = max(SequenceMatcher(None, qc, nzh).ratio(), SequenceMatcher(None, qc, nen).ratio())
                if r >= 0.62:
                    best = 100.0 * r
                    field = "fuzzy"
            if best > 0:
                scored.append((best, vid, z, e, field))
        scored.sort(key=lambda x: (-x[0], len(x[2]), x[1]))
        out = []
        for best, vid, z, e, field in scored[:limit]:
            out.append({
                "id": vid,
                "name_zh": z,
                "name_en": e,
                "score": round(best, 1),
                "matched": field,
            })
        return out


class Store(object):
    def __init__(self, data_root, site_current, openapi_file):
        self.data_root = data_root
        self.site_current = site_current
        self.openapi_file = openapi_file
        self.lock = threading.Lock()
        self.ds = None
        self.sig = None
        self._missiles = None
        self._missiles_sig = None
        self._missile_lock = threading.Lock()

    def _snapshot(self):
        cand = None
        link = os.path.join(self.site_current, ".wtwiki-vehicle-data")
        try:
            if os.path.exists(link):
                real = os.path.realpath(link)
                cand = os.path.basename(real.rstrip("/"))
        except Exception:
            cand = None
        snaps_root = os.path.join(self.data_root, "snapshots")
        if cand and os.path.isdir(os.path.join(snaps_root, cand, "data")):
            return cand
        # fallback: newest snapshot dir
        best, best_t = None, -1
        try:
            for name in os.listdir(snaps_root):
                p = os.path.join(snaps_root, name)
                if os.path.isdir(os.path.join(p, "data")):
                    t = os.path.getmtime(p)
                    if t > best_t:
                        best, best_t = name, t
        except Exception:
            pass
        return best

    def _names_path(self):
        p = os.path.join(self.site_current, "vehicle-names-zh.json")
        return p if os.path.isfile(p) else None

    def _signature(self, snap, names_path):
        nm = None
        if names_path:
            try:
                st = os.stat(names_path)
                nm = (st.st_mtime_ns, st.st_size)
            except Exception:
                nm = None
        if not self.data_root:
            files = ("vehicle-specifications.json", "vehicle-ammunition.json", "aircraft-loadouts.json", "vehicle-details/index.json")
            return (snap, nm, tuple(os.path.getmtime(os.path.join(self.site_current, f)) if os.path.isfile(os.path.join(self.site_current, f)) else None for f in files))
        return (snap, nm)

    def load(self, force=False):
        snap = self._snapshot() if self.data_root else "local"
        if not snap:
            raise RuntimeError("no vehicle-data snapshot found under %s/snapshots" % self.data_root)
        names_path = self._names_path()
        sig = self._signature(snap, names_path)
        with self.lock:
            if not force and self.ds is not None and sig == self.sig:
                return self.ds
        data_dir = os.path.join(self.data_root, "snapshots", snap, "data") if self.data_root else self.site_current
        t0 = time.time()
        spec = _read_json(os.path.join(data_dir, "vehicle-specifications.json"))
        ammo = _read_json(os.path.join(data_dir, "vehicle-ammunition.json"))
        loadouts = _read_json(os.path.join(data_dir, "aircraft-loadouts.json"))
        names_meta = _read_json(names_path) if names_path else {"vehicles": {}, "english": {}}
        generated_at = {
            "specifications": spec.get("generated_at"),
            "ammunition": ammo.get("generated_at"),
            "loadouts": loadouts.get("generated_at"),
            "names": names_meta.get("generated_at"),
        }
        tabs = {}
        idx_path = os.path.join(data_dir, "vehicle-details", "index.json")
        tab_hashes = {}
        if os.path.isfile(idx_path):
            try:
                idx = _read_json(idx_path)
                tab_hashes = idx.get("tabs") or {}
            except Exception:
                tab_hashes = {}
        for tab in DETAIL_TABS_FALLBACK:
            h = tab_hashes.get(tab)
            if h:
                d = os.path.join(data_dir, "vehicle-details", "%s-%s" % (tab, h))
                if os.path.isdir(d):
                    tabs[tab] = d
        ds = Dataset(snap, data_dir, names_meta, spec.get("vehicles") or {},
                     ammo.get("vehicles") or {}, loadouts.get("vehicles") or {}, tabs, generated_at)
        with self.lock:
            self.ds = ds
            self.sig = sig
        print("[%s] loaded snapshot %s: %d vehicles (%d ammo, %d loadouts) in %.2fs" % (
            time.strftime("%H:%M:%S"), snap[:12], len(ds.spec), len(ds.ammo), len(ds.loadouts), time.time() - t0),
            flush=True)
        return ds

    def get(self):
        ds = self.ds
        if ds is None:
            return self.load()
        return ds

    def missiles(self):
        with self._missile_lock:
            return self._load_missiles()

    def _load_missiles(self):
        site = os.path.realpath(self.site_current)
        catalogue = "datamine/ammunition/index.json"
        files = ["air-to-air-ballistics.json", "air-to-ground-ballistics.json",
                 "surface-to-air-ballistics.json"]
        sig = [site]
        for f in files + [catalogue]:
            fp = os.path.join(site, f)
            try:
                st = os.stat(fp); sig.append((f, st.st_mtime_ns, st.st_size))
            except Exception:
                sig.append((f, None, None))
        sig = tuple(sig)
        if self._missiles is not None and sig == self._missiles_sig:
            return self._missiles
        items, version = [], None
        by_bullet = {}
        try:
            index = _read_json(os.path.join(site, catalogue))
        except (OSError, ValueError):
            index = {}
        for e in index.get("entries", []):
            bullet = e.get("bulletName")
            if bullet and e.get("id") and e.get("file"):
                by_bullet.setdefault(bullet, []).append({
                    "file": os.path.basename(e["file"]),
                    "url": "https://wtwiki.pw/gamedata/?id=" + e["id"],
                })
        for f in files:
            fp = os.path.join(site, f)
            if not os.path.isfile(fp):
                continue
            try:
                d = _read_json(fp)
            except Exception:
                continue
            version = version or d.get("version")
            for m in d.get("missiles") or []:
                bullet = (m.get("rocket") or {}).get("bulletName") or m.get("id")
                if bullet in by_bullet and index.get("commit") and d.get("commit") == index["commit"]:
                    m["datamine_entries"] = by_bullet[bullet]
                items.append(m)
        self._missiles = {"version": version, "items": items,
                          "by_id": {m.get("id"): m for m in items if m.get("id")}}
        self._missiles_sig = sig
        return self._missiles


    def extra(self):
        """Tech tree / mods / radar / APS / auxiliary / maps static data, cached by file signature."""
        import glob as _glob
        files = []
        for pat in ("*-aviation.json", "*-ground.json", "*-helicopter.json", "*-ship.json", "*-boat.json",
                    "*-mods.json"):
            files += [f for f in _glob.glob(os.path.join(self.site_current, pat))
                      if not f.endswith(".gz")]
        for f in ("countries.json", "mod-names-zh.json", "modification-dependencies.json",
                  "modification-tier-requirements.json", "aircraft-radars.json",
                  "aircraft-radar-details.json", "vehicle-aps.json",
                  "vehicle-auxiliary-equipment.json", "maps/ground.json", "maps/air-sim.json"):
            files.append(os.path.join(self.site_current, f))
        sig = []
        for fp in sorted(set(files)):
            try:
                st = os.stat(fp); sig.append((fp, st.st_mtime_ns, st.st_size))
            except Exception:
                sig.append((fp, None, None))
        sig = tuple(sig)
        if getattr(self, "_extra", None) is not None and sig == getattr(self, "_extra_sig", None):
            return self._extra
        tree, mods = {}, {}
        countries, version = [], None
        try:
            c = _read_json(os.path.join(self.site_current, "countries.json"))
            countries = c.get("countries") or []
            version = c.get("game_data_version")
        except Exception:
            pass
        types = ("aviation", "ground", "helicopter", "ship", "boat")
        for ctry in countries:
            code = ctry.get("code")
            for t in types:
                fp = os.path.join(self.site_current, "%s-%s.json" % (code, t))
                if os.path.isfile(fp):
                    try:
                        d = _read_json(fp)
                        tree[(code, t)] = d
                        version = version or d.get("game_data_version")
                    except Exception:
                        pass
                fp = os.path.join(self.site_current, "%s-%s-mods.json" % (code, t))
                if os.path.isfile(fp):
                    try:
                        mods.update((_read_json(fp).get("vehicles") or {}))
                    except Exception:
                        pass
        def _load(name, default):
            try:
                return _read_json(os.path.join(self.site_current, name))
            except Exception:
                return default
        radar_simple = {a.get("id"): a for a in (_load("aircraft-radars.json", {}).get("aircraft") or []) if a.get("id")}
        self._extra = {
            "version": version, "countries": countries, "tree": tree, "mods": mods,
            "mod_names": (_load("mod-names-zh.json", {}).get("mods") or {}),
            "mod_deps": (_load("modification-dependencies.json", {}).get("vehicles") or {}),
            "mod_tiers": (_load("modification-tier-requirements.json", {}).get("vehicles") or {}),
            "radar_simple": radar_simple,
            "radar_details": (_load("aircraft-radar-details.json", {}).get("vehicles") or {}),
            "aps": (_load("vehicle-aps.json", {}).get("vehicles") or {}),
            "aux": (_load("vehicle-auxiliary-equipment.json", {}).get("vehicles") or {}),
            "maps_ground": (_load("maps/ground.json", {}).get("maps") or []),
            "maps_air": (_load("maps/air-sim.json", {}).get("maps") or []),
        }
        self._extra_sig = sig
        print("[%s] extra data: %d trees, %d mod vehicles, %d radars, %d aps, %d aux, %d+%d maps" % (
            time.strftime("%H:%M:%S"), len(tree), len(mods), len(radar_simple),
            len(self._extra["aps"]), len(self._extra["aux"]),
            len(self._extra["maps_ground"]), len(self._extra["maps_air"])), flush=True)
        return self._extra

    def openapi(self):
        try:
            return _read_json(self.openapi_file)
        except Exception:
            return None



COUNTRY_ALIASES = {"usa": "usa", "美国": "usa", "美系": "usa", "germany": "germany", "德国": "germany", "德系": "germany",
                   "ussr": "ussr", "苏联": "ussr", "苏系": "ussr", "俄罗斯": "ussr", "britain": "britain", "英国": "britain", "英系": "britain",
                   "japan": "japan", "日本": "japan", "日系": "japan", "china": "china", "中国": "china", "中系": "china",
                   "italy": "italy", "意大利": "italy", "意系": "italy", "france": "france", "法国": "france", "法系": "france",
                   "sweden": "sweden", "瑞典": "sweden", "瑞系": "sweden", "israel": "israel", "以色列": "israel"}
TREE_TYPE_ALIASES = {"aviation": "aviation", "air": "aviation", "空军": "aviation", "飞机": "aviation",
                     "ground": "ground", "陆军": "ground", "坦克": "ground", "地面": "ground",
                     "helicopter": "helicopter", "直升机": "helicopter",
                     "ship": "ship", "海军": "ship", "舰船": "ship", "boat": "boat", "小艇": "boat", "近海": "boat"}


def _slim_tree_vehicle(v):
    return {k: v.get(k) for k in ("unit_id", "vehicle", "rank", "rank_number", "tree_section",
            "group_name", "requirement_id", "requirement_name", "research_rp", "purchase_sl",
            "purchase_ge", "premium_kind", "battle_rating_ab", "battle_rating_rb",
            "battle_rating_sb") if v.get(k) is not None}


def _find_tree_vehicle(extra, vid):
    for (code, t), d in extra["tree"].items():
        for v in d.get("vehicles") or []:
            if v.get("unit_id") == vid:
                return code, t, d, v
    return None


def _slim_radar_detail(rec):
    out = []
    for r in (rec or {}).get("radars") or []:
        modes = []
        for m in r.get("modes") or []:
            modes.append({k: m.get(k) for k in ("name", "kind", "iff", "pd", "tws")
                          if m.get(k) is not None})
        out.append({"model": r.get("model"), "target_types": r.get("targetTypes"),
                    "capabilities": r.get("capabilities"), "modes": modes[:8]})
    return out

class RateLimiter(object):
    def __init__(self, limit=300, window=60.0):
        self.limit = limit
        self.window = window
        self.lock = threading.Lock()
        self.hits = {}

    def allow(self, key):
        now = time.monotonic()
        with self.lock:
            arr = self.hits.get(key)
            if arr is None:
                self.hits[key] = [now]
                if len(self.hits) > 20000:
                    self._gc(now)
                return True, 0
            cut = now - self.window
            while arr and arr[0] <= cut:
                arr.pop(0)
            if len(arr) >= self.limit:
                retry = max(1, int(self.window - (now - arr[0])) + 1)
                return False, retry
            arr.append(now)
            return True, 0

    def _gc(self, now):
        cut = now - self.window
        dead = [k for k, v in self.hits.items() if not v or v[-1] <= cut]
        for k in dead:
            self.hits.pop(k, None)



# ---------------------------------------------------------------------------
# Public site data (nation winrates / market / player battles).
# Source: the site's own public read-only API service on loopback
# (127.0.0.1:3108, same payloads nginx exposes at https://wtwiki.pw/api/...),
# with the public https endpoint as fallback. Responses are cached in memory
# and slimmed down to compact summaries for the agent.
# ---------------------------------------------------------------------------
import gzip as _gzip
import urllib.error as _urlerr
import urllib.request as _urlreq
from collections import Counter as _Counter
from urllib.parse import quote as _quote

UPSTREAM_BASES = [b.strip().rstrip("/") for b in os.environ.get(
    "WTWIKI_UPSTREAM_BASES", "http://127.0.0.1:3108").split(",") if b.strip()]

NATION_ZH = {
    "usa": "美国", "germany": "德国", "ussr": "苏联", "britain": "英国",
    "japan": "日本", "china": "中国", "italy": "意大利", "france": "法国",
    "sweden": "瑞典", "israel": "以色列",
}
NATION_ALIASES = {}
for _nid, _zh in NATION_ZH.items():
    NATION_ALIASES[_nid] = _nid
    NATION_ALIASES[_zh] = _nid
NATION_ALIASES.update({
    "苏联/俄罗斯": "ussr", "俄罗斯": "ussr", "俄": "ussr", "中": "china",
    "美": "usa", "德": "germany", "英": "britain", "日": "japan",
    "法": "france", "意": "italy", "瑞": "sweden", "以": "israel",
    "uk": "britain", "russia": "ussr", "soviet": "ussr",
})


class UpstreamError(Exception):
    pass


class Upstream(object):
    """Cached read-only client for the site's public API."""

    def __init__(self, bases=None):
        self.bases = bases or UPSTREAM_BASES
        self.cache = {}
        self.lock = threading.Lock()

    def _fetch(self, path):
        last = None
        for base in self.bases:
            try:
                req = _urlreq.Request(base + path, headers={
                    "Accept": "application/json",
                    "Accept-Encoding": "gzip",
                    "User-Agent": "wtwiki-vehicle-api/1.1 (read-only agent data)",
                })
                with _urlreq.urlopen(req, timeout=20) as resp:
                    body = resp.read()
                    if (resp.headers.get("Content-Encoding") or "").lower() == "gzip":
                        body = _gzip.decompress(body)
                return json.loads(body.decode("utf-8"))
            except Exception as exc:  # try next base
                last = exc
        raise UpstreamError("upstream unavailable: %r" % (last,))

    def get(self, path, ttl):
        now = time.time()
        with self.lock:
            hit = self.cache.get(path)
            if hit and now - hit[0] < ttl:
                return hit[1]
            try:
                data = self._fetch(path)
            except UpstreamError:
                if hit:  # serve stale rather than fail
                    return hit[1]
                raise
            self.cache[path] = (now, data)
            if len(self.cache) > 60:
                for k in sorted(self.cache, key=lambda k: self.cache[k][0])[:20]:
                    self.cache.pop(k, None)
            return data


UPSTREAM = Upstream()


def _round(v, nd=2):
    return round(v, nd) if isinstance(v, (int, float)) else v


def _iso(ts):
    try:
        return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(int(ts)))
    except Exception:
        return None


def summarize_winrates(data, bracket_id="all", nation=None):
    brackets = data.get("brackets") or []
    br = None
    for b in brackets:
        if b.get("id") == bracket_id:
            br = b
            break
    if br is None and brackets:
        br = brackets[0]
    if br is None:
        raise UpstreamError("no winrate brackets in upstream data")
    rows = []
    nations = sorted(br.get("nations") or [],
                     key=lambda n: -(n.get("winRate") or 0))
    for i, n in enumerate(nations, 1):
        nid = n.get("nation")
        rows.append({
            "rank": i,
            "nation": nid,
            "nation_zh": NATION_ZH.get(nid, nid),
            "win_rate_percent": _round((n.get("winRate") or 0) * 100, 2),
            "wins": n.get("wins"),
            "games": n.get("games"),
        })
    mode = data.get("mode") or ""
    out = {
        "mode": mode,
        "mode_label": "空战历史" if mode.startswith("air") else "陆战历史",
        "month": data.get("month"),
        "months_available": data.get("months"),
        "from": data.get("from"),
        "to": data.get("to"),
        "updated_at": data.get("updated_at"),
        "bracket": {"id": br.get("id"), "label": br.get("label"),
                    "battles": br.get("battles")},
        "brackets_available": [{"id": b.get("id"), "label": b.get("label")}
                               for b in brackets],
        "nations": rows,
        "note": "胜率基于本站收录的对局样本，非官方全量统计；games 为该国出场局数。",
    }
    if nation:
        focus = next((r for r in rows if r["nation"] == nation), None)
        out["focus"] = focus or {"nation": nation,
                                 "nation_zh": NATION_ZH.get(nation, nation),
                                 "win_rate_percent": None,
                                 "note": "该分段暂无此国家样本"}
    return out


def _slim_market_item(it):
    if not isinstance(it, dict):
        return None
    return {
        "id": it.get("id"),
        "name": it.get("name"),
        "type": it.get("type"),
        "country": it.get("country"),
        "country_zh": NATION_ZH.get(it.get("country"), it.get("country")),
        "price_gjn": it.get("price"),
        "buy_price_gjn": it.get("buyPrice"),
        "change24_percent": _round(it.get("change24"), 2),
        "change7d_percent": _round(it.get("change7d"), 2),
        "sell_orders": it.get("depth"),
        "buy_orders": it.get("buyDepth"),
    }


def market_items():
    data = UPSTREAM.get("/api/market/items", ttl=120)
    items = data.get("items") if isinstance(data, dict) else data
    return data, items or []


def search_market(items, query, limit=10):
    qc = _norm_compact(query)
    qt = _norm_tokens(query)
    if not qc:
        return []
    scored = []
    for it in items:
        name = it.get("name") or ""
        hay_fields = [name, it.get("hash") or "", it.get("country") or "",
                      NATION_ZH.get(it.get("country"), ""), it.get("type") or ""]
        best = 0.0
        for val in hay_fields:
            nv = _norm_compact(val)
            if not nv:
                continue
            if nv == qc:
                s = 1000.0
            elif nv.startswith(qc):
                s = 700.0 - min(120.0, (len(nv) - len(qc)) * 4.0)
            elif qc in nv:
                s = 450.0 - min(120.0, (len(nv) - len(qc)) * 2.0)
            else:
                s = 0.0
            best = max(best, s)
        if best <= 0 and qt:
            toks = []
            for val in hay_fields:
                toks += _norm_tokens(val)
            if all(any(t.startswith(q) for t in toks) for q in qt):
                best = 300.0
            elif all(q in " ".join(toks) for q in qt):
                best = 180.0
        if best <= 0 and len(qc) >= 3:
            r = SequenceMatcher(None, qc, _norm_compact(name)).ratio()
            if r >= 0.6:
                best = 100.0 * r
        if best > 0:
            scored.append((best, len(name), it))
    scored.sort(key=lambda x: (-x[0], x[1]))
    return [_slim_market_item(it) for _, _, it in scored[:limit]]


def summarize_market_item(detail, listing):
    item = (detail or {}).get("item") or {}
    candles = (detail or {}).get("candles") or []
    out = {
        "id": item.get("id") or (listing or {}).get("id"),
        "name": item.get("name") or (listing or {}).get("name"),
        "type": (listing or {}).get("type"),
        "country": (listing or {}).get("country"),
        "country_zh": NATION_ZH.get((listing or {}).get("country"),
                                    (listing or {}).get("country")),
        "price_gjn": (listing or {}).get("price"),
        "buy_price_gjn": (listing or {}).get("buyPrice"),
        "change24_percent": _round((listing or {}).get("change24"), 2),
        "change7d_percent": _round((listing or {}).get("change7d"), 2),
        "sell_orders": (listing or {}).get("depth"),
        "buy_orders": (listing or {}).get("buyDepth"),
        "note": "价格为战雷市场 GJN 挂单价（price=最低卖价，buy_price=最高求购价），实时变动，以市场页面为准。",
    }
    if candles:
        def window(n):
            seg = candles[-n:] if n else candles
            highs = [c["high"] for c in seg if isinstance(c.get("high"), (int, float))]
            lows = [c["low"] for c in seg if isinstance(c.get("low"), (int, float))]
            if not highs or not lows:
                return None
            return {"high": max(highs), "low": min(lows),
                    "first_close": seg[0].get("close"),
                    "last_close": seg[-1].get("close")}
        last = candles[-1]
        out["history"] = {
            "ticks": (detail or {}).get("ticks"),
            "candles": len(candles),
            "candle_interval_hours": 1,
            "from": _iso(candles[0].get("time")),
            "to": _iso(last.get("time")),
            "last": {"time": _iso(last.get("time")), "close": last.get("close"),
                     "buy": last.get("buy"), "sell_orders": last.get("depth"),
                     "buy_orders": last.get("buyDepth")},
            "last_24h": window(24),
            "last_7d": window(24 * 7),
            "all_recorded": window(0),
        }
    return out


def _battle_stats(battles):
    wins = sum(1 for b in battles if b.get("outcome") == "victory")
    losses = sum(1 for b in battles if b.get("outcome") == "defeat")
    kills = sum(b.get("kills") or 0 for b in battles)
    deaths = sum(b.get("deaths") or 0 for b in battles)
    n = len(battles)
    decided = wins + losses
    return {
        "battles": n,
        "wins": wins, "losses": losses, "unknown_outcomes": n - wins - losses,
        "win_rate_percent": _round(wins * 100.0 / decided, 1) if decided else None,
        "kills": kills, "deaths": deaths,
        "kd": _round(kills / deaths, 2) if deaths else None,
        "air_kills": sum(b.get("airKills") or 0 for b in battles),
        "ground_kills": sum(b.get("groundKills") or 0 for b in battles),
        "naval_kills": sum(b.get("navalKills") or 0 for b in battles),
        "assists": sum(b.get("assists") or 0 for b in battles),
        "captures": sum(b.get("captures") or 0 for b in battles),
        "avg_score": _round(sum(b.get("score") or 0 for b in battles) / n, 0) if n else None,
        "avg_team_rank": _round(
            sum(b.get("teamRank") or 0 for b in battles) / n, 1) if n else None,
    }


def summarize_player(data, name, limit):
    # history=1 returns every saved battle for the nickname; aggregate
    # overall stats from all of them and recent stats from the newest slice.
    battles = data.get("battles") or []
    total = data.get("total") or len(battles)
    if not battles or not total:
        return {"found": False, "name": name, "total_saved_battles": 0,
                "note": "本站暂未收录该玩家的战绩（昵称需与游戏内完全一致，含大小写与符号）。"}
    recent_slice = battles[:limit]
    vehicles = _Counter()
    countries = _Counter()
    modes = _Counter()
    vtypes = _Counter()
    for b in battles:
        for v in b.get("usedVehicles") or []:
            if isinstance(v, dict) and v.get("name"):
                vehicles[v["name"]] += 1
        for c in b.get("playerCountries") or []:
            countries[c] += 1
        if b.get("mode"):
            modes[b["mode"]] += 1
        if b.get("vehicleType"):
            vtypes[b["vehicleType"]] += 1
    recent = []
    for b in battles[:5]:
        veh = [v.get("name") for v in (b.get("usedVehicles") or [])
               if isinstance(v, dict) and v.get("name")]
        recent.append({
            "time": _iso(b.get("startTime")),
            "outcome": b.get("outcome"),
            "vehicles": veh,
            "mode": b.get("mode"),
            "vehicle_type": b.get("vehicleType"),
            "battle_rating": b.get("roomBattleRating"),
            "kills": b.get("kills"), "deaths": b.get("deaths"),
            "score": b.get("score"), "team_rank": b.get("teamRank"),
        })
    return {
        "found": True,
        "name": data.get("nickname") or name,
        "clan_tag": battles[0].get("clanTag"),
        "total_saved_battles": total,
        "saved_since": _iso(data.get("since")),
        "overall_saved": _battle_stats(battles),
        "recent": _battle_stats(recent_slice),
        "recent_limit": limit,
        "top_vehicles": [{"name": k, "battles": v}
                         for k, v in vehicles.most_common(5)],
        "countries": [{"nation": k, "nation_zh": NATION_ZH.get(k, k),
                       "battles": v} for k, v in countries.most_common()],
        "modes": dict(modes),
        "vehicle_types": dict(vtypes),
        "last_battle_at": _iso(battles[0].get("startTime")),
        "recent_battles": recent,
        "note": "战绩为本站收录对局的汇总（非官方全量生涯数据）；overall_saved 为全部收录场次，recent 为最近若干场。",
    }



class Handler(BaseHTTPRequestHandler):
    server_version = SERVICE_NAME + "/" + API_VERSION
    protocol_version = "HTTP/1.1"

    # injected by serve()
    store = None
    api_key = None
    limiter = None

    def log_message(self, fmt, *args):
        pass

    def _log(self, status, started, size):
        try:
            sys.stdout.write("%s %s %s %s %d %.1fms %dB\n" % (
                time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), self._client_ip(),
                self.command, urlsplit(self.path).path[:200], status, (time.time() - started) * 1000.0, size))
            sys.stdout.flush()
        except Exception:
            pass

    def _client_ip(self):
        for h in ("CF-Connecting-IP", "X-Forwarded-For"):
            v = self.headers.get(h)
            if v:
                return v.split(",")[0].strip()[:64]
        return self.client_address[0]

    def _send(self, status, obj, extra_headers=None, started=None):
        body = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        try:
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            if extra_headers:
                for k, v in extra_headers.items():
                    self.send_header(k, v)
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass
        if started is not None:
            self._log(status, started, len(body))

    def _err(self, status, code, message, started=None, extra=None):
        payload = {"error": {"code": code, "message": message}}
        if extra:
            payload["error"].update(extra)
        self._send(status, payload, started=started)

    def _authorized(self):
        key = self.api_key
        if not key:
            return False
        got = self.headers.get("X-API-Key")
        if not got:
            auth = self.headers.get("Authorization") or ""
            if auth.lower().startswith("bearer "):
                got = auth[7:].strip()
        if not got:
            return False
        return hmac.compare_digest(got.encode("utf-8"), key.encode("utf-8"))

    def do_HEAD(self):
        self._handle()

    def do_GET(self):
        self._handle()

    def do_POST(self):
        self._send(405, {"error": {"code": "method_not_allowed", "message": "Only GET is supported"}},
                   extra_headers={"Allow": "GET, HEAD"}, started=time.time())

    def do_PUT(self):
        self.do_POST()

    def do_DELETE(self):
        self.do_POST()

    def do_PATCH(self):
        self.do_POST()

    def _handle(self):
        started = time.time()
        raw = self.path
        if len(raw) > MAX_PATH_LEN:
            return self._err(414, "uri_too_long", "Request URI too long", started)
        try:
            u = urlsplit(raw)
            path = u.path or "/"
            if "//" in path:
                path = re.sub(r"/{2,}", "/", path)
            if len(path) > 1 and path.endswith("/"):
                path = path[:-1]
            qs = parse_qs(u.query, keep_blank_values=True, max_num_fields=20)

            # public endpoints
            if path == "/healthz":
                ds = self.store.get()
                return self._send(200, {"ok": True, "service": SERVICE_NAME, "snapshot": ds.snapshot}, started=started)
            if path == "/openapi.json":
                doc = self.store.openapi()
                if doc is None:
                    return self._err(500, "internal_error", "OpenAPI document unavailable", started)
                return self._send(200, doc, started=started)

            # everything else requires the API key
            if not self._authorized():
                return self._err(401, "unauthorized", "Missing or invalid API key (send X-API-Key header)", started)
            ok, retry = self.limiter.allow(self._client_ip())
            if not ok:
                return self._err(429, "rate_limited", "Too many requests, slow down", started,
                                 extra={"retry_after_seconds": retry})
            if path == "/" or path == "/v1":
                return self._send(200, {
                    "service": SERVICE_NAME, "api_version": API_VERSION,
                    "docs": "/openapi.json",
                    "endpoints": ["/v1/meta", "/v1/search?q=", "/v1/vehicles/{id}",
                                  "/v1/vehicles/{id}/specifications", "/v1/vehicles/{id}/ammunition",
                                  "/v1/vehicles/{id}/loadouts", "/v1/vehicles/{id}/details/{tab}",
                                  "/v1/missiles/search?q=", "/v1/missiles/{id}",
                                  "/v1/winrates?mode=ground&month=YYYY-MM&bracket=all&nation=",
                                  "/v1/market/search?q=", "/v1/market/item?id=", "/v1/player?name=",
                                  "/v1/tree?country=&type=", "/v1/tree/vehicle?id=", "/v1/mods?id=",
                                  "/v1/equipment?id=", "/v1/maps/search?q="],
                }, started=started)

            ds = self.store.get()


            if path == "/v1/tree":
                ex = self.store.extra()
                country = COUNTRY_ALIASES.get((qs.get("country") or [""])[0].strip()) or \
                    COUNTRY_ALIASES.get((qs.get("country") or [""])[0].strip().lower())
                ttype = TREE_TYPE_ALIASES.get((qs.get("type") or ["ground"])[0].strip()) or \
                    TREE_TYPE_ALIASES.get((qs.get("type") or ["ground"])[0].strip().lower())
                if not country or not ttype:
                    return self._err(400, "bad_request",
                                     "country (usa/germany/ussr/britain/japan/china/italy/france/sweden/israel or Chinese) and type (aviation/ground/helicopter/ship/boat) required", started)
                d = ex["tree"].get((country, ttype))
                if not d:
                    return self._err(404, "not_found", "No such tech tree", started)
                rank = (qs.get("rank") or [""])[0].strip()
                vs = d.get("vehicles") or []
                if rank:
                    vs = [v for v in vs if str(v.get("rank_number")) == rank or v.get("rank") == rank]
                return self._send(200, {"country": country, "type": ttype,
                                        "game_version": ex["version"], "summary": d.get("summary"),
                                        "vehicle_count": len(vs),
                                        "vehicles": [_slim_tree_vehicle(v) for v in vs[:120]]}, started=started)

            if path == "/v1/tree/vehicle":
                ex = self.store.extra()
                raw = (qs.get("id") or qs.get("q") or [""])[0].strip()
                if not raw:
                    return self._err(400, "bad_request", "missing id (vehicle id; use /v1/search to resolve names)", started)
                vid = ds.resolve_id(raw) or raw
                found = _find_tree_vehicle(ex, vid)
                if not found:
                    return self._err(404, "not_found", "Vehicle not in any tech tree", started)
                code, ttype, d, v = found
                by_id = {x.get("unit_id"): x for x in d.get("vehicles") or []}
                chain, cur, seen = [], v, set()
                while cur is not None and cur.get("requirement_id") and cur["requirement_id"] not in seen:
                    seen.add(cur["requirement_id"])
                    cur = by_id.get(cur["requirement_id"])
                    if cur is not None:
                        chain.append(_slim_tree_vehicle(cur))
                successors = [_slim_tree_vehicle(x) for x in d.get("vehicles") or []
                              if x.get("requirement_id") == vid]
                z, e = ds.names(vid)
                return self._send(200, {"id": vid, "name_zh": z, "name_en": e,
                                        "country": code, "type": ttype, "game_version": ex["version"],
                                        "vehicle": _slim_tree_vehicle(v),
                                        "research_chain_before": chain,
                                        "unlocks_next": successors}, started=started)

            if path == "/v1/mods":
                ex = self.store.extra()
                raw = (qs.get("id") or qs.get("q") or [""])[0].strip()
                if not raw:
                    return self._err(400, "bad_request", "missing id (vehicle id; use /v1/search to resolve names)", started)
                vid = ds.resolve_id(raw) or raw
                rec = ex["mods"].get(vid)
                if not rec:
                    return self._err(404, "not_found", "No modification data for vehicle", started)
                cats = []
                for cat in rec.get("categories") or []:
                    mods = []
                    for m in cat.get("mods") or []:
                        mods.append({"mod_id": m.get("mod_id"), "name": m.get("name"),
                                     "name_zh": ex["mod_names"].get(m.get("mod_id")),
                                     "tier": m.get("tier"), "column": m.get("column"),
                                     "research_rp": m.get("research_rp"),
                                     "purchase_sl": m.get("purchase_sl"),
                                     "ge_cost": m.get("ge_cost")})
                    cats.append({"category": cat.get("name"), "mods": mods})
                z, e = ds.names(vid)
                return self._send(200, {"id": vid, "name_zh": z, "name_en": e,
                                        "game_version": ex["version"], "categories": cats,
                                        "dependencies": ex["mod_deps"].get(vid) or {},
                                        "tier_requirements": (ex["mod_tiers"].get(vid) or {}).get("required_to_unlock_next")},
                                  started=started)

            if path == "/v1/equipment":
                ex = self.store.extra()
                raw = (qs.get("id") or qs.get("q") or [""])[0].strip()
                if not raw:
                    return self._err(400, "bad_request", "missing id (vehicle id; use /v1/search to resolve names)", started)
                vid = ds.resolve_id(raw) or raw
                out = {"id": vid, "game_version": ex["version"]}
                z, e = ds.names(vid)
                out["name_zh"], out["name_en"] = z, e
                rs = ex["radar_simple"].get(vid)
                if rs:
                    out["radar"] = rs.get("radar")
                rd = ex["radar_details"].get(vid)
                if rd:
                    out["radar_details"] = _slim_radar_detail(rd)
                if ex["aps"].get(vid):
                    aps = dict(ex["aps"][vid])
                    out["aps"] = aps
                aux = ex["aux"].get(vid)
                if aux:
                    out["auxiliary_equipment"] = [x.get("label") for x in aux.get("equipment") or []
                                                  if x.get("present")]
                    if aux.get("thermal_imaging"):
                        out["thermal_imaging"] = aux.get("thermal_imaging")
                if len(out) <= 4:
                    return self._err(404, "not_found", "No radar/APS/auxiliary equipment data for vehicle", started)
                return self._send(200, out, started=started)

            if path == "/v1/maps/search":
                ex = self.store.extra()
                q = (qs.get("q") or [""])[0].strip()
                out = []
                for kind, maps in (("ground", ex["maps_ground"]), ("air", ex["maps_air"])):
                    for m in maps:
                        name = m.get("name") or {}
                        hay = " ".join([str(m.get("id") or ""), str(name.get("en") or ""),
                                        str(name.get("zh") or "")]).lower()
                        if not q or q.lower() in hay:
                            out.append({"id": m.get("id"), "kind": kind,
                                        "name_en": name.get("en"), "name_zh": name.get("zh")})
                return self._send(200, {"query": q, "count": len(out), "results": out[:60]},
                                  started=started)

            if path == "/v1/winrates":
                mode_raw = (qs.get("mode") or ["ground"])[0].strip().lower()
                if mode_raw in ("air", "air_realistic", "空战", "空战历史", "飞机"):
                    mode = "air"
                elif mode_raw in ("ground", "ground_realistic", "陆战", "陆战历史", "坦克", ""):
                    mode = "ground"
                else:
                    return self._err(400, "bad_request",
                                     "mode must be 'air' (空战历史) or 'ground' (陆战历史)", started)
                month = (qs.get("month") or [""])[0].strip()
                if month and not re.match(r"^\d{4}-\d{2}$", month):
                    return self._err(400, "bad_request", "month must be YYYY-MM", started)
                bracket_raw = (qs.get("bracket") or ["all"])[0].strip().lower()
                bracket_map = {"all": "all", "全部": "all", "1-3": "1-3",
                               "1.0-3.7": "1-3", "1.0–3.7": "1-3",
                               "4-6": "4-6", "4.0-6.7": "4-6", "4.0–6.7": "4-6",
                               "7-9": "7-9", "7.0-9.7": "7-9", "7.0–9.7": "7-9",
                               "10+": "10+", "10.0+": "10+", "顶级": "10+"}
                bracket = bracket_map.get(bracket_raw)
                if not bracket:
                    return self._err(400, "bad_request",
                                     "bracket must be one of all, 1-3, 4-6, 7-9, 10+", started)
                nation_raw = (qs.get("nation") or [""])[0].strip()
                nation = None
                if nation_raw:
                    nation = NATION_ALIASES.get(nation_raw) or \
                        NATION_ALIASES.get(nation_raw.lower())
                    if not nation:
                        return self._err(400, "bad_request",
                                         "unknown nation (use e.g. china/中国, ussr/苏联, usa/美国)", started)
                upath = "/api/stats/nation-winrates?mode=" + mode
                if month:
                    upath += "&month=" + month
                try:
                    data = UPSTREAM.get(upath, ttl=600)
                except UpstreamError:
                    return self._err(502, "upstream_unavailable",
                                     "Winrate data source temporarily unavailable", started)
                return self._send(200, summarize_winrates(data, bracket, nation),
                                  started=started)

            if path == "/v1/market/search":
                q = (qs.get("q") or [""])[0].strip()
                if not q:
                    return self._err(400, "bad_request", "missing q", started)
                try:
                    limit = int((qs.get("limit") or ["10"])[0])
                except Exception:
                    return self._err(400, "bad_request", "limit must be 1-50", started)
                if limit < 1 or limit > 50:
                    return self._err(400, "bad_request", "limit must be 1-50", started)
                try:
                    meta, items = market_items()
                except UpstreamError:
                    return self._err(502, "upstream_unavailable",
                                     "Market data source temporarily unavailable", started)
                res = search_market(items, q, limit)
                return self._send(200, {
                    "query": q, "count": len(res),
                    "market_items_total": len(items),
                    "generated_at": _iso(meta.get("generated")) if isinstance(meta, dict) else None,
                    "currency": "GJN",
                    "results": res,
                }, started=started)

            if path == "/v1/market/item":
                id_raw = (qs.get("id") or [""])[0].strip()
                q = (qs.get("q") or [""])[0].strip()
                try:
                    meta, items = market_items()
                except UpstreamError:
                    return self._err(502, "upstream_unavailable",
                                     "Market data source temporarily unavailable", started)
                listing = None
                if id_raw:
                    if not id_raw.isdigit():
                        return self._err(400, "bad_request", "id must be an integer", started)
                    listing = next((it for it in items
                                    if str(it.get("id")) == id_raw), None)
                elif q:
                    hits = search_market(items, q, 1)
                    if hits:
                        listing = next((it for it in items
                                        if it.get("id") == hits[0]["id"]), None)
                else:
                    return self._err(400, "bad_request", "missing id (or q)", started)
                if listing is None:
                    return self._err(404, "not_found", "Market item not found", started)
                detail = None
                try:
                    detail = UPSTREAM.get("/api/market/item?id=%s" % listing.get("id"),
                                          ttl=300)
                except UpstreamError:
                    detail = None
                out = summarize_market_item(detail, listing)
                out["generated_at"] = _iso(meta.get("generated")) if isinstance(meta, dict) else None
                return self._send(200, out, started=started)

            if path == "/v1/player":
                name = (qs.get("name") or qs.get("nickname") or [""])[0].strip()
                if not name:
                    return self._err(400, "bad_request", "missing name", started)
                if len(name) > 64:
                    return self._err(400, "bad_request", "name too long", started)
                try:
                    limit_req = int((qs.get("limit") or ["20"])[0])
                except Exception:
                    return self._err(400, "bad_request", "limit must be 1-100", started)
                limit = next((x for x in (1, 5, 10, 20, 50, 100)
                              if limit_req <= x), 100)
                upath = ("/api/replays?nickname=%s&history=1&limit=%d&mode=all"
                         % (_quote(name), limit))
                try:
                    data = UPSTREAM.get(upath, ttl=120)
                except UpstreamError:
                    return self._err(502, "upstream_unavailable",
                                     "Player data source temporarily unavailable", started)
                return self._send(200, summarize_player(data, name, limit),
                                  started=started)

            if path == "/v1/missiles/search":
                q = (qs.get("q") or [""])[0].strip()
                if not q:
                    return self._err(400, "bad_request", "missing q", started)
                try:
                    limit = missile_limit((qs.get("limit") or ["10"])[0])
                except ValueError:
                    return self._err(400, "bad_request", "limit must be 1-50", started)
                ms = self.store.missiles()
                out = []
                for m in missile_matches(ms["items"], q)[:limit]:
                    out.append({"id": m.get("id"), "name": m.get("name"),
                                "name_zh": m.get("nameZh"), "name_en": m.get("nameEn"),
                                "category": m.get("category")})
                return self._send(200, {"query": q, "count": len(out),
                                        "game_version": ms["version"], "results": out}, started=started)
            mm = re.match(r"^/v1/missiles/([^/]+)$", path)
            if mm:
                from urllib.parse import unquote as _uq
                mid = _uq(mm.group(1))
                ms = self.store.missiles()
                m = ms["by_id"].get(mid)
                if not m:
                    exact = [item for item in missile_matches(ms["items"], mid)
                             if any(_norm_compact(item.get(k)) == _norm_compact(mid)
                                    for k in ("id", "name", "nameZh", "nameEn"))]
                    if len(exact) == 1:
                        m = exact[0]
                if not m:
                    return self._err(404, "not_found", "missile not found", started)
                summary = {k: m.get(k) for k in ("id", "name", "nameZh", "nameEn", "category") if m.get(k)}
                if m.get("datamine_entries"):
                    summary["datamine_entries"] = m["datamine_entries"]
                for sec in ("rocket", "guidance", "seeker", "ballistics", "properties"):
                    v = m.get(sec)
                    if isinstance(v, dict):
                        summary[sec] = {k: val for k, val in v.items()
                                        if isinstance(val, (int, float, str, bool))}
                for k, v in m.items():
                    if k not in summary and isinstance(v, (int, float, str, bool)) and k not in ("file", "source", "nameSource"):
                        summary[k] = v
                return self._send(200, {"game_version": ms["version"], "missile": summary}, started=started)
            if path == "/v1/meta":
                return self._send(200, {
                    "service": SERVICE_NAME,
                    "api_version": API_VERSION,
                    "snapshot": ds.snapshot,
                    "game_version": ds.game_version,
                    "generated_at": ds.generated_at,
                    "counts": {
                        "vehicles": len(ds.spec),
                        "specifications": len(ds.spec),
                        "ammunition": len(ds.ammo),
                        "loadouts": len(ds.loadouts),
                    },
                    "detail_tabs": sorted(ds.detail_tabs.keys()),
                }, started=started)

            if path == "/v1/search":
                q = (qs.get("q") or [""])[0]
                if not q.strip():
                    return self._err(400, "bad_request", "Query parameter 'q' is required", started)
                lim_raw = (qs.get("limit") or ["10"])[0]
                try:
                    limit = int(lim_raw)
                except Exception:
                    return self._err(400, "bad_request", "Parameter 'limit' must be an integer between 1 and 50", started)
                if limit < 1 or limit > 50:
                    return self._err(400, "bad_request", "Parameter 'limit' must be between 1 and 50", started)
                res = ds.search(q, limit)
                return self._send(200, {"query": q, "count": len(res), "results": res}, started=started)

            m = re.match(r"^/v1/vehicles/([^/]+)$", path)
            if m:
                vid = ds.resolve_id(unquote(m.group(1)))
                if not vid:
                    return self._err(404, "not_found", "Vehicle not found", started)
                inc_raw = (qs.get("include") or [""])[0]
                if inc_raw.strip():
                    inc = [x.strip() for x in inc_raw.split(",") if x.strip()]
                    bad = [x for x in inc if x not in INCLUDE_KEYS]
                    if bad:
                        return self._err(400, "bad_request", "Unknown include value(s): %s (allowed: %s)" % (
                            ", ".join(bad), ", ".join(INCLUDE_KEYS)), started)
                else:
                    inc = list(DEFAULT_INCLUDE)
                z, e = ds.names(vid)
                out = {"id": vid, "name_zh": z, "name_en": e, "snapshot": ds.snapshot,
                       "game_version": ds.game_version}
                if "specifications" in inc:
                    out["specifications"] = ds.spec.get(vid)
                if "ammunition" in inc:
                    out["ammunition"] = ds.ammo.get(vid)
                if "loadouts" in inc:
                    out["loadouts"] = ds.loadouts.get(vid)
                if "details" in inc:
                    det = {}
                    for tab in sorted(ds.detail_tabs.keys()):
                        val, _ = ds.detail_file(tab, vid)
                        det[tab] = val
                    out["details"] = det
                return self._send(200, out, started=started)

            m = re.match(r"^/v1/vehicles/([^/]+)/(specifications|ammunition|loadouts)$", path)
            if m:
                vid = ds.resolve_id(unquote(m.group(1)))
                if not vid:
                    return self._err(404, "not_found", "Vehicle not found", started)
                what = m.group(2)
                z, e = ds.names(vid)
                data = {"specifications": ds.spec, "ammunition": ds.ammo, "loadouts": ds.loadouts}[what].get(vid)
                if data is None:
                    return self._err(404, "not_found", "No %s data for vehicle %s" % (what, vid), started)
                return self._send(200, {"id": vid, "name_zh": z, "name_en": e, "snapshot": ds.snapshot,
                                        "game_version": ds.game_version, what: data}, started=started)

            m = re.match(r"^/v1/vehicles/([^/]+)/details(?:/([^/]+))?$", path)
            if m:
                vid = ds.resolve_id(unquote(m.group(1)))
                if not vid:
                    return self._err(404, "not_found", "Vehicle not found", started)
                z, e = ds.names(vid)
                tab = unquote(m.group(2)) if m.group(2) else None
                if tab is not None:
                    if tab not in DETAIL_TABS_FALLBACK:
                        return self._err(400, "bad_request", "Unknown detail tab '%s' (allowed: %s)" % (
                            tab, ", ".join(DETAIL_TABS_FALLBACK)), started)
                    val, why = ds.detail_file(tab, vid)
                    if why == "tab_unavailable":
                        return self._err(404, "not_found", "Detail tab '%s' is not present in this snapshot" % tab, started)
                    if why:
                        return self._err(404, "not_found", "No detail data for vehicle %s (tab %s)" % (vid, tab), started)
                    return self._send(200, {"id": vid, "name_zh": z, "name_en": e, "snapshot": ds.snapshot,
                                            "game_version": ds.game_version, "tab": tab, "data": val}, started=started)
                det = {}
                for t in sorted(ds.detail_tabs.keys()):
                    val, _ = ds.detail_file(t, vid)
                    det[t] = val
                return self._send(200, {"id": vid, "name_zh": z, "name_en": e, "snapshot": ds.snapshot,
                                        "game_version": ds.game_version, "details": det}, started=started)

            return self._err(404, "not_found", "Unknown path", started)
        except Exception as exc:  # never leak stack traces
            sys.stderr.write("ERROR %s %s: %r\n" % (self.command, self.path[:200], exc))
            sys.stderr.flush()
            return self._err(500, "internal_error", "Internal server error", started)


def _reload_loop(store, interval):
    while True:
        time.sleep(interval)
        try:
            snap = store._snapshot()
            names_path = store._names_path()
            sig = store._signature(snap, names_path)
            if sig != store.sig:
                store.load(force=True)
        except Exception as exc:
            sys.stderr.write("reload check failed: %r\n" % (exc,))
            sys.stderr.flush()


def main():
    ap = argparse.ArgumentParser(description="WTWIKI vehicle data query API")
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=11580)
    here = os.path.dirname(os.path.abspath(__file__))
    ap.add_argument("--data-root", help="Optional parent directory of snapshots/<id>/data")

    ap.add_argument("--site-current", default=os.path.abspath(os.path.join(here, "..", "..", "Data")))
    ap.add_argument("--api-key-file", default="")
    ap.add_argument("--openapi-file", default=os.path.join(here, "openapi.json"))
    ap.add_argument("--reload-interval", type=float, default=300.0)
    ap.add_argument("--rate-limit", type=int, default=300)
    args = ap.parse_args()

    api_key = ""
    if args.api_key_file:
        with open(args.api_key_file, "r", encoding="utf-8") as f:
            api_key = f.read().strip()
    if not api_key:
        raise SystemExit("API key file is empty or missing")
    if len(api_key) < 16:
        raise SystemExit("API key too short")

    store = Store(args.data_root, args.site_current, args.openapi_file)
    store.load(force=True)
    Handler.store = store
    Handler.api_key = api_key
    Handler.limiter = RateLimiter(limit=args.rate_limit, window=60.0)

    t = threading.Thread(target=_reload_loop, args=(store, args.reload_interval), daemon=True)
    t.start()

    httpd = ThreadingHTTPServer((args.host, args.port), Handler)
    httpd.daemon_threads = True
    print("[%s] %s listening on %s:%d" % (time.strftime("%H:%M:%S"), SERVICE_NAME, args.host, args.port), flush=True)
    try:
        httpd.serve_forever(poll_interval=0.5)
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
