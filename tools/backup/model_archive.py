"""Complete a game-data archive using the matching immutable local model snapshot."""
import gzip
import hashlib
import io
import json
import os
from pathlib import Path
import re
import tarfile
import tempfile


def include_models(path, revision):
    if not re.fullmatch('[a-f0-9]{64}',revision):
        raise ValueError('Invalid model revision')
    snapshot=Path('/srv/model-data/wtwiki-models/snapshots')/revision
    index=(snapshot/'manifest.json').read_bytes()
    if hashlib.sha256(index).hexdigest()!=revision:
        raise ValueError('Invalid model snapshot manifest')
    with tempfile.NamedTemporaryFile(dir=path.parent,suffix='.partial',delete=False) as tmp:
        packed=Path(tmp.name)
    try:
        with packed.open('wb') as output, gzip.GzipFile(filename='',fileobj=output,mode='wb',mtime=0,compresslevel=3) as gz:
            with tarfile.open(fileobj=gz,mode='w|') as dest, tarfile.open(path,'r|gz') as source:
                for member in source:
                    body=source.extractfile(member)
                    if member.name=='manifest.json':
                        manifest=json.load(body)
                    else:
                        dest.addfile(member,body)
                if manifest.get('modelSet')!=revision:
                    raise ValueError('Model and release snapshots differ')
                for name,digest in json.loads(index).items():
                    entry='site/shot/'+name
                    file=snapshot/'shot'/name
                    if file.resolve(strict=True)!=file or not file.is_relative_to(snapshot/'shot') or entry in manifest['files']:
                        raise ValueError('Invalid model archive path')
                    info=tarfile.TarInfo(entry)
                    info.size=file.stat().st_size
                    with file.open('rb') as stream:
                        dest.addfile(info,stream)
                    manifest['files'][entry]=digest
                data=json.dumps(manifest,sort_keys=True).encode()
                info=tarfile.TarInfo('manifest.json')
                info.size=len(data)
                dest.addfile(info,io.BytesIO(data))
        os.replace(packed,path)
    finally:
        packed.unlink(missing_ok=True)
