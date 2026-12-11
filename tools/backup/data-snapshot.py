"""Read-only WTWIKI data export. Writes a framed, verified archive over SSH."""
import fcntl
import gzip
import hashlib
import io
import json
import os
import re
from pathlib import Path
import shutil
import stat
import subprocess
import sys
import tarfile
import tempfile


class DigestReader:
    def __init__(self, stream):
        self.stream = stream
        self.hash = hashlib.sha256()

    def read(self, size=-1):
        block = self.stream.read(size)
        self.hash.update(block)
        return block


def add_stream(archive, files, name, stream, mode=0o600):
    if name in files or any(part in name.lower() for part in ('.wrpl', '/replays/')):
        raise ValueError('Duplicate or excluded data path')
    info = tarfile.TarInfo(name)
    info.mode = mode
    before = os.fstat(stream.fileno())
    if not stat.S_ISREG(before.st_mode):
        raise ValueError('Unsupported source: ' + name)
    info.size = before.st_size
    reader = DigestReader(stream)
    archive.addfile(info, reader)
    after = os.fstat(stream.fileno())
    if (before.st_size,before.st_mtime_ns) != (after.st_size,after.st_mtime_ns):
        raise RuntimeError('Source changed during capture: ' + name)
    files[name] = reader.hash.hexdigest()


def add_path(archive, files, name, path):
    if path.is_symlink():
        raise ValueError('Unexpected symlink: ' + name)
    with path.open('rb') as stream:
        add_stream(archive, files, name, stream, path.stat().st_mode & 0o777)


def tree(archive, files, root, prefix, suffixes, exclude=()):
    if root.is_symlink() or not root.is_dir():
        raise ValueError('Missing data directory: ' + str(root))
    for path in sorted(root.rglob('*')):
        if path.suffix.lower() in suffixes and path.name not in exclude and path.is_file():
            add_path(archive, files, prefix+'/'+path.relative_to(root).as_posix(), path)


def game_data(archive, files):
    base = Path('/var/www/war-thunder-tech-tree')
    current = (base/'current').resolve(strict=True)
    if current.parent != base/'releases':
        raise ValueError('Unexpected live release')
    # Published game catalogues, detail records, map images, icons and game models.
    # Skip transport-compressed copies of files already stored in the archive.
    suffixes = {'.json','.webp','.png','.svg','.jpg','.jpeg','.avif','.bin','.dat','.glb','.gltf','.dds'}
    metadata = {'release':current.name}
    for item in sorted(current.iterdir()):
        if item.name == '.wtwiki-vehicle-data':
            ref = item.resolve(strict=True)
            if not item.is_symlink() or ref.parent != Path('/var/lib/wtwiki-vehicle-refs') or not re.fullmatch('[0-9a-f]{64}',ref.name):
                raise ValueError('Invalid vehicle data reference')
            # The release already contains the full tables and per-vehicle files.
            continue
        if item.name == 'shot' and (item/'.wtwiki-model-set').is_symlink():
            ref = (item/'.wtwiki-model-set').resolve(strict=True)
            if ref.parent != Path('/var/lib/wtwiki-model-refs') or not re.fullmatch('[0-9a-f]{64}',ref.name):
                raise ValueError('Invalid external model snapshot')
            metadata['modelSet'] = ref.name
            continue
        if item.suffix=='.json' and item.is_file():
            add_path(archive, files, 'site/'+item.name,item)
        elif item.is_dir() and item.name not in {'assets','downloads','licenses'}:
            tree(archive,files,item,'site/'+item.name,suffixes)
    cache = Path('/var/lib/wt-datamine-update/map-textures')
    tree(archive,files,cache,'host/var/lib/wt-datamine-update/map-textures',{'.json','.bin','.yup'})
    return metadata


def database(archive, files):
    # InnoDB consistent snapshot. One INSERT per row enables an exact row count
    # from the dump itself without comparing against a changing live table.
    flags = ['--no-defaults','-uroot','--single-transaction','--quick','--hex-blob',
             '--routines','--events','--triggers','--no-tablespaces','--set-gtid-purged=OFF',
             '--skip-extended-insert','--databases','wt_accounts']
    with tempfile.TemporaryFile() as dump:
        subprocess.run(['mysqldump',*flags],stdout=dump,check=True)
        dump.seek(0)
        add_stream(archive,files,'database/wt_accounts.sql',dump)


def write_data(role, packed):
    files = {}
    metadata = {}
    with gzip.GzipFile(filename='',fileobj=packed,mode='wb',mtime=0,compresslevel=3) as gz:
        with tarfile.open(fileobj=gz,mode='w|') as archive:
            if role == 'game-data':
                metadata = game_data(archive, files)
            elif role == 'database':
                database(archive, files)
            elif role == 'site-data':
                tree(archive,files,Path('/var/lib/wt-site'),'host/var/lib/wt-site',
                     {'.json','.webp','.png','.jpg','.jpeg','.svg'},
                     {'market-token.json','player-profile-token.json','replay-session.json'})
                tree(archive,files,Path('/var/lib/wt-changelog'),'host/var/lib/wt-changelog',{'.md','.json','.txt'})
                status = Path('/var/lib/wt-datamine-update/status.json')
                add_path(archive,files,'host/var/lib/wt-datamine-update/status.json',status)
            elif role == 'worker-data':
                add_path(archive,files,'host/var/lib/wt-replay-worker/usage.json',Path('/var/lib/wt-replay-worker/usage.json'))
            else:
                raise ValueError('Unknown data role')
            body = json.dumps({'role':role,'files':files,**(metadata or {})},sort_keys=True).encode()
            manifest = tarfile.TarInfo('manifest.json')
            manifest.size=len(body)
            archive.addfile(manifest,io.BytesIO(body))


def run(role, prior_sha):
    os.umask(0o077)
    with tempfile.TemporaryFile() as packed:
        if role=='game-data':
            with open('/run/wt-release.lock','r') as lock:
                fcntl.flock(lock,fcntl.LOCK_SH)
                write_data(role,packed)
        else:
            write_data(role,packed)
        length = packed.tell()
        packed.seek(0)
        sha = hashlib.file_digest(packed,'sha256').hexdigest() if hasattr(hashlib,'file_digest') else stream_hash(packed)
        reuse = bool(prior_sha and sha==prior_sha)
        print('WTWIKI-DATA '+json.dumps({'sha256':sha,'bytes':length,'reuse':reuse}),file=sys.stderr,flush=True)
        if not reuse:
            packed.seek(0)
            shutil.copyfileobj(packed,sys.stdout.buffer,1024*1024)


def stream_hash(stream):
    digest=hashlib.sha256()
    for block in iter(lambda:stream.read(1024*1024),b''):
        digest.update(block)
    return digest.hexdigest()
