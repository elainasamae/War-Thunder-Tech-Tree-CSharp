"""Restricted model publisher on the data host. Snapshots are immutable."""
import gzip
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile

root = Path('/srv/model-data/wtwiki-models')
objects = root/'objects'
snapshots = root/'snapshots'


def sha(value):
    if not isinstance(value, str) or not re.fullmatch('[0-9a-f]{64}', value):
        raise ValueError('Invalid digest')
    return value


def inventory(vehicle_data=False):
    request = json.load(sys.stdin)
    base = request['base']
    if vehicle_data and base:
        raise ValueError('Vehicle data requires a complete release inventory')
    files = json.loads((snapshots/sha(base)/'manifest.json').read_bytes()) if base else {}
    overlay = request['files']
    for name, digest in overlay.items():
        path = PurePosixPath(name)
        if (path.is_absolute() or path.as_posix() != name or not path.parts or
                any(part.startswith('.') for part in path.parts) or '\\' in name):
            raise ValueError('Invalid model path')
        if files.get(name) != digest:
            for suffix in ('.gz','.br'):
                if name+suffix not in overlay:
                    files.pop(name+suffix,None)
        digest = sha(digest)
        if not vehicle_data:
            hashed = re.search(r'-([0-9a-f]{12})\.glb$|(?:^|/)([0-9a-f]{24})\.webp$', name)
            if hashed and not digest.startswith(hashed[1] or hashed[2]):
                raise ValueError('Model content does not match its immutable URL: ' + name)
        files[name] = digest
    if vehicle_data:
        required={'aircraft-loadouts.json','vehicle-ammunition.json','vehicle-specifications.json','vehicle-details/index.json'}
        allowed=r'(?:(?:aircraft-loadouts|vehicle-ammunition|vehicle-specifications)\.json|vehicle-details/(?:index\.json|(?:loadouts|ammunition|specifications)-[a-f0-9]{16}/[a-zA-Z0-9_-]+\.json))(?:\.(?:gz|br))?'
        if not required <= files.keys() or any(not re.fullmatch(allowed,n) for n in files):
            raise ValueError('Unexpected vehicle data inventory')
    elif not {'targets.json','attackers.json','damage-model.json','geometry/index.json'} <= files.keys():
        raise ValueError('Incomplete model catalogue')
    return files


def ingest():
    with tarfile.open(fileobj=sys.stdin.buffer,mode='r|*') as archive:
        for entry in archive:
            name = sha(entry.name)
            if not entry.isfile():
                raise ValueError('Invalid model object')
            with tempfile.NamedTemporaryFile(dir=objects,delete=False) as tmp:
                path = Path(tmp.name)
            try:
                digest = hashlib.sha256()
                with archive.extractfile(entry) as src, path.open('wb') as dest:
                    for block in iter(lambda:src.read(1024*1024), b''):
                        dest.write(block)
                        digest.update(block)
                if digest.hexdigest()!=name or path.stat().st_size!=entry.size:
                    raise ValueError('Model content changed in transfer')
                path.chmod(0o444)
                try:
                    os.link(path,objects/name)
                except FileExistsError:
                    pass
            finally:
                path.unlink(missing_ok=True)


def gzip_model(digest):
    with tempfile.NamedTemporaryFile(dir=objects) as temp:
        with (objects/digest).open('rb') as source, gzip.GzipFile(
            filename='', fileobj=temp, mode='wb', mtime=0, compresslevel=5
        ) as packed:
            shutil.copyfileobj(source, packed, 1024 * 1024)
        temp.flush()
        temp.seek(0)
        packed_digest = hashlib.file_digest(temp, 'sha256').hexdigest()
        os.fchmod(temp.fileno(), 0o444)
        try:
            os.link(temp.name, objects/packed_digest)
        except FileExistsError:
            pass
    return packed_digest


def add_model_encodings(files):
    encodings = {}
    for name, digest in list(files.items()):
        if not name.endswith('.glb'):
            continue
        sidecar = name + '.gz'
        if sidecar in files:
            # Validate publisher-supplied representations before serving them under the raw URL.
            with gzip.open(objects/files[sidecar], 'rb') as packed:
                if hashlib.file_digest(packed, 'sha256').hexdigest() != digest:
                    raise ValueError('Compressed model does not match its source: ' + name)
        elif digest in encodings:
            files[sidecar] = encodings[digest]
        else:
            files[sidecar] = gzip_model(digest)
        encodings[digest] = files[sidecar]


def verify_model_brotli(files):
    pairs = set()
    for name, digest in files.items():
        if not name.endswith('.glb.br'):
            continue
        raw = name.removesuffix('.br')
        if raw not in files:
            raise ValueError('Brotli sidecar has no model: ' + name)
        pairs.add((files[raw], digest))
    if not pairs:
        return
    subprocess.run(['/usr/bin/node', '--input-type=module', '-e', '''
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createBrotliDecompress } from 'node:zlib';
const root = process.argv[1];
for (const [raw, packed] of JSON.parse(fs.readFileSync(0, 'utf8'))) {
  const length = fs.statSync(path.join(root, raw)).size;
  const digest = createHash('sha256');
  let size = 0;
  const decoded = fs.createReadStream(path.join(root, packed)).pipe(createBrotliDecompress());
  for await (const chunk of decoded) {
    size += chunk.length;
    if (size > length) throw new Error('Brotli sidecar exceeds original model size: ' + raw);
    digest.update(chunk);
  }
  if (size !== length || digest.digest('hex') !== raw) {
    throw new Error('Brotli sidecar changed the original model: ' + raw);
  }
}
''', str(objects)], input=json.dumps(sorted(pairs)), text=True, check=True)


def commit(files, directory='shot'):
    for name in set(files.values()):
        with (objects/name).open('rb') as src:
            if hashlib.file_digest(src,'sha256').hexdigest()!=name:
                raise ValueError('Stored model checksum mismatch')
    if directory == 'shot':
        add_model_encodings(files)
        verify_model_brotli(files)
    manifest = json.dumps(files,sort_keys=True,separators=(',',':')).encode()
    revision = hashlib.sha256(manifest).hexdigest()
    target = snapshots/revision
    if not target.exists():
        stage = Path(tempfile.mkdtemp(prefix='.publish-',dir=snapshots))
        try:
            stage.chmod(0o755)
            for name, digest in files.items():
                dest = stage/directory/name
                dest.parent.mkdir(parents=True,exist_ok=True)
                os.link(objects/digest,dest)
            (stage/'manifest.json').write_bytes(manifest)
            try:
                stage.rename(target)
            except OSError:
                if not target.is_dir():
                    raise
        finally:
            if stage.exists():
                shutil.rmtree(stage)
    if (target/'manifest.json').read_bytes()!=manifest:
        raise ValueError('Snapshot collision')
    return revision


if __name__=='__main__':
    if root.stat().st_dev!=Path('/dev/disk/by-id/google-model-data-disk').stat().st_rdev:
        sys.exit('Model disk unavailable')
    os.umask(0o022)
    command=os.environ.get('SSH_ORIGINAL_COMMAND','')
    vehicle_data=command.startswith('vehicle-')
    if vehicle_data:
        command=command.removeprefix('vehicle-')
        root=Path('/srv/model-data/wtwiki-vehicle-data')
        objects=root/'objects'
        snapshots=root/'snapshots'
        if root.stat().st_dev!=Path('/dev/disk/by-id/google-model-data-disk').stat().st_rdev:
            sys.exit('Vehicle data disk unavailable')
    if command=='missing':
        print(json.dumps(sorted({d for d in inventory(vehicle_data).values() if not (objects/d).is_file()})))
    elif command=='ingest':
        ingest()
    elif command=='commit':
        print(commit(inventory(vehicle_data),'data' if vehicle_data else 'shot'))
    else:
        sys.exit(2)
