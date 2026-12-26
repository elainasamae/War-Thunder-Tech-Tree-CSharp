"""Export the game's in-flight models of missiles and rockets for the /models/ shot animation."""
import json
import re
import runpy
import subprocess
import sys
from hashlib import sha256
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = Path(sys.argv[1])
pack_model = runpy.run_path(str(REPO / 'tools/shot-exteriors/pack-mounted.py'))['pack_model']
X = str(HERE / 'exporter/target/release/wt-unpack.exe')
plan = json.loads((HERE / 'plan.json').read_bytes())
# Parts that stay on the launcher or fall off at launch: canisters and their end caps.
SHED = re.compile(r'container|^cap(_\d+)?$')
out_dir = HERE / 'rounds'
out_dir.mkdir(exist_ok=True)
work = HERE / 'out2'
files, report = {}, []
for pack, models in plan['packs'].items():
    for model in models:
        dest = work / model
        dest.mkdir(parents=True, exist_ok=True)
        run = subprocess.run([X, 'model', '--game', str(HERE / 'game'), '--out', str(dest), str(HERE / 'game' / pack), model],
                             check=True, capture_output=True, encoding='utf8')
        missing = sorted(set(re.findall(r'missing texture (\S+)', run.stderr)))
        if missing:
            print('MISSING', model, ' '.join(missing))
        listing = subprocess.check_output([X, 'grp', '--model', model, str(HERE / 'game' / pack)], encoding='utf8')
        names = {}
        for line in listing.splitlines():
            m = re.match(r'node (\d+) (\S*) \(parent', line)
            if m:
                names[int(m[1])] = m[2]
        gltf = dest / (model + '.gltf')
        doc = json.loads(gltf.read_bytes())
        prims = doc['meshes'][0]['primitives']
        kept = [p for p in prims if not SHED.search(names.get(p.get('extras', {}).get('node', -1), ''))]
        if not kept:
            raise ValueError(f'{model}: every part was shed')
        shed = len(prims) - len(kept)
        doc['meshes'][0]['primitives'] = kept
        gltf.write_text(json.dumps(doc), encoding='utf8')
        blob = pack_model(dest, model)
        name = f'{model}-{sha256(blob).hexdigest()[:12]}.glb'
        (out_dir / name).write_bytes(blob)
        files[model] = name
        report.append(f'{model}: {len(blob)//1024} KB, shed {shed}')
index = {key: files[r['model']] for key, r in plan['rounds'].items() if isinstance(r['model'], str) and r['model'] in files}
(out_dir / 'index.json').write_text(json.dumps(index, separators=(',', ':')) + '\n', encoding='utf8')
print('\n'.join(report))
print(f'{len(files)} models, {len(index)} rounds, {sum((out_dir / f).stat().st_size for f in files.values()) // 1024} KB')
