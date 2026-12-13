"""Publish the three vehicle tables and their per-vehicle files as one revision."""
import hashlib
import json
import os
from pathlib import Path
import re
import runpy
import sys
import tempfile

TABLES = ('aircraft-loadouts.json','vehicle-ammunition.json','vehicle-specifications.json')
TABS = ('loadouts','ammunition','specifications')
REFERENCES = Path('/var/lib/wtwiki-vehicle-refs')


def release_files(release):
    details = release/'vehicle-details'
    index = json.loads((details/'index.json').read_bytes())
    for tab in TABS:
        revision = index['tabs'][tab]
        if not re.fullmatch('[0-9a-f]{16}',revision) or not any((details/f'{tab}-{revision}').glob('*.json')):
            raise ValueError('Incomplete detail revision: '+tab)
    for name in (*TABLES,'vehicle-details/index.json'):
        yield release/name
        for suffix in ('.gz','.br'):
            sidecar = release/(name+suffix)
            if sidecar.exists():
                yield sidecar
    for folder in sorted(details.iterdir()):
        if re.fullmatch(r'(?:loadouts|ammunition|specifications)-[0-9a-f]{16}',folder.name):
            yield from sorted(folder.iterdir())


def publish(release):
    release = release.resolve(strict=True)
    if release.parent != Path('/var/www/war-thunder-tech-tree/releases'):
        raise ValueError('Unexpected release directory')
    files, sources = {}, {}
    for p in release_files(release):
        if not p.is_file() or p.resolve(strict=True)!=p:
            raise ValueError('Unexpected data file: '+str(p))
        with p.open('rb') as stream:
            digest = hashlib.file_digest(stream,'sha256').hexdigest()
        files[p.relative_to(release).as_posix()] = digest
        sources[digest] = p
    upload = runpy.run_path(str(Path(__file__).with_name('publish-models.py')))['upload']
    revision = upload(files,sources,prefix='vehicle-')
    expected = hashlib.sha256(json.dumps(files,sort_keys=True,separators=(',',':')).encode()).hexdigest()
    if revision != expected:
        raise ValueError('Published data differs from release')
    ref = REFERENCES/revision
    ref.mkdir(mode=0o755,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=release,prefix='.data-origin-') as tmp:
        link=Path(tmp)/'ref'
        link.symlink_to(ref)
        os.replace(link,release/'.wtwiki-vehicle-data')
    print(revision,len(files),flush=True)


if __name__=='__main__':
    publish(Path(sys.argv[1]))
