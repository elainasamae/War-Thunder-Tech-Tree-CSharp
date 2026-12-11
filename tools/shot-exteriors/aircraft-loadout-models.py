"""Build the aircraft viewer's cosmetic presets from an installed game client."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from hashlib import sha256
import json
from pathlib import Path
import re
import runpy
import subprocess

import numpy as np

TOOLS = Path(__file__).resolve().parent
DATA = TOOLS.parents[1] / 'Data'
pack_model = runpy.run_path(str(TOOLS / 'pack-mounted.py'))['pack_model']


def rows(value):
    return value if isinstance(value, list) else [value] if value else []


def read(path):
    return json.loads(path.read_bytes())


def save(path, obj):
    path.write_text(json.dumps(obj, separators=(',', ':'), ensure_ascii=False) + '\n', encoding='utf8')


def preset_labels(uid, ids, data):
    # Some catalogue entries use the empty-load placeholder for every preset.
    # Keep real localized names, then use the game's own preset identifier.
    labels = {}
    for preset in [*data.get('game_presets', []), *data.get('presets', [])]:
        for field in ('name_zh', 'name'):
            name = (preset.get(field) or '').strip()
            if name and name.casefold() not in ('无外挂', 'without load') and 'id' in preset:
                labels[preset['id']] = name
                break
    prefix = next((i[:-len('default')] for i in ids if i.endswith('_default')), uid + '_')
    for ident in ids:
        if ident in labels:
            continue
        suffix = ident.removeprefix(prefix) if ident.startswith(prefix) else ident.removeprefix(uid + '_')
        if suffix == 'default':
            labels[ident] = '默认挂载'
        else:
            name = suffix.upper().replace('_', ' ')
            name = re.sub(r'\b(AIM|AGM|GBU|CBU|LAU|RB) (?=\d)', r'\1-', name)
            name = re.sub(r'\bMK(?=\d)', 'Mk ', name)
            labels[ident] = re.sub(r' WINGS$', '（机翼）', name)
    return labels


def sockets(spec):
    if 'emitterGenFmt' in spec and 'emitterGenRange' in spec:
        first, last = spec['emitterGenRange']
        return [spec['emitterGenFmt'] % i for i in range(first, last + 1)]
    return [s for s in rows(spec.get('emitter')) if isinstance(s, str)]


def fitting_nodes(spec, key):
    return {n for group in rows(spec.get(key)) for n in rows(group.get('node'))}


def find_resources(game, reader, wanted):
    found = {}
    for root in ('patch/content', 'content'):
        for pack in sorted((game / root / 'base/res').rglob('*.grp')):
            with pack.open('rb') as f:
                header = f.read(16)
                size = int.from_bytes(header[8:12], 'little')
                if header[:3] != b'GRP' or size > 8_000_000:
                    continue
                directory = f.read(size)
            names = set(n.decode() for n in re.findall(rb'[a-zA-Z0-9_-]+(?=\0)', directory))
            if not (wanted - found.keys()) & names:
                continue
            for line in subprocess.check_output([reader, 'grp', pack], encoding='utf8').splitlines():
                if line.startswith('B4B7D9C4 '):
                    name = line.split()[-1]
                    if name in wanted:
                        found.setdefault(name, pack)
    return found


def build(args):
    job = read(args.aircraft / 'job.json')
    catalog = read(DATA / 'shot/aircraft/index.json')
    detail = DATA / 'vehicle-details'
    detail = detail / ('loadouts-' + read(detail / 'index.json')['tabs']['loadouts'])
    configs = args.work / 'config'
    args.work.mkdir(exist_ok=True, parents=True)
    subprocess.run([args.reader, 'extract', '--out', configs, '--blk', 'json', '--filter',
                    'gamedata/weapons/', args.game / 'aces.vromfs.bin'], check=True, stdout=subprocess.DEVNULL)
    args.output.mkdir(exist_ok=True, parents=True)
    models = {}

    @lru_cache(None)
    def appearance(blk):
        path = configs / (blk.lower() + '.json')
        if not path.is_file():
            return None
        cfg = read(path)
        mesh = cfg.get('mesh')
        if not isinstance(mesh, str) or mesh in ('', 'empty_mesh'):
            return None
        models.setdefault(mesh, None)
        children = []
        if cfg.get('container') and isinstance(cfg.get('blk'), str) and cfg.get('useEmitter'):
            child = appearance(cfg['blk'])
            if child:
                children = [(s, child) for s in sockets(cfg)]
        return mesh, children

    def cosmetic(spec):
        if not isinstance(spec.get('blk'), str) or spec.get('external') is False:
            return []
        locators = sockets(spec)
        obj = appearance(spec['blk']) if locators else None
        return [(s, obj) for s in locators] if obj else []

    catalogues = {}
    custom = read(DATA / 'custom-loadouts/index.json')['vehicles']
    for item in catalog:
        uid = item['id']
        aircfg = args.aircraft / 'config'
        cfg = read(aircfg / f'gamedata/flightmodels/{uid}.blk.json')
        definitions = rows(cfg.get('weapon_presets', {}).get('preset'))
        native = rows(cfg.get('WeaponSlots', {}).get('WeaponSlot'))
        slots = {(s['index'], p['name']): p for s in native
                 for p in rows(s.get('WeaponPreset'))}
        unit_rules = read(DATA / custom[uid]['url'].lstrip('/')) if uid in custom else {}
        names = {(s['id'], opt['id']): opt.get('name_zh') or opt['name']
                 for s in unit_rules.get('slots', []) for opt in s['options']}
        data = read(detail / (uid + '.json')) or {}
        labels = preset_labels(uid, [p['name'] for p in definitions if p.get('blk')], data)
        choice = []
        used = set()
        for definition in definitions:
            if not definition.get('blk'):
                continue
            doc = read(aircfg / (definition['blk'].lower() + '.json'))
            parts = []
            selected = []
            for selection in rows(doc.get('Weapon')):
                if 'slot' in selection:
                    ref = (selection['slot'], selection.get('preset'))
                    if ref in slots:
                        used.add(ref)
                        selected.append(ref)
                else:
                    parts.extend(cosmetic(selection))
            ident = definition['name']
            choice.append((ident, labels[ident], selected, parts, fitting_nodes(doc, 'ShowNodes'), fitting_nodes(doc, 'HideNodes')))
        editable, appearances = {}, {}
        for s in native:
            for opt in rows(s.get('WeaponPreset')):
                ref = (s['index'], opt['name'])
                if ref not in used and ref not in names and not opt.get('showInWeaponMenu'):
                    continue
                appearances[ref] = ([part for spec in rows(opt.get('Weapon')) for part in cosmetic(spec)],
                                    fitting_nodes(opt, 'ShowNodes'), fitting_nodes(opt, 'HideNodes'))
                if s.get('tier') is not None:
                    editable[ref] = (s['tier'], names.get(ref) or opt['name'].replace('_', ' '))
        catalogues[uid] = choice, editable, appearances

    packs = find_resources(args.game, args.reader, set(models))
    print(f'{len(packs)}/{len(models)} cosmetic resources found', flush=True)
    directory = args.work / 'models'

    def export(name):
        if args.reuse_models:
            existing = [f for f in args.output.glob(name + '-*.glb') if f.stem[:-13] == name]
            if len(existing) == 1 and existing[0].stem[-12:] == sha256(existing[0].read_bytes()).hexdigest()[:12]:
                return name, existing[0].name
        dest = directory / name
        dest.mkdir(parents=True, exist_ok=True)
        source = dest / (name + '.gltf')
        if not source.exists():
            with (dest / 'export.log').open('w') as log:
                subprocess.run([args.reader, 'model', '--game', args.game, '--out', dest, packs[name], name],
                               check=True, stdout=log, stderr=log)
        blob = pack_model(dest, name)
        filename = f'{name}-{sha256(blob).hexdigest()[:12]}.glb'
        (args.output / filename).write_bytes(blob)
        return name, filename

    with ThreadPoolExecutor(6) as pool:
        files = dict(pool.map(export, sorted(packs)))
    origins = {**job['packs'], **packs}
    identity = np.eye(4)

    @lru_cache(None)
    def locators(name):
        result = {}
        output = subprocess.check_output([args.reader, 'grp', origins[name], '--model', name], encoding='utf8')
        for line in output.splitlines():
            match = re.fullmatch(r'node \d+ (\S+) \(parent .*?\) at (\[[^\]]+\]), \d+ rigids(?:, axes x (\[[^\]]+\]) y (\[[^\]]+\]) z (\[[^\]]+\]))?', line)
            if match:
                label, pos, x, y, z = match.groups()
                m = identity.copy()
                if x:
                    m[:3, :3] = np.array([json.loads(v) for v in (x, y, z)]).T
                m[:3, 3] = json.loads(pos)
                m[2, :] *= -1
                m[:, 2] *= -1
                result[label] = m
        return result

    def visit(parent, parts, transform):
        anchors = locators(parent)
        for socket, (mesh, children) in parts:
            if socket not in anchors or mesh not in files:
                continue
            placement = transform @ anchors[socket]
            yield [files[mesh], placement.T.flatten().round(5).tolist()]
            yield from visit(mesh, children, placement) if children else ()

    counts = {}
    bodies = read(args.aircraft / 'ready/index.json')
    for uid, (choices, editable, appearances) in catalogues.items():
        visuals, options, known = [], [], {}
        model = job['units'][uid]['model']
        body = bodies[uid]
        with (args.aircraft / 'ready' / body).open('rb') as stream:
            header = stream.read(20)
            body_doc = json.loads(stream.read(int.from_bytes(header[12:16], 'little')))
        fittings = {n['extras']['aircraftMount'] for n in body_doc['nodes'] if 'aircraftMount' in n.get('extras', {})}
        hierarchy, _ = read(args.aircraft / 'geometry' / model / 'node-map.json')
        parents = {name: hierarchy[parent][0] if parent is not None else None for name, parent in hierarchy}
        def display(parts, nodes, hidden):
            ids = []
            visible = set()
            anchors = set(nodes)
            for socket, obj in parts:
                for part in visit(model, [(socket, obj)], identity):
                    key = json.dumps(part)
                    if key not in known:
                        known[key] = len(visuals)
                        visuals.append(part)
                    ids.append(known[key])
                    anchors.add(socket)
            # Rigid meshes are flattened during export. Restore the visibility
            # of the authored parent fittings for each active socket or mesh.
            for anchor in anchors:
                while anchor is not None:
                    if anchor in fittings:
                        visible.add(anchor)
                    anchor = parents.get(anchor)
            group = dict(parts=list(dict.fromkeys(ids)), nodes=sorted(visible))
            if hidden & fittings:
                group['hiddenNodes'] = sorted(hidden & fittings)
            return group
        mounts, refs = {}, {}
        for ref, (tier, label) in editable.items():
            group = mounts.setdefault(tier, [])
            refs[ref] = (tier, len(group))
            group.append(dict(name=label, **display(*appearances[ref])))
        for ident, label, selected, parts, nodes, hidden in choices:
            fixed = display(parts, nodes, hidden)
            chosen = {}
            for ref in selected:
                if ref in refs and refs[ref][0] not in chosen:
                    tier, index = refs[ref]
                    chosen[tier] = index
                else:
                    extra = display(*appearances[ref])
                    fixed['parts'].extend(extra['parts'])
                    fixed['nodes'].extend(extra['nodes'])
                    if extra.get('hiddenNodes'):
                        fixed.setdefault('hiddenNodes', []).extend(extra['hiddenNodes'])
            groups = [fixed, *(mounts[t][i] for t, i in chosen.items())]
            all_parts = list(dict.fromkeys(p for group in groups for p in group['parts']))
            all_nodes = sorted({n for group in groups for n in group['nodes']})
            all_hidden = sorted({n for group in groups for n in group.get('hiddenNodes', [])})
            if all_parts or all_nodes or all_hidden:
                preset = dict(id=ident, name=label, parts=all_parts, nodes=all_nodes, selection=chosen, fixed=fixed)
                if all_hidden:
                    preset['hiddenNodes'] = all_hidden
                options.append(preset)
        save(args.output / (uid + '.json'), dict(visuals=visuals, presets=options,
             mounts=[dict(tier=t, options=opts) for t, opts in sorted(mounts.items())]))
        counts[uid] = len(options)
    print(f'{sum(bool(n) for n in counts.values())}/{len(counts)} aircraft, {sum(counts.values())} presets', flush=True)
    print('Missing meshes:', sorted(set(models) - packs.keys()), flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--reuse-models', action='store_true', help='Reuse previously packed cosmetic meshes from the same client build')
    for name in ('aircraft', 'work', 'game', 'reader', 'output'):
        parser.add_argument(name, type=Path)
    build(parser.parse_args())
